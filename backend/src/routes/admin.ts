import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

router.use(authenticate);

const createUserSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: z.string().min(6).max(100),
  role: z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']),
  department: z.string().max(120).optional(),
  roll_number: z.string().max(50).nullable().optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().min(2).max(120).optional(),
  role: z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']).optional(),
  department: z.string().max(120).optional(),
  roll_number: z.string().max(50).nullable().optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(6).max(100).optional(),
});

// List users (Admin sees all; Instructors can list students for enrollment overview)
router.get(
  '/users',
  requireRole('ADMIN', 'INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const roleFilter = (req.query.role as string | undefined)?.toUpperCase();
    const search = (req.query.search as string | undefined)?.trim();

    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'INSTRUCTOR') {
      conditions.push(`u.role = 'STUDENT'`);
    } else if (roleFilter && ['ADMIN', 'INSTRUCTOR', 'STUDENT'].includes(roleFilter)) {
      params.push(roleFilter);
      conditions.push(`u.role = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(u.full_name) LIKE LOWER($${params.length}) OR LOWER(u.email) LIKE LOWER($${params.length}) OR LOWER(COALESCE(u.roll_number, '')) LIKE LOWER($${params.length}))`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.department, u.roll_number, u.is_active, u.created_at,
         (SELECT COUNT(*) FROM enrollments e WHERE e.student_id = u.id) AS enrolled_courses_count,
         (SELECT COUNT(*) FROM courses c WHERE c.instructor_id = u.id) AS teaching_courses_count
       FROM users u
       ${whereClause}
       ORDER BY u.created_at DESC, u.id DESC`,
      params
    );

    res.json({
      users: result.rows.map((u) => ({
        ...u,
        enrolled_courses_count: Number(u.enrolled_courses_count || 0),
        teaching_courses_count: Number(u.teaching_courses_count || 0),
      })),
    });
  })
);

router.post(
  '/users',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const data = createUserSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();
    const hash = await bcrypt.hash(data.password, 10);

    const result = await query(
      `INSERT INTO users (full_name, email, password_hash, role, department, roll_number)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, full_name, email, role, department, roll_number, is_active, created_at`,
      [data.full_name.trim(), email, hash, data.role, data.department || 'Computer Science', data.roll_number || null]
    );
    res.status(201).json({ user: result.rows[0] });
  })
);

router.put(
  '/users/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const data = updateUserSchema.parse(req.body);

    const sets: string[] = [];
    const params: any[] = [];

    if (data.full_name !== undefined) {
      params.push(data.full_name.trim());
      sets.push(`full_name = $${params.length}`);
    }
    if (data.role !== undefined) {
      params.push(data.role);
      sets.push(`role = $${params.length}`);
    }
    if (data.department !== undefined) {
      params.push(data.department);
      sets.push(`department = $${params.length}`);
    }
    if (data.roll_number !== undefined) {
      params.push(data.roll_number);
      sets.push(`roll_number = $${params.length}`);
    }
    if (data.is_active !== undefined) {
      params.push(data.is_active);
      sets.push(`is_active = $${params.length}`);
    }
    if (data.password) {
      const hash = await bcrypt.hash(data.password, 10);
      params.push(hash);
      sets.push(`password_hash = $${params.length}`);
    }

    if (sets.length === 0) {
      res.status(400).json({ error: 'No fields provided to update.' });
      return;
    }

    params.push(id);
    const result = await query(
      `UPDATE users SET ${sets.join(', ')}, updated_at = NOW()
       WHERE id = $${params.length}
       RETURNING id, full_name, email, role, department, roll_number, is_active, created_at`,
      params
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: result.rows[0] });
  })
);

router.delete(
  '/users/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    if (id === req.user!.userId) {
      res.status(400).json({ error: 'Administrators cannot delete their own account.' });
      return;
    }
    const result = await query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ message: 'User deleted successfully.' });
  })
);

// Enrollment Management
router.get(
  '/enrollments',
  requireRole('ADMIN', 'INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }
    if (courseId) {
      params.push(courseId);
      conditions.push(`e.course_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT e.id, e.course_id, e.student_id, e.enrolled_at,
         c.code AS course_code, c.title AS course_title,
         u.full_name AS student_name, u.email AS student_email, u.roll_number, u.department
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = e.student_id
       ${where}
       ORDER BY e.enrolled_at DESC`,
      params
    );
    res.json({ enrollments: result.rows });
  })
);

router.post(
  '/enrollments',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      student_id: z.coerce.number().int().positive(),
    });
    const data = schema.parse(req.body);

    const studentRes = await query(`SELECT id, role FROM users WHERE id = $1`, [data.student_id]);
    if (studentRes.rows.length === 0 || studentRes.rows[0].role !== 'STUDENT') {
      res.status(400).json({ error: 'Selected user is not a valid student.' });
      return;
    }

    const result = await query(
      `INSERT INTO enrollments (course_id, student_id)
       VALUES ($1, $2)
       ON CONFLICT (course_id, student_id) DO NOTHING
       RETURNING id, course_id, student_id, enrolled_at`,
      [data.course_id, data.student_id]
    );

    if (result.rows.length === 0) {
      res.status(409).json({ error: 'Student is already enrolled in this course.' });
      return;
    }
    res.status(201).json({ enrollment: result.rows[0] });
  })
);

router.delete(
  '/enrollments/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const result = await query('DELETE FROM enrollments WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Enrollment not found.' });
      return;
    }
    res.json({ message: 'Student unenrolled successfully.' });
  })
);

export default router;
