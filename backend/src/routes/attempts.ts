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
import { submitAndGradeAttempt, finalizeIfExpired } from '../services/gradingService';

const router = Router();
router.use(authenticate);

// Start or Resume an assessment attempt (Server-authoritative persistent timer!)
router.post(
  '/start/:assessmentId',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const assessmentId = Number(req.params.assessmentId);
    const studentId = req.user!.userId;

    const aRes = await query(
      `SELECT a.*, c.code AS course_code, c.title AS course_title
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       WHERE a.id = $1`,
      [assessmentId]
    );
    if (aRes.rows.length === 0) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const assessment = aRes.rows[0];
    // Business Rule: Students can access only enrolled courses
    const enrolled = await canAccessCourse(req.user!, Number(assessment.course_id));
    if (!enrolled) {
      res.status(403).json({ error: 'Access denied. You are not enrolled in this course.' });
      return;
    }

    if (!assessment.is_published) {
      res.status(403).json({ error: 'This assessment is not published yet.' });
      return;
    }

    // Check existing attempt (UNIQUE(assessment_id, student_id))
    let attRes = await query(
      `SELECT * FROM assessment_attempts WHERE assessment_id = $1 AND student_id = $2`,
      [assessmentId, studentId]
    );

    let attempt = attRes.rows[0];

    if (attempt) {
      if (attempt.status === 'IN_PROGRESS') {
        const expired = await finalizeIfExpired(attempt);
        if (expired) {
          res.status(409).json({
            error: 'Your assessment timer expired and your attempt was automatically submitted.',
            attemptId: Number(attempt.id),
            status: 'AUTO_SUBMITTED',
          });
          return;
        }
      } else {
        // Duplicate attempt prevented!
        res.status(409).json({
          error: 'Duplicate attempt prevented: you have already submitted this assessment.',
          attemptId: Number(attempt.id),
          status: attempt.status,
        });
        return;
      }
    } else {
      const durationMs = Number(assessment.duration_minutes) * 60 * 1000;
      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + durationMs);

      const inserted = await query(
        `INSERT INTO assessment_attempts
           (assessment_id, student_id, status, started_at, expires_at, total_marks)
         VALUES ($1, $2, 'IN_PROGRESS', $3, $4, $5)
         RETURNING *`,
        [assessmentId, studentId, startedAt.toISOString(), expiresAt.toISOString(), assessment.total_marks]
      );
      attempt = inserted.rows[0];
    }

    // STRICTLY strip correct_option and explanation so answers cannot be inspected in DevTools!
    const qRes = await query(
      `SELECT q.id, q.topic, q.difficulty, q.question_text,
              q.option_a, q.option_b, q.option_c, q.option_d,
              aq.marks, aq.question_order
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       WHERE aq.assessment_id = $1
       ORDER BY aq.question_order ASC, aq.id ASC`,
      [assessmentId]
    );

    const savedAnsRes = await query(
      `SELECT question_id, selected_option FROM attempt_answers WHERE attempt_id = $1`,
      [attempt.id]
    );
    const savedAnswers: Record<number, string | null> = {};
    for (const r of savedAnsRes.rows) {
      savedAnswers[Number(r.question_id)] = r.selected_option;
    }

    res.json({
      attempt: {
        id: Number(attempt.id),
        assessment_id: Number(attempt.assessment_id),
        status: attempt.status,
        started_at: new Date(attempt.started_at).toISOString(),
        expires_at: new Date(attempt.expires_at).toISOString(),
      },
      serverNow: new Date().toISOString(),
      assessment: {
        id: Number(assessment.id),
        course_id: Number(assessment.course_id),
        course_code: assessment.course_code,
        course_title: assessment.course_title,
        title: assessment.title,
        description: assessment.description,
        duration_minutes: Number(assessment.duration_minutes),
        passing_marks_pct: Number(assessment.passing_marks_pct),
        total_marks: Number(assessment.total_marks),
        results_released: Boolean(assessment.results_released),
      },
      questions: qRes.rows,
      savedAnswers,
    });
  })
);

// Auto-save a student's selected answer during an in-progress attempt
router.put(
  '/:attemptId/answer',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const attemptId = Number(req.params.attemptId);
    const schema = z.object({
      question_id: z.coerce.number().int().positive(),
      selected_option: z.enum(['A', 'B', 'C', 'D']).nullable(),
    });
    const data = schema.parse(req.body);

    const attRes = await query(`SELECT * FROM assessment_attempts WHERE id = $1`, [attemptId]);
    if (attRes.rows.length === 0) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }
    const attempt = attRes.rows[0];
    if (Number(attempt.student_id) !== req.user!.userId) {
      res.status(403).json({ error: 'Access denied to this attempt.' });
      return;
    }
    if (attempt.status !== 'IN_PROGRESS') {
      res.status(409).json({ error: 'Assessment already submitted. Answers can no longer be changed.' });
      return;
    }

    const expired = await finalizeIfExpired(attempt);
    if (expired) {
      res.status(409).json({
        error: 'Assessment timer expired and attempt was auto-submitted.',
        status: 'AUTO_SUBMITTED',
      });
      return;
    }

    await query(
      `INSERT INTO attempt_answers (attempt_id, question_id, selected_option, answered_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (attempt_id, question_id)
       DO UPDATE SET selected_option = EXCLUDED.selected_option, answered_at = NOW()`,
      [attemptId, data.question_id, data.selected_option]
    );

    res.json({ saved: true, serverNow: new Date().toISOString() });
  })
);

// Submit attempt (Atomic transaction preventing duplicate submissions!)
router.post(
  '/:attemptId/submit',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const attemptId = Number(req.params.attemptId);
    const schema = z.object({
      answers: z
        .array(
          z.object({
            question_id: z.coerce.number().int().positive(),
            selected_option: z.enum(['A', 'B', 'C', 'D']).nullable(),
          })
        )
        .optional(),
      autoSubmitted: z.boolean().optional(),
    });
    const data = schema.parse(req.body || {});

    const result = await submitAndGradeAttempt(attemptId, {
      studentId: req.user!.userId,
      answers: data.answers,
      autoSubmitted: data.autoSubmitted,
    });

    res.json({ result });
  })
);

// Student's own attempt history
router.get(
  '/my',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const resRows = await query(
      `SELECT att.id, att.assessment_id, att.status, att.started_at, att.submitted_at,
              att.score_obtained, att.total_marks, att.percentage, att.passed,
              a.title AS assessment_title, a.topics_json, a.passing_marks_pct, a.results_released,
              c.id AS course_id, c.code AS course_code, c.title AS course_title
       FROM assessment_attempts att
       JOIN assessments a ON a.id = att.assessment_id
       JOIN courses c ON c.id = a.course_id
       WHERE att.student_id = $1
       ORDER BY att.submitted_at DESC NULLS LAST, att.started_at DESC`,
      [req.user!.userId]
    );

    res.json({
      attempts: resRows.rows.map((r) => ({
        ...r,
        score_obtained: Number(r.score_obtained),
        total_marks: Number(r.total_marks),
        percentage: Number(r.percentage),
      })),
    });
  })
);

// Get result details (STRICTLY hides correct answers & explanations until results_released = true!)
router.get(
  '/:attemptId/result',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const attemptId = Number(req.params.attemptId);
    const attRes = await query(
      `SELECT att.*,
              a.title AS assessment_title, a.description AS assessment_description,
              a.passing_marks_pct, a.results_released, a.course_id, a.duration_minutes,
              c.code AS course_code, c.title AS course_title,
              u.full_name AS student_name, u.email AS student_email, u.roll_number
       FROM assessment_attempts att
       JOIN assessments a ON a.id = att.assessment_id
       JOIN courses c ON c.id = a.course_id
       JOIN users u ON u.id = att.student_id
       WHERE att.id = $1`,
      [attemptId]
    );

    if (attRes.rows.length === 0) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }

    const attempt = attRes.rows[0];
    if (req.user!.role === 'STUDENT' && Number(attempt.student_id) !== req.user!.userId) {
      res.status(403).json({ error: 'Access denied to another student’s result.' });
      return;
    }
    if (req.user!.role === 'INSTRUCTOR') {
      const allowed = await canManageCourse(req.user!, Number(attempt.course_id));
      if (!allowed) {
        res.status(403).json({ error: 'Not authorized to view this course’s submission.' });
        return;
      }
    }

    if (attempt.status === 'IN_PROGRESS') {
      const expired = await finalizeIfExpired(attempt);
      if (!expired) {
        res.status(400).json({ error: 'This attempt is still in progress and has not been submitted yet.' });
        return;
      }
    }

    const showAnswers =
      req.user!.role === 'ADMIN' ||
      req.user!.role === 'INSTRUCTOR' ||
      Boolean(attempt.results_released);

    const breakdownRes = await query(
      `SELECT q.id AS question_id, q.topic, q.difficulty, q.question_text,
              q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_option, q.explanation, aq.marks AS max_marks,
              aa.selected_option, aa.is_correct, aa.marks_awarded
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       LEFT JOIN attempt_answers aa ON aa.attempt_id = $1 AND aa.question_id = q.id
       WHERE aq.assessment_id = $2
       ORDER BY aq.question_order ASC, aq.id ASC`,
      [attemptId, attempt.assessment_id]
    );

    // Compute topic-wise breakdown directly from real DB records
    const topicMap = new Map<string, { topic: string; earned: number; total: number; correct: number; count: number }>();
    for (const r of breakdownRes.rows) {
      const cur = topicMap.get(r.topic) || { topic: r.topic, earned: 0, total: 0, correct: 0, count: 0 };
      cur.total += Number(r.max_marks || 0);
      cur.earned += Number(r.marks_awarded || 0);
      cur.count += 1;
      if (r.is_correct) cur.correct += 1;
      topicMap.set(r.topic, cur);
    }

    const topicBreakdown = Array.from(topicMap.values()).map((t) => ({
      ...t,
      score_pct: t.total > 0 ? Math.round((t.earned / t.total) * 1000) / 10 : 0,
      needs_attention: t.total > 0 && (t.earned / t.total) * 100 < 50,
    }));

    // Business Rule: Hide correct answers, explanations, and correctness flags if results NOT released!
    const questions = breakdownRes.rows.map((q) => ({
      question_id: q.question_id,
      topic: q.topic,
      difficulty: q.difficulty,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      max_marks: Number(q.max_marks || 0),
      selected_option: q.selected_option,
      ...(showAnswers
        ? {
            correct_option: q.correct_option,
            explanation: q.explanation,
            is_correct: Boolean(q.is_correct),
            marks_awarded: Number(q.marks_awarded || 0),
          }
        : {}),
    }));

    res.json({
      attempt: {
        id: Number(attempt.id),
        assessment_id: Number(attempt.assessment_id),
        assessment_title: attempt.assessment_title,
        course_id: Number(attempt.course_id),
        course_code: attempt.course_code,
        course_title: attempt.course_title,
        student_name: attempt.student_name,
        student_email: attempt.student_email,
        roll_number: attempt.roll_number,
        status: attempt.status,
        started_at: attempt.started_at,
        submitted_at: attempt.submitted_at,
        passing_marks_pct: Number(attempt.passing_marks_pct),
        results_released: Boolean(attempt.results_released),
        score_obtained: Number(attempt.score_obtained),
        total_marks: Number(attempt.total_marks),
        percentage: Number(attempt.percentage),
        passed: Boolean(attempt.passed),
      },
      answersVisible: showAnswers,
      topicBreakdown: showAnswers ? topicBreakdown : [],
      questions,
    });
  })
);

export default router;
