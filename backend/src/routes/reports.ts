import { Router } from 'express';
import { query } from '../config/db';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { buildCsv } from '../utils/csv';

const router = Router();
router.use(authenticate, requireRole('ADMIN', 'INSTRUCTOR'));

// Student Performance Report (JSON or CSV)
router.get(
  '/student-performance',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const format = (req.query.format as string | undefined)?.toLowerCase();

    const params: any[] = [];
    const conditions: string[] = [`att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')`];
    if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }
    if (courseId) {
      params.push(courseId);
      conditions.push(`c.id = $${params.length}`);
    }

    const result = await query(
      `SELECT
         u.roll_number, u.full_name AS student_name, u.email AS student_email,
         c.code AS course_code, c.title AS course_title,
         a.title AS assessment_title,
         att.score_obtained, att.total_marks, att.percentage,
         CASE WHEN att.passed THEN 'PASS' ELSE 'FAIL' END AS result_status,
         att.status AS submission_type,
         att.submitted_at
       FROM assessment_attempts att
       JOIN users u ON u.id = att.student_id
       JOIN assessments a ON a.id = att.assessment_id
       JOIN courses c ON c.id = a.course_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY att.submitted_at DESC`,
      params
    );

    if (format === 'csv') {
      const csv = buildCsv(
        ['Roll Number', 'Student Name', 'Email', 'Course Code', 'Course Title', 'Assessment', 'Score', 'Total Marks', 'Percentage', 'Result', 'Submission Type', 'Submitted At'],
        result.rows,
        ['roll_number', 'student_name', 'student_email', 'course_code', 'course_title', 'assessment_title', 'score_obtained', 'total_marks', 'percentage', 'result_status', 'submission_type', 'submitted_at']
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="student-performance-report.csv"');
      res.send(csv);
      return;
    }

    res.json({ rows: result.rows });
  })
);

// Topic-wise Analytics Report (JSON or CSV)
router.get(
  '/topic-analytics',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const format = (req.query.format as string | undefined)?.toLowerCase();

    const params: any[] = [];
    const conditions: string[] = [`att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')`];
    if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }
    if (courseId) {
      params.push(courseId);
      conditions.push(`c.id = $${params.length}`);
    }

    const result = await query(
      `SELECT
         c.code AS course_code,
         c.title AS course_title,
         q.topic,
         COUNT(aa.id) AS attempts_count,
         SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct_count,
         COALESCE(SUM(aa.marks_awarded), 0) AS earned_marks,
         COALESCE(SUM(aq.marks), 0) AS total_marks,
         CASE WHEN COALESCE(SUM(aq.marks), 0) > 0
           THEN ROUND((COALESCE(SUM(aa.marks_awarded), 0) / SUM(aq.marks)) * 100, 1)
           ELSE 0
         END AS avg_percentage
       FROM assessment_attempts att
       JOIN assessments a ON a.id = att.assessment_id
       JOIN courses c ON c.id = a.course_id
       JOIN assessment_questions aq ON aq.assessment_id = a.id
       JOIN questions q ON q.id = aq.question_id
       LEFT JOIN attempt_answers aa ON aa.attempt_id = att.id AND aa.question_id = q.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY c.code, c.title, q.topic
       ORDER BY avg_percentage ASC, c.code ASC`,
      params
    );

    if (format === 'csv') {
      const csv = buildCsv(
        ['Course Code', 'Course Title', 'Topic', 'Responses', 'Correct', 'Earned Marks', 'Total Marks', 'Avg Percentage (%)'],
        result.rows,
        ['course_code', 'course_title', 'topic', 'attempts_count', 'correct_count', 'earned_marks', 'total_marks', 'avg_percentage']
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="topic-analytics-report.csv"');
      res.send(csv);
      return;
    }

    res.json({ rows: result.rows });
  })
);

export default router;
