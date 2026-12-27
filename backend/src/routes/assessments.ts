import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import {
  authenticate,
  requireRole,
  canAccessCourse,
  canManageCourse,
  AuthenticatedRequest,
} from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { recalculateAssessmentTotalMarks, finalizeIfExpired } from '../services/gradingService';

const router = Router();
router.use(authenticate);

const assessmentSchema = z.object({
  course_id: z.coerce.number().int().positive(),
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional(),
  topics: z.array(z.string()).optional(),
  duration_minutes: z.coerce.number().int().min(1).max(300),
  passing_marks_pct: z.coerce.number().int().min(0).max(100).default(50),
  passing_marks: z.coerce.number().min(0).optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
});

// List assessments (role-scoped)
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const statusFilter = (req.query.status as string | undefined)?.toUpperCase();
    const search = (req.query.search as string | undefined)?.trim();

    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'STUDENT') {
      params.push(req.user!.userId);
      conditions.push(`EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = a.course_id AND e.student_id = $${params.length} AND e.status = 'APPROVED')`);
      conditions.push(`a.is_published = TRUE`);
    } else if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }

    if (courseId) {
      params.push(courseId);
      conditions.push(`a.course_id = $${params.length}`);
    }
    if (statusFilter === 'PUBLISHED') conditions.push(`a.is_published = TRUE`);
    if (statusFilter === 'DRAFT') conditions.push(`a.is_published = FALSE`);
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(LOWER(a.title) LIKE LOWER($${params.length}) OR LOWER(c.title) LIKE LOWER($${params.length}) OR LOWER(c.code) LIKE LOWER($${params.length}))`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    if (req.user!.role === 'STUDENT') {
      params.push(req.user!.userId);
      const stuIdx = params.length;
      const result = await query(
        `SELECT a.id, a.course_id, c.code AS course_code, c.title AS course_title,
                a.title, a.description, a.topics_json, a.duration_minutes, a.passing_marks_pct, a.passing_marks, a.total_marks,
                a.is_published, a.results_released, a.start_date, a.end_date, a.due_date, a.created_at,
                (SELECT COUNT(*) FROM assessment_questions aq WHERE aq.assessment_id = a.id) AS question_count,
                att.id AS attempt_id, att.status AS attempt_status, att.expires_at,
                att.score_obtained, att.percentage, att.passed, att.submitted_at
         FROM assessments a
         JOIN courses c ON c.id = a.course_id
         LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.student_id = $${stuIdx}
         ${where}
         ORDER BY a.created_at DESC`,
        params
      );

      // Lazily finalize any expired in-progress attempts
      for (const row of result.rows) {
        if (row.attempt_id && row.attempt_status === 'IN_PROGRESS') {
          const expired = await finalizeIfExpired({
            id: row.attempt_id,
            status: row.attempt_status,
            expires_at: row.expires_at,
          });
          if (expired) {
            const refreshed = await query(
              `SELECT status, score_obtained, percentage, passed, submitted_at FROM assessment_attempts WHERE id = $1`,
              [row.attempt_id]
            );
            if (refreshed.rows[0]) {
              row.attempt_status = refreshed.rows[0].status;
              row.score_obtained = refreshed.rows[0].score_obtained;
              row.percentage = refreshed.rows[0].percentage;
              row.passed = refreshed.rows[0].passed;
              row.submitted_at = refreshed.rows[0].submitted_at;
            }
          }
        }
      }

      res.json({
        assessments: result.rows.map((r) => ({
          ...r,
          question_count: Number(r.question_count || 0),
          score_obtained: r.score_obtained !== null ? Number(r.score_obtained) : null,
          percentage: r.percentage !== null ? Number(r.percentage) : null,
        })),
      });
      return;
    }

    const result = await query(
      `SELECT a.*, c.code AS course_code, c.title AS course_title,
              (SELECT COUNT(*) FROM assessment_questions aq WHERE aq.assessment_id = a.id) AS question_count,
              (SELECT COUNT(*) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS submission_count,
              (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       ${where}
       ORDER BY a.created_at DESC`,
      params
    );

    res.json({
      assessments: result.rows.map((r) => ({
        ...r,
        question_count: Number(r.question_count || 0),
        submission_count: Number(r.submission_count || 0),
        avg_score: Number(r.avg_score || 0),
      })),
    });
  })
);

// Get assessment details (Strips correct answers & explanations for students!)
router.get(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const aRes = await query(
      `SELECT a.*, c.code AS course_code, c.title AS course_title
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       WHERE a.id = $1`,
      [id]
    );
    if (aRes.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const assessment = aRes.rows[0];
    const allowed = await canAccessCourse(req.user!, Number(assessment.course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Access denied. You are not enrolled in this course.' });
      return;
    }

    if (req.user!.role === 'STUDENT' && !assessment.is_published) {
      res.status(403).json({ error: 'This assessment is not yet published.' });
      return;
    }

    if (req.user!.role === 'STUDENT') {
      const attRes = await query(
        `SELECT id, status, started_at, expires_at, submitted_at, score_obtained, total_marks, percentage, passed
         FROM assessment_attempts
         WHERE assessment_id = $1 AND student_id = $2`,
        [id, req.user!.userId]
      );
      const qCountRes = await query(
        `SELECT COUNT(*) AS cnt FROM assessment_questions WHERE assessment_id = $1`,
        [id]
      );
      res.json({
        assessment: {
          ...assessment,
          question_count: Number(qCountRes.rows[0]?.cnt || 0),
        },
        attempt: attRes.rows[0] || null,
      });
      return;
    }

    const qRes = await query(
      `SELECT aq.id AS link_id, aq.question_order, aq.marks AS assigned_marks,
              q.id, q.topic, q.difficulty, q.question_text,
              q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation, q.is_ai_generated, q.ai_provider, q.status
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       WHERE aq.assessment_id = $1
       ORDER BY aq.question_order ASC, aq.id ASC`,
      [id]
    );

    const subsRes = await query(
      `SELECT att.id AS attempt_id, att.status, att.started_at, att.submitted_at,
              att.score_obtained, att.total_marks, att.percentage, att.passed,
              u.id AS student_id, u.full_name AS student_name, u.email, u.roll_number
       FROM assessment_attempts att
       JOIN users u ON u.id = att.student_id
       WHERE att.assessment_id = $1
       ORDER BY att.submitted_at DESC NULLS LAST, att.started_at DESC`,
      [id]
    );

    res.json({
      assessment,
      questions: qRes.rows,
      submissions: subsRes.rows.map((s) => ({
        ...s,
        score_obtained: Number(s.score_obtained),
        total_marks: Number(s.total_marks),
        percentage: Number(s.percentage),
      })),
    });
  })
);

router.post(
  '/',
  requireRole('INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const data = assessmentSchema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to create assessments for this course.' });
      return;
    }

    const result = await query(
      `INSERT INTO assessments
         (course_id, created_by, title, description, topics_json, duration_minutes, passing_marks_pct, passing_marks, start_date, end_date, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.course_id,
        req.user!.userId,
        data.title.trim(),
        data.description || '',
        JSON.stringify(data.topics || []),
        data.duration_minutes,
        data.passing_marks_pct,
        data.passing_marks ?? 0,
        data.start_date || null,
        data.end_date || null,
        data.end_date || data.due_date || null,
      ]
    );
    res.status(201).json({ assessment: result.rows[0] });
  })
);

router.put(
  '/:id',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = await query('SELECT * FROM assessments WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(existing.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to update this assessment.' });
      return;
    }

    const data = assessmentSchema.partial().parse(req.body);
    const sets: string[] = [];
    const params: any[] = [];
    if (data.title !== undefined) {
      params.push(data.title.trim());
      sets.push(`title = $${params.length}`);
    }
    if (data.description !== undefined) {
      params.push(data.description);
      sets.push(`description = $${params.length}`);
    }
    if (data.topics !== undefined) {
      params.push(JSON.stringify(data.topics));
      sets.push(`topics_json = $${params.length}`);
    }
    if (data.duration_minutes !== undefined) {
      params.push(data.duration_minutes);
      sets.push(`duration_minutes = $${params.length}`);
    }
    if (data.passing_marks_pct !== undefined) {
      params.push(data.passing_marks_pct);
      sets.push(`passing_marks_pct = $${params.length}`);
    }
    if (data.passing_marks !== undefined) {
      params.push(data.passing_marks);
      sets.push(`passing_marks = $${params.length}`);
    }
    if (data.start_date !== undefined) {
      params.push(data.start_date);
      sets.push(`start_date = $${params.length}`);
    }
    if (data.end_date !== undefined) {
      params.push(data.end_date);
      sets.push(`end_date = $${params.length}`);
    }
    if (data.due_date !== undefined) {
      params.push(data.due_date);
      sets.push(`due_date = $${params.length}`);
    }

    if (sets.length === 0) {
      res.status(400).json({ error: 'No fields provided to update.' });
      return;
    }
    params.push(id);
    const result = await query(
      `UPDATE assessments SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );
    res.json({ assessment: result.rows[0] });
  })
);

// Attach question(s) to assessment
router.post(
  '/:id/questions',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const assessmentId = Number(req.params.id);
    const schema = z.object({
      question_ids: z.array(z.coerce.number().int().positive()).min(1),
    });
    const { question_ids } = schema.parse(req.body);

    const aRes = await query('SELECT * FROM assessments WHERE id = $1', [assessmentId]);
    if (aRes.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const assessment = aRes.rows[0];
    const allowed = await canManageCourse(req.user!, Number(assessment.course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to modify this assessment.' });
      return;
    }

    const maxOrdRes = await query<{ max_ord: string }>(
      `SELECT COALESCE(MAX(question_order), 0) AS max_ord FROM assessment_questions WHERE assessment_id = $1`,
      [assessmentId]
    );
    let order = Number(maxOrdRes.rows[0]?.max_ord || 0);

    const added: number[] = [];
    const skippedUnapproved: number[] = [];

    for (const qId of question_ids) {
      const qRes = await query('SELECT id, course_id, marks, status, is_ai_generated FROM questions WHERE id = $1', [qId]);
      if (qRes.rows.length === 0) continue;
      const q = qRes.rows[0];
      if (Number(q.course_id) !== Number(assessment.course_id)) continue;

      // Business Rule: Unapproved AI questions cannot be added to a published assessment
      if (q.is_ai_generated && q.status !== 'APPROVED') {
        skippedUnapproved.push(qId);
        continue;
      }

      order++;
      await query(
        `INSERT INTO assessment_questions (assessment_id, question_id, question_order, marks)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (assessment_id, question_id) DO NOTHING`,
        [assessmentId, qId, order, Number(q.marks || 1)]
      );
      added.push(qId);
    }

    const totalMarks = await recalculateAssessmentTotalMarks(assessmentId);

    if (added.length === 0 && skippedUnapproved.length > 0) {
      res.status(400).json({
        error: 'AI-generated questions must be approved by the instructor before adding to an assessment.',
        skippedUnapproved,
      });
      return;
    }

    res.json({
      addedCount: added.length,
      skippedUnapproved,
      totalMarks,
    });
  })
);

router.delete(
  '/:id/questions/:questionId',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const assessmentId = Number(req.params.id);
    const questionId = Number(req.params.questionId);
    const aRes = await query('SELECT course_id FROM assessments WHERE id = $1', [assessmentId]);
    if (aRes.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(aRes.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to modify this assessment.' });
      return;
    }

    await query(
      `DELETE FROM assessment_questions WHERE assessment_id = $1 AND question_id = $2`,
      [assessmentId, questionId]
    );
    const totalMarks = await recalculateAssessmentTotalMarks(assessmentId);
    res.json({ message: 'Question removed from assessment.', totalMarks });
  })
);

// Publish / Unpublish assessment (Strictly blocks if any AI question is unapproved!)
router.post(
  '/:id/publish',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const publish = req.body?.is_published !== undefined ? Boolean(req.body.is_published) : true;

    const aRes = await query('SELECT * FROM assessments WHERE id = $1', [id]);
    if (aRes.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const allowed = req.user!.role === 'ADMIN' || (await canManageCourse(req.user!, Number(aRes.rows[0].course_id)));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to publish this assessment.' });
      return;
    }

    if (publish) {
      const qCountRes = await query<{ cnt: string }>(
        `SELECT COUNT(*) AS cnt FROM assessment_questions WHERE assessment_id = $1`,
        [id]
      );
      if (Number(qCountRes.rows[0]?.cnt || 0) === 0) {
        res.status(400).json({ error: 'Cannot publish an assessment with zero questions.' });
        return;
      }

      // Business Rule check: All AI-generated questions MUST be approved before publishing!
      const unapprovedAi = await query(
        `SELECT q.id, q.status
         FROM assessment_questions aq
         JOIN questions q ON q.id = aq.question_id
         WHERE aq.assessment_id = $1 AND q.is_ai_generated = TRUE AND q.status <> 'APPROVED'`,
        [id]
      );
      if (unapprovedAi.rows.length > 0) {
        res.status(400).json({
          error: `Cannot publish: ${unapprovedAi.rows.length} AI-generated question(s) are not yet approved by the instructor.`,
        });
        return;
      }

      await recalculateAssessmentTotalMarks(id);
    }

    const updated = await query(
      `UPDATE assessments SET is_published = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, publish]
    );
    res.json({ assessment: updated.rows[0] });
  })
);

// Release / Hide results (Controls visibility of correct answers to students!)
router.post(
  '/:id/release-results',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const release = req.body?.results_released !== undefined ? Boolean(req.body.results_released) : true;

    const aRes = await query('SELECT course_id FROM assessments WHERE id = $1', [id]);
    if (aRes.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(aRes.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to update result visibility.' });
      return;
    }

    const updated = await query(
      `UPDATE assessments SET results_released = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, release]
    );
    res.json({ assessment: updated.rows[0] });
  })
);

router.delete(
  '/:id',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const aRes = await query('SELECT course_id, is_published FROM assessments WHERE id = $1', [id]);
    if (aRes.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(aRes.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to delete this assessment.' });
      return;
    }
    if (req.user!.role === 'INSTRUCTOR' && aRes.rows[0].is_published) {
      res.status(400).json({ error: 'Unpublish this assessment first — only draft assessments can be deleted.' });
      return;
    }
    await query('DELETE FROM assessments WHERE id = $1', [id]);
    res.json({ message: 'Assessment deleted successfully.' });
  })
);

export default router;
