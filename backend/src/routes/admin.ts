import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { getStudentAcademicProgress } from '../services/analyticsService';
import { createNotification } from '../services/notificationService';

const router = Router();
router.use(authenticate);

const createUserSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: z.string().min(6).max(100),
  role: z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']),
  department: z.string().max(120).optional(),
  roll_number: z.string().max(50).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  qualification: z.string().max(160).nullable().optional(),
  is_active: z.boolean().optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().min(2).max(120).optional(),
  role: z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']).optional(),
  department: z.string().max(120).optional(),
  roll_number: z.string().max(50).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  qualification: z.string().max(160).nullable().optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(6).max(100).optional(),
});

// List users (Admin sees all with course/status filtering; Instructors can list students)
router.get(
  '/users',
  requireRole('ADMIN', 'INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const roleFilter = (req.query.role as string | undefined)?.toUpperCase();
    const statusFilter = (req.query.status as string | undefined)?.toUpperCase();
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const search = (req.query.search as string | undefined)?.trim();

    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'INSTRUCTOR') {
      conditions.push(`u.role = 'STUDENT'`);
    } else if (roleFilter && ['ADMIN', 'INSTRUCTOR', 'STUDENT'].includes(roleFilter)) {
      params.push(roleFilter);
      conditions.push(`u.role = $${params.length}`);
    }

    if (statusFilter === 'ACTIVE') conditions.push(`u.is_active = TRUE`);
    if (statusFilter === 'INACTIVE') conditions.push(`u.is_active = FALSE`);

    if (courseId) {
      params.push(courseId);
      conditions.push(
        `(EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = u.id AND e.course_id = $${params.length}) OR EXISTS (SELECT 1 FROM courses c WHERE c.instructor_id = u.id AND c.id = $${params.length}))`
      );
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(u.full_name) LIKE LOWER($${params.length}) OR LOWER(u.email) LIKE LOWER($${params.length}) OR LOWER(COALESCE(u.roll_number, '')) LIKE LOWER($${params.length}))`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.department, u.roll_number, u.phone, u.qualification, u.avatar_url, u.is_active, u.created_at,
         (SELECT COUNT(*) FROM enrollments e WHERE e.student_id = u.id) AS enrolled_courses_count,
         (SELECT STRING_AGG(c.code, ', ' ORDER BY c.code) FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_id = u.id) AS enrolled_course_codes,
         (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att WHERE att.student_id = u.id AND att.status IN ('SUBMITTED','AUTO_SUBMITTED')) AS avg_score,
         (SELECT COUNT(*) FROM courses c WHERE c.instructor_id = u.id) AS teaching_courses_count,
         (SELECT STRING_AGG(c.title, ', ' ORDER BY c.title) FROM courses c WHERE c.instructor_id = u.id) AS assigned_course_titles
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
        avg_score: Number(u.avg_score || 0),
      })),
    });
  })
);

// Individual Student Profile (Admin only)
router.get(
  '/students/:id/profile',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const uRes = await query(
      `SELECT id, full_name, email, role, department, roll_number, phone, qualification, avatar_url, is_active, created_at
       FROM users WHERE id = $1 AND role = 'STUDENT'`,
      [id]
    );
    if (uRes.rows.length === 0) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const progress = await getStudentAcademicProgress(id);
    const attemptsRes = await query(
      `SELECT att.id, a.title AS assessment_title, c.code AS course_code, c.title AS course_title,
              att.score_obtained, att.total_marks, att.percentage, att.passed, att.submitted_at, att.status
       FROM assessment_attempts att
       JOIN assessments a ON a.id = att.assessment_id
       JOIN courses c ON c.id = a.course_id
       WHERE att.student_id = $1
       ORDER BY att.submitted_at DESC NULLS LAST`,
      [id]
    );

    res.json({
      student: uRes.rows[0],
      progress,
      attempts: attemptsRes.rows.map((r) => ({
        ...r,
        score_obtained: Number(r.score_obtained),
        total_marks: Number(r.total_marks),
        percentage: Number(r.percentage),
      })),
    });
  })
);

// Individual Instructor Profile (Admin only)
router.get(
  '/instructors/:id/profile',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const uRes = await query(
      `SELECT id, full_name, email, role, department, roll_number, phone, qualification, avatar_url, is_active, created_at
       FROM users WHERE id = $1 AND role = 'INSTRUCTOR'`,
      [id]
    );
    if (uRes.rows.length === 0) {
      res.status(404).json({ error: 'Instructor not found.' });
      return;
    }
    const coursesRes = await query(
      `SELECT c.id, c.code, c.title, c.category, c.duration, c.is_active,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count,
              (SELECT COUNT(*) FROM topics t WHERE t.course_id = c.id) AS topic_count,
              (SELECT COUNT(*) FROM learning_materials m WHERE m.course_id = c.id) AS material_count,
              (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id) AS assessment_count,
              (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0)
               FROM assessment_attempts att
               JOIN assessments a ON a.id = att.assessment_id
               WHERE a.course_id = c.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score
       FROM courses c
       WHERE c.instructor_id = $1
       ORDER BY c.title ASC`,
      [id]
    );
    res.json({
      instructor: uRes.rows[0],
      courses: coursesRes.rows.map((c) => ({
        ...c,
        student_count: Number(c.student_count || 0),
        topic_count: Number(c.topic_count || 0),
        material_count: Number(c.material_count || 0),
        assessment_count: Number(c.assessment_count || 0),
        avg_score: Number(c.avg_score || 0),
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
      `INSERT INTO users (full_name, email, password_hash, role, department, roll_number, phone, qualification, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, full_name, email, role, department, roll_number, phone, qualification, is_active, created_at`,
      [
        data.full_name.trim(),
        email,
        hash,
        data.role,
        data.department || 'Computer Science',
        data.roll_number || null,
        data.phone || null,
        data.qualification || null,
        data.is_active ?? true,
      ]
    );
    res.status(201).json({ user: result.rows[0] });
  })
);

router.put(
  '/users/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const data = updateUserSchema.parse(req.body);

    const sets: string[] = [];
    const params: any[] = [];
    const map: Array<[string, any]> = [
      ['full_name', data.full_name?.trim()],
      ['role', data.role],
      ['department', data.department],
      ['roll_number', data.roll_number],
      ['phone', data.phone],
      ['qualification', data.qualification],
      ['is_active', data.is_active],
    ];
    for (const [col, val] of map) {
      if (val !== undefined) {
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      }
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
       RETURNING id, full_name, email, role, department, roll_number, phone, qualification, is_active, created_at`,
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

// ---------- COURSE ASSIGNMENT MANAGEMENT ----------
router.get(
  '/assignments',
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT c.id AS course_id, c.code AS course_code, c.title AS course_title, c.category, c.duration, c.is_active,
              c.instructor_id,
              u.full_name AS instructor_name, u.email AS instructor_email, u.roll_number AS instructor_code,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count,
              (SELECT COUNT(*) FROM topics t WHERE t.course_id = c.id) AS topic_count,
              (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id) AS assessment_count
       FROM courses c
       LEFT JOIN users u ON u.id = c.instructor_id
       ORDER BY CASE c.code WHEN 'JAVA101' THEN 0 WHEN 'WEB101' THEN 1 ELSE 2 END, c.title ASC`
    );
    res.json({
      assignments: result.rows.map((r) => ({
        ...r,
        student_count: Number(r.student_count || 0),
        topic_count: Number(r.topic_count || 0),
        assessment_count: Number(r.assessment_count || 0),
      })),
    });
  })
);

router.post(
  '/assignments',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      instructor_id: z.coerce.number().int().positive(),
    });
    const { course_id, instructor_id } = schema.parse(req.body);
    const ins = await query(`SELECT id FROM users WHERE id = $1 AND role = 'INSTRUCTOR'`, [instructor_id]);
    if (ins.rows.length === 0) {
      res.status(400).json({ error: 'Selected user is not a valid instructor.' });
      return;
    }
    const updated = await query(
      `UPDATE courses SET instructor_id = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [course_id, instructor_id]
    );
    if (updated.rows.length === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    res.json({ course: updated.rows[0] });
  })
);

router.delete(
  '/assignments/:courseId',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const courseId = Number(req.params.courseId);
    const updated = await query(
      `UPDATE courses SET instructor_id = NULL, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [courseId]
    );
    if (updated.rows.length === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    res.json({ message: 'Instructor assignment removed.', course: updated.rows[0] });
  })
);

// ---------- STUDENT ENROLLMENT MANAGEMENT ----------
router.get(
  '/enrollments',
  requireRole('ADMIN', 'INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const studentId = req.query.student_id ? Number(req.query.student_id) : undefined;
    const statusFilter = (req.query.status as string | undefined)?.toUpperCase();
    const search = (req.query.search as string | undefined)?.trim();

    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
      conditions.push(`e.status = 'APPROVED'`);
    } else if (statusFilter && ['PENDING', 'APPROVED', 'REJECTED'].includes(statusFilter)) {
      params.push(statusFilter);
      conditions.push(`e.status = $${params.length}`);
    }

    if (courseId) {
      params.push(courseId);
      conditions.push(`e.course_id = $${params.length}`);
    }
    if (studentId) {
      params.push(studentId);
      conditions.push(`e.student_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(u.full_name) LIKE LOWER($${params.length}) OR LOWER(u.email) LIKE LOWER($${params.length}) OR LOWER(c.title) LIKE LOWER($${params.length}) OR LOWER(c.code) LIKE LOWER($${params.length}))`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT e.id, e.course_id, e.student_id, e.status, e.rejection_reason, e.reviewed_at, e.enrolled_at,
         c.code AS course_code, c.title AS course_title,
         u.full_name AS student_name, u.email AS student_email, u.roll_number, u.department,
         rev.full_name AS reviewed_by_name
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = e.student_id
       LEFT JOIN users rev ON rev.id = e.reviewed_by
       ${where}
       ORDER BY CASE e.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END, e.enrolled_at DESC`,
      params
    );
    res.json({ enrollments: result.rows });
  })
);

// Enrollment requests list with status counts
router.get(
  '/enrollment-requests',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const statusFilter = (req.query.status as string | undefined)?.toUpperCase();
    const params: any[] = [];
    const conditions: string[] = [];
    if (statusFilter && ['PENDING', 'APPROVED', 'REJECTED'].includes(statusFilter)) {
      params.push(statusFilter);
      conditions.push(`e.status = $${params.length}`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await query(
      `SELECT e.id, e.course_id, e.student_id, e.status, e.rejection_reason, e.reviewed_at, e.enrolled_at AS requested_at,
         c.code AS course_code, c.title AS course_title,
         u.full_name AS student_name, u.email AS student_email, u.roll_number, u.department
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = e.student_id
       ${where}
       ORDER BY CASE e.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END, e.enrolled_at DESC`,
      params
    );

    const countsRes = await query(`
      SELECT
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected
      FROM enrollments
    `);

    res.json({
      requests: result.rows,
      counts: {
        pending: Number(countsRes.rows[0]?.pending || 0),
        approved: Number(countsRes.rows[0]?.approved || 0),
        rejected: Number(countsRes.rows[0]?.rejected || 0),
      },
    });
  })
);

// Approve enrollment request -> notify student AND assigned instructor!
router.post(
  '/enrollment-requests/:id/approve',
  requireRole('ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const eRes = await query(
      `SELECT e.*, c.code AS course_code, c.title AS course_title, c.instructor_id,
              u.full_name AS student_name
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = e.student_id
       WHERE e.id = $1`,
      [id]
    );
    if (eRes.rows.length === 0) {
      res.status(404).json({ error: 'Enrollment request not found.' });
      return;
    }
    const reqRow = eRes.rows[0];

    const updated = await query(
      `UPDATE enrollments
       SET status = 'APPROVED', rejection_reason = NULL, reviewed_by = $2, reviewed_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, req.user!.userId]
    );

    // Notify student
    await createNotification({
      userId: Number(reqRow.student_id),
      type: 'ENROLLMENT_APPROVED',
      title: 'Enrollment Approved!',
      message: `Your enrollment in ${reqRow.course_code} — ${reqRow.course_title} has been approved. You can now access topics, materials, and assessments.`,
      link: `/student/courses/${reqRow.course_id}`,
    });

    // Notify assigned instructor
    if (reqRow.instructor_id) {
      await createNotification({
        userId: Number(reqRow.instructor_id),
        type: 'NEW_STUDENT_ENROLLED',
        title: `New Student Enrolled in ${reqRow.course_code}`,
        message: `${reqRow.student_name} is now enrolled in your course ${reqRow.course_code} — ${reqRow.course_title}.`,
        link: `/instructor/courses`,
      });
    }

    res.json({ enrollment: updated.rows[0], message: 'Enrollment approved and notifications sent.' });
  })
);

// Reject enrollment request with reason -> notify student!
router.post(
  '/enrollment-requests/:id/reject',
  requireRole('ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const reason = String(req.body?.rejection_reason || req.body?.reason || '').trim();

    const eRes = await query(
      `SELECT e.*, c.code AS course_code, c.title AS course_title, u.full_name AS student_name
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = e.student_id
       WHERE e.id = $1`,
      [id]
    );
    if (eRes.rows.length === 0) {
      res.status(404).json({ error: 'Enrollment request not found.' });
      return;
    }
    const reqRow = eRes.rows[0];

    const updated = await query(
      `UPDATE enrollments
       SET status = 'REJECTED', rejection_reason = $2, reviewed_by = $3, reviewed_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, reason || 'Request rejected by administrator.', req.user!.userId]
    );

    await createNotification({
      userId: Number(reqRow.student_id),
      type: 'ENROLLMENT_REJECTED',
      title: `Enrollment Rejected — ${reqRow.course_code}`,
      message: `Your request for ${reqRow.course_code} — ${reqRow.course_title} was rejected.${reason ? ` Reason: ${reason}` : ''}`,
      link: '/dashboard',
    });

    res.json({ enrollment: updated.rows[0], message: 'Enrollment rejected and student notified.' });
  })
);

// Admin: View Instructor Activities (optionally filtered by instructor/course)
router.get(
  '/instructor-activities',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const instructorId = req.query.instructor_id ? Number(req.query.instructor_id) : undefined;
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const params: any[] = [];
    const conditions: string[] = [];

    if (instructorId) {
      params.push(instructorId);
      conditions.push(`ia.instructor_id = $${params.length}`);
    }
    if (courseId) {
      params.push(courseId);
      conditions.push(`ia.course_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT ia.id, ia.instructor_id, u.full_name AS instructor_name, u.email AS instructor_email,
              ia.course_id, c.code AS course_code, c.title AS course_title,
              ia.topic_name, ia.concept_name, ia.activity_type, ia.description, ia.created_at
       FROM instructor_activities ia
       JOIN users u ON u.id = ia.instructor_id
       LEFT JOIN courses c ON c.id = ia.course_id
       ${where}
       ORDER BY ia.created_at DESC, ia.id DESC
       LIMIT 200`,
      params
    );

    res.json({ activities: result.rows });
  })
);

// Admin: View ALL Courses -> Topics -> Concepts -> Learning Materials
router.get(
  '/all-materials',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const params: any[] = [];
    const conditions: string[] = [];
    if (courseId) {
      params.push(courseId);
      conditions.push(`m.course_id = $${params.length}`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT m.id, m.course_id, c.code AS course_code, c.title AS course_title,
              m.topic_id, m.topic, COALESCE(NULLIF(m.concept, ''), m.topic) AS concept,
              COALESCE(t.module_group, m.topic) AS module_group,
              m.title, m.description, m.material_type, m.file_name, m.mime_type,
              m.external_url, m.content_text, m.is_published, m.created_at,
              u.full_name AS instructor_name
       FROM learning_materials m
       JOIN courses c ON c.id = m.course_id
       LEFT JOIN topics t ON t.id = m.topic_id
       LEFT JOIN users u ON u.id = m.uploaded_by
       ${where}
       ORDER BY c.code ASC, module_group ASC, m.topic ASC, m.created_at DESC`,
      params
    );
    res.json({ materials: result.rows });
  })
);

router.post(
  '/enrollments',
  requireRole('ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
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
      `INSERT INTO enrollments (course_id, student_id, status, reviewed_by, reviewed_at)
       VALUES ($1, $2, 'APPROVED', $3, NOW())
       ON CONFLICT (course_id, student_id)
       DO UPDATE SET status = 'APPROVED', rejection_reason = NULL, reviewed_by = $3, reviewed_at = NOW()
       RETURNING id, course_id, student_id, status, enrolled_at`,
      [data.course_id, data.student_id, req.user!.userId]
    );

    if (result.rows.length === 0) {
      res.status(409).json({ error: 'Student is already enrolled in this course.' });
      return;
    }
    res.status(201).json({ enrollment: result.rows[0] });
  })
);

// Bulk enroll multiple students in a course
router.post(
  '/enrollments/bulk',
  requireRole('ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      student_ids: z.array(z.coerce.number().int().positive()).min(1),
    });
    const { course_id, student_ids } = schema.parse(req.body);
    let enrolledCount = 0;
    const courseRes = await query<{ code: string; title: string; instructor_id: number | null }>(
      `SELECT code, title, instructor_id FROM courses WHERE id = $1`,
      [course_id]
    );
    const course = courseRes.rows[0];
    for (const sid of student_ids) {
      const r = await query(
        `INSERT INTO enrollments (course_id, student_id, status, reviewed_by, reviewed_at)
         VALUES ($1, $2, 'APPROVED', $3, NOW())
         ON CONFLICT (course_id, student_id)
         DO UPDATE SET status = 'APPROVED', rejection_reason = NULL, reviewed_by = $3, reviewed_at = NOW()
         RETURNING id`,
        [course_id, sid, req.user!.userId]
      );
      if (r.rowCount > 0) {
        enrolledCount++;
        if (course) {
          await createNotification({
            userId: sid,
            type: 'ENROLLMENT_APPROVED',
            title: `Enrolled in ${course.code}`,
            message: `You have been enrolled in ${course.code} — ${course.title}.`,
            link: `/student/courses/${course_id}`,
          });
        }
      }
    }
    res.status(201).json({ enrolledCount, requestedCount: student_ids.length });
  })
);

// Change an enrollment's course
router.put(
  '/enrollments/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const schema = z.object({ course_id: z.coerce.number().int().positive() });
    const { course_id } = schema.parse(req.body);
    const result = await query(
      `UPDATE enrollments SET course_id = $2 WHERE id = $1 RETURNING *`,
      [id, course_id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Enrollment not found.' });
      return;
    }
    res.json({ enrollment: result.rows[0] });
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

// ---------- ASSESSMENT MONITORING (Admin) ----------
router.get(
  '/assessments',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const status = (req.query.status as string | undefined)?.toUpperCase();
    const params: any[] = [];
    const conditions: string[] = [];

    if (courseId) {
      params.push(courseId);
      conditions.push(`a.course_id = $${params.length}`);
    }
    if (status === 'PUBLISHED') conditions.push(`a.is_published = TRUE`);
    if (status === 'DRAFT') conditions.push(`a.is_published = FALSE`);

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT a.id, a.title, a.description, a.duration_minutes, a.total_marks, a.passing_marks_pct,
              a.is_published, a.results_released, a.start_date, a.end_date, a.created_at,
              c.id AS course_id, c.code AS course_code, c.title AS course_title,
              u.full_name AS instructor_name,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrolled_students,
              (SELECT COUNT(*) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS attempted_count,
              (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score,
              (SELECT COUNT(*) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND att.passed = TRUE) AS passed_count
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       LEFT JOIN users u ON u.id = a.created_by
       ${where}
       ORDER BY a.created_at DESC`,
      params
    );

    res.json({
      assessments: result.rows.map((r) => ({
        ...r,
        enrolled_students: Number(r.enrolled_students || 0),
        attempted_count: Number(r.attempted_count || 0),
        avg_score: Number(r.avg_score || 0),
        passed_count: Number(r.passed_count || 0),
      })),
    });
  })
);

router.post(
  '/assessments/:id/toggle-publish',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await query('SELECT id, is_published FROM assessments WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const nextState =
      req.body?.is_published !== undefined
        ? Boolean(req.body.is_published)
        : !Boolean(existing.rows[0].is_published);
    const updated = await query(
      `UPDATE assessments SET is_published = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, nextState]
    );
    res.json({ assessment: updated.rows[0] });
  })
);

export default router;
