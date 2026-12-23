import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import {
  authenticate,
  requireRole,
  canAccessCourse,
  AuthenticatedRequest,
} from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate);

const courseSchema = z.object({
  code: z.string().min(2).max(30),
  title: z.string().min(3).max(180),
  description: z.string().max(2000).optional(),
  category: z.string().max(80).optional(),
  instructor_id: z.coerce.number().int().positive().nullable().optional(),
  is_active: z.boolean().optional(),
});

// List courses (Role-scoped: Students strictly see ONLY enrolled courses!)
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const search = (req.query.search as string | undefined)?.trim();
    const category = (req.query.category as string | undefined)?.trim();
    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'STUDENT') {
      params.push(req.user!.userId);
      conditions.push(`EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.student_id = $${params.length})`);
      conditions.push(`c.is_active = TRUE`);
    } else if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(c.title) LIKE LOWER($${params.length}) OR LOWER(c.code) LIKE LOWER($${params.length}) OR LOWER(c.description) LIKE LOWER($${params.length}))`
      );
    }
    if (category && category !== 'ALL') {
      params.push(category);
      conditions.push(`c.category = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT
         c.id, c.code, c.title, c.description, c.category, c.instructor_id, c.is_active, c.created_at,
         u.full_name AS instructor_name, u.email AS instructor_email,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count,
         (SELECT COUNT(*) FROM learning_materials m WHERE m.course_id = c.id) AS material_count,
         (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id ${req.user!.role === 'STUDENT' ? 'AND a.is_published = TRUE' : ''}) AS assessment_count,
         (SELECT COUNT(*) FROM questions q WHERE q.course_id = c.id AND q.status = 'PENDING_REVIEW') AS pending_questions
       FROM courses c
       LEFT JOIN users u ON u.id = c.instructor_id
       ${where}
       ORDER BY c.created_at DESC, c.id DESC`,
      params
    );

    res.json({
      courses: result.rows.map((c) => ({
        ...c,
        student_count: Number(c.student_count || 0),
        material_count: Number(c.material_count || 0),
        assessment_count: Number(c.assessment_count || 0),
        pending_questions: Number(c.pending_questions || 0),
      })),
    });
  })
);

// Get single course details (Enforces enrollment check for students!)
router.get(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = Number(req.params.id);
    const allowed = await canAccessCourse(req.user!, courseId);
    if (!allowed) {
      res.status(403).json({
        error: 'Access denied. You are not enrolled in or assigned to this course.',
      });
      return;
    }

    const courseRes = await query(
      `SELECT c.*, u.full_name AS instructor_name, u.email AS instructor_email,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count,
         (SELECT COUNT(*) FROM learning_materials m WHERE m.course_id = c.id) AS material_count
       FROM courses c
       LEFT JOIN users u ON u.id = c.instructor_id
       WHERE c.id = $1`,
      [courseId]
    );

    if (courseRes.rows.length === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const materialsRes = await query(
      `SELECT m.id, m.course_id, m.title, m.topic, m.description, m.material_type,
              m.file_name, m.external_url, m.content_text, m.created_at,
              u.full_name AS uploaded_by_name
       FROM learning_materials m
       LEFT JOIN users u ON u.id = m.uploaded_by
       WHERE m.course_id = $1
       ORDER BY m.created_at DESC`,
      [courseId]
    );

    const assessmentsRes = await query(
      `SELECT a.id, a.title, a.description, a.duration_minutes, a.passing_marks_pct, a.total_marks,
              a.is_published, a.results_released, a.due_date, a.created_at,
              (SELECT COUNT(*) FROM assessment_questions aq WHERE aq.assessment_id = a.id) AS question_count
              ${
                req.user!.role === 'STUDENT'
                  ? `, att.id AS attempt_id, att.status AS attempt_status, att.percentage AS attempt_percentage, att.passed AS attempt_passed, att.expires_at AS attempt_expires_at`
                  : `, (SELECT COUNT(*) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED','AUTO_SUBMITTED')) AS submission_count`
              }
       FROM assessments a
       ${
         req.user!.role === 'STUDENT'
           ? `LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.student_id = $2`
           : ''
       }
       WHERE a.course_id = $1 ${req.user!.role === 'STUDENT' ? 'AND a.is_published = TRUE' : ''}
       ORDER BY a.created_at DESC`,
      req.user!.role === 'STUDENT' ? [courseId, req.user!.userId] : [courseId]
    );

    let enrolledStudents: any[] = [];
    if (req.user!.role === 'ADMIN' || req.user!.role === 'INSTRUCTOR') {
      const stuRes = await query(
        `SELECT u.id, u.full_name, u.email, u.roll_number, u.department, e.id AS enrollment_id, e.enrolled_at
         FROM enrollments e
         JOIN users u ON u.id = e.student_id
         WHERE e.course_id = $1
         ORDER BY u.full_name ASC`,
        [courseId]
      );
      enrolledStudents = stuRes.rows;
    }

    res.json({
      course: {
        ...courseRes.rows[0],
        student_count: Number(courseRes.rows[0].student_count || 0),
        material_count: Number(courseRes.rows[0].material_count || 0),
      },
      materials: materialsRes.rows,
      assessments: assessmentsRes.rows,
      enrolledStudents,
    });
  })
);

router.post(
  '/',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const data = courseSchema.parse(req.body);
    const result = await query(
      `INSERT INTO courses (code, title, description, category, instructor_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        data.code.trim().toUpperCase(),
        data.title.trim(),
        data.description || '',
        data.category || 'Computer Science',
        data.instructor_id ?? null,
        data.is_active ?? true,
      ]
    );
    res.status(201).json({ course: result.rows[0] });
  })
);

router.put(
  '/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = courseSchema.partial().parse(req.body);
    const sets: string[] = [];
    const params: any[] = [];

    if (data.code !== undefined) {
      params.push(data.code.trim().toUpperCase());
      sets.push(`code = $${params.length}`);
    }
    if (data.title !== undefined) {
      params.push(data.title.trim());
      sets.push(`title = $${params.length}`);
    }
    if (data.description !== undefined) {
      params.push(data.description);
      sets.push(`description = $${params.length}`);
    }
    if (data.category !== undefined) {
      params.push(data.category);
      sets.push(`category = $${params.length}`);
    }
    if (data.instructor_id !== undefined) {
      params.push(data.instructor_id);
      sets.push(`instructor_id = $${params.length}`);
    }
    if (data.is_active !== undefined) {
      params.push(data.is_active);
      sets.push(`is_active = $${params.length}`);
    }

    if (sets.length === 0) {
      res.status(400).json({ error: 'No fields provided to update.' });
      return;
    }

    params.push(id);
    const result = await query(
      `UPDATE courses SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    res.json({ course: result.rows[0] });
  })
);

router.delete(
  '/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const result = await query('DELETE FROM courses WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    res.json({ message: 'Course deleted successfully.' });
  })
);

export default router;
