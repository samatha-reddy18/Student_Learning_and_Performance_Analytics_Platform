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
import { notifyAdmins } from '../services/notificationService';

const router = Router();
router.use(authenticate);

const courseSchema = z.object({
  code: z.string().min(2).max(30),
  title: z.string().min(3).max(180),
  description: z.string().max(2000).optional(),
  category: z.string().max(80).optional(),
  duration: z.string().max(60).optional(),
  thumbnail_url: z.string().max(500).nullable().optional(),
  instructor_id: z.coerce.number().int().positive().nullable().optional(),
  is_active: z.boolean().optional(),
});

// Student Catalog: ALL active courses created by Admin with student's enrollment request status
router.get(
  '/catalog',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const search = (req.query.search as string | undefined)?.trim();
    const params: any[] = [req.user!.userId];
    const conditions: string[] = [`c.is_active = TRUE`];
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(c.title) LIKE LOWER($${params.length}) OR LOWER(c.code) LIKE LOWER($${params.length}) OR LOWER(c.description) LIKE LOWER($${params.length}))`
      );
    }

    const result = await query(
      `SELECT
         c.id, c.code, c.title, c.description, c.category, c.duration, c.instructor_id,
         u.full_name AS instructor_name,
         (SELECT COUNT(*) FROM enrollments e2 WHERE e2.course_id = c.id AND e2.status = 'APPROVED') AS student_count,
         (SELECT COUNT(*) FROM topics t WHERE t.course_id = c.id AND t.is_published = TRUE) AS topic_count,
         (SELECT COUNT(*) FROM learning_materials m WHERE m.course_id = c.id AND m.is_published = TRUE) AS material_count,
         (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id AND a.is_published = TRUE) AS assessment_count,
         e.id AS enrollment_id,
         e.status AS enrollment_status,
         e.rejection_reason,
         e.enrolled_at AS requested_at
       FROM courses c
       LEFT JOIN users u ON u.id = c.instructor_id
       LEFT JOIN enrollments e ON e.course_id = c.id AND e.student_id = $1
       WHERE ${conditions.join(' AND ')}
       ORDER BY CASE c.code WHEN 'JAVA101' THEN 0 WHEN 'WEB101' THEN 1 ELSE 2 END, c.title ASC`,
      params
    );

    res.json({
      courses: result.rows.map((c) => ({
        ...c,
        student_count: Number(c.student_count || 0),
        topic_count: Number(c.topic_count || 0),
        material_count: Number(c.material_count || 0),
        assessment_count: Number(c.assessment_count || 0),
        enrollment_status: c.enrollment_status || 'NOT_ENROLLED',
      })),
    });
  })
);

// Student: Request enrollment in a course (starts as PENDING, notifies Admin!)
router.post(
  '/:id/request-enrollment',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = Number(req.params.id);
    const studentId = req.user!.userId;

    const cRes = await query(`SELECT id, code, title, is_active FROM courses WHERE id = $1`, [courseId]);
    if (cRes.rows.length === 0 || !cRes.rows[0].is_active) {
      res.status(404).json({ error: 'Course not found or inactive.' });
      return;
    }
    const course = cRes.rows[0];

    const existing = await query(
      `SELECT id, status FROM enrollments WHERE course_id = $1 AND student_id = $2`,
      [courseId, studentId]
    );
    if (existing.rows.length > 0) {
      const cur = existing.rows[0];
      if (cur.status === 'APPROVED') {
        res.status(409).json({ error: 'You are already enrolled in this course.' });
        return;
      }
      if (cur.status === 'PENDING') {
        res.status(409).json({ error: 'Your enrollment request is already pending admin approval.' });
        return;
      }
      // Allow re-requesting if previously REJECTED
      const updated = await query(
        `UPDATE enrollments
         SET status = 'PENDING', rejection_reason = NULL, reviewed_by = NULL, reviewed_at = NULL, enrolled_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [cur.id]
      );
      await notifyAdmins({
        type: 'ENROLLMENT_REQUEST',
        title: 'Enrollment Re-requested',
        message: `${req.user!.fullName} requested enrollment in ${course.code} — ${course.title}.`,
        link: '/admin/enrollments',
      });
      res.status(201).json({ enrollment: updated.rows[0], message: 'Enrollment request submitted for Admin approval.' });
      return;
    }

    const inserted = await query(
      `INSERT INTO enrollments (course_id, student_id, status)
       VALUES ($1, $2, 'PENDING')
       RETURNING *`,
      [courseId, studentId]
    );

    await notifyAdmins({
      type: 'ENROLLMENT_REQUEST',
      title: 'New Enrollment Request',
      message: `${req.user!.fullName} requested enrollment in ${course.code} — ${course.title}.`,
      link: '/admin/enrollments',
    });

    res.status(201).json({ enrollment: inserted.rows[0], message: 'Enrollment request submitted for Admin approval.' });
  })
);

// List courses (Role-scoped: Students strictly see ONLY APPROVED enrolled courses!)
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const search = (req.query.search as string | undefined)?.trim();
    const category = (req.query.category as string | undefined)?.trim();
    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'STUDENT') {
      params.push(req.user!.userId);
      conditions.push(`EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.student_id = $${params.length} AND e.status = 'APPROVED')`);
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

    const isStudent = req.user!.role === 'STUDENT';
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT
         c.id, c.code, c.title, c.description, c.category, c.duration, c.thumbnail_url, c.instructor_id, c.is_active, c.created_at,
         u.full_name AS instructor_name, u.email AS instructor_email,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'APPROVED') AS student_count,
         (SELECT COUNT(*) FROM topics t WHERE t.course_id = c.id ${isStudent ? 'AND t.is_published = TRUE' : ''}) AS topic_count,
         ${isStudent ? `(SELECT COUNT(*) FROM topic_completions tc JOIN topics t2 ON t2.id = tc.topic_id WHERE t2.course_id = c.id AND t2.is_published = TRUE AND tc.student_id = $1 AND tc.status = 'COMPLETED') AS completed_topics,` : '0 AS completed_topics,'}
         (SELECT COUNT(*) FROM learning_materials m WHERE m.course_id = c.id ${isStudent ? 'AND m.is_published = TRUE' : ''}) AS material_count,
         (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id ${isStudent ? 'AND a.is_published = TRUE' : ''}) AS assessment_count,
         (SELECT COUNT(*) FROM questions q WHERE q.course_id = c.id AND q.status = 'PENDING_REVIEW') AS pending_questions
       FROM courses c
       LEFT JOIN users u ON u.id = c.instructor_id
       ${where}
       ORDER BY CASE c.code WHEN 'JAVA101' THEN 0 WHEN 'WEB101' THEN 1 ELSE 2 END, c.created_at DESC, c.id DESC`,
      params
    );

    res.json({
      courses: result.rows.map((c) => {
        const totalTopics = Number(c.topic_count || 0);
        const completedTopics = Number(c.completed_topics || 0);
        return {
          ...c,
          student_count: Number(c.student_count || 0),
          topic_count: totalTopics,
          completed_topics: completedTopics,
          progress_pct: totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0,
          material_count: Number(c.material_count || 0),
          assessment_count: Number(c.assessment_count || 0),
          pending_questions: Number(c.pending_questions || 0),
        };
      }),
    });
  })
);

// Get single course details (Enforces APPROVED enrollment check for students!)
router.get(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = Number(req.params.id);
    const allowed = await canAccessCourse(req.user!, courseId);
    if (!allowed) {
      res.status(403).json({
        error: 'Access denied. Your enrollment in this course is not approved yet.',
      });
      return;
    }

    const courseRes = await query(
      `SELECT c.*, u.full_name AS instructor_name, u.email AS instructor_email,
         (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'APPROVED') AS student_count,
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

    const isStudent = req.user!.role === 'STUDENT';
    const topicsRes = await query(
      `SELECT t.id, t.course_id, t.module_group, t.title, t.description, t.topic_order, t.is_published, t.created_at,
              (SELECT COUNT(*) FROM learning_materials m WHERE m.topic_id = t.id ${isStudent ? 'AND m.is_published = TRUE' : ''}) AS total_materials_count
              ${
                isStudent
                  ? `, (SELECT COUNT(*) FROM learning_materials m JOIN material_views mv ON mv.material_id = m.id AND mv.student_id = $2 WHERE m.topic_id = t.id AND m.is_published = TRUE) AS viewed_materials_count,
                     COALESCE((SELECT tc.status FROM topic_completions tc WHERE tc.topic_id = t.id AND tc.student_id = $2), 'NOT_STARTED') AS completion_status,
                     EXISTS (SELECT 1 FROM topic_completions tc WHERE tc.topic_id = t.id AND tc.student_id = $2 AND tc.status = 'COMPLETED') AS is_completed`
                  : `, 0 AS viewed_materials_count, 'NOT_STARTED' AS completion_status, FALSE AS is_completed`
              }
       FROM topics t
       WHERE t.course_id = $1 ${isStudent ? 'AND t.is_published = TRUE' : ''}
       ORDER BY t.topic_order ASC, t.id ASC`,
      isStudent ? [courseId, req.user!.userId] : [courseId]
    );

    const materialsRes = await query(
      `SELECT m.id, m.course_id, m.topic_id, m.title, m.topic, m.concept, m.description, m.material_type,
              m.file_name, m.mime_type, m.external_url, m.content_text, m.is_published, m.created_at,
              u.full_name AS uploaded_by_name
              ${isStudent ? `, EXISTS (SELECT 1 FROM material_views mv WHERE mv.material_id = m.id AND mv.student_id = $2) AS is_viewed` : `, FALSE AS is_viewed`}
       FROM learning_materials m
       LEFT JOIN users u ON u.id = m.uploaded_by
       WHERE m.course_id = $1 ${isStudent ? 'AND m.is_published = TRUE' : ''}
       ORDER BY m.material_type ASC, m.id ASC`,
      isStudent ? [courseId, req.user!.userId] : [courseId]
    );

    const assessmentsRes = await query(
      `SELECT a.id, a.title, a.description, a.duration_minutes, a.passing_marks_pct, a.total_marks,
              a.is_published, a.results_released, a.due_date, a.created_at,
              (SELECT COUNT(*) FROM assessment_questions aq WHERE aq.assessment_id = a.id) AS question_count
              ${
                isStudent
                  ? `, att.id AS attempt_id, att.status AS attempt_status, att.percentage AS attempt_percentage, att.passed AS attempt_passed, att.expires_at AS attempt_expires_at`
                  : `, (SELECT COUNT(*) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED','AUTO_SUBMITTED')) AS submission_count`
              }
       FROM assessments a
       ${isStudent ? `LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.student_id = $2` : ''}
       WHERE a.course_id = $1 ${isStudent ? 'AND a.is_published = TRUE' : ''}
       ORDER BY a.created_at DESC`,
      isStudent ? [courseId, req.user!.userId] : [courseId]
    );

    let enrolledStudents: any[] = [];
    if (req.user!.role === 'ADMIN' || req.user!.role === 'INSTRUCTOR') {
      const stuRes = await query(
        `SELECT u.id, u.full_name, u.email, u.roll_number, u.department, e.id AS enrollment_id, e.enrolled_at, e.status
         FROM enrollments e
         JOIN users u ON u.id = e.student_id
         WHERE e.course_id = $1 AND e.status = 'APPROVED'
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
      topics: topicsRes.rows,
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
      `INSERT INTO courses (code, title, description, category, duration, thumbnail_url, instructor_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        data.code.trim().toUpperCase(),
        data.title.trim(),
        data.description || '',
        data.category || 'Computer Science',
        data.duration || '8 Weeks',
        data.thumbnail_url || null,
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
    if (data.duration !== undefined) {
      params.push(data.duration);
      sets.push(`duration = $${params.length}`);
    }
    if (data.thumbnail_url !== undefined) {
      params.push(data.thumbnail_url);
      sets.push(`thumbnail_url = $${params.length}`);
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
