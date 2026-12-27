import { Router } from 'express';
import { query } from '../config/db';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { buildCsv } from '../utils/csv';

const router = Router();
router.use(authenticate, requireRole('ADMIN', 'INSTRUCTOR'));

function parseDate(raw: unknown): string | undefined {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
}

function sendOrCsv(res: any, format: string | undefined, filename: string, headers: string[], keys: string[], rows: any[]) {
  if (format === 'csv') {
    const csv = buildCsv(headers, rows, keys);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
    return;
  }
  res.json({ rows });
}

// 1. Student Performance Report (Admin + Instructor)
router.get(
  '/student-performance',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const instructorId = req.query.instructor_id ? Number(req.query.instructor_id) : undefined;
    const studentId = req.query.student_id ? Number(req.query.student_id) : undefined;
    const fromDate = parseDate(req.query.from_date);
    const toDate = parseDate(req.query.to_date);
    const format = (req.query.format as string | undefined)?.toLowerCase();

    const params: any[] = [];
    const conditions: string[] = [`att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')`];
    if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    } else if (instructorId) {
      params.push(instructorId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }
    if (courseId) {
      params.push(courseId);
      conditions.push(`c.id = $${params.length}`);
    }
    if (studentId) {
      params.push(studentId);
      conditions.push(`u.id = $${params.length}`);
    }
    if (fromDate) {
      params.push(fromDate);
      conditions.push(`att.submitted_at >= $${params.length}::date`);
    }
    if (toDate) {
      params.push(toDate);
      conditions.push(`att.submitted_at < ($${params.length}::date + INTERVAL '1 day')`);
    }

    const result = await query(
      `SELECT u.roll_number, u.full_name AS student_name, u.email AS student_email,
              c.code AS course_code, c.title AS course_title,
              ins.full_name AS instructor_name,
              a.title AS assessment_title,
              att.score_obtained, att.total_marks, att.percentage,
              CASE WHEN att.passed THEN 'PASS' ELSE 'FAIL' END AS result_status,
              att.status AS submission_type,
              att.submitted_at
       FROM assessment_attempts att
       JOIN users u ON u.id = att.student_id
       JOIN assessments a ON a.id = att.assessment_id
       JOIN courses c ON c.id = a.course_id
       LEFT JOIN users ins ON ins.id = c.instructor_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY att.submitted_at DESC`,
      params
    );

    sendOrCsv(
      res,
      format,
      'student-performance-report.csv',
      ['Roll Number', 'Student Name', 'Email', 'Course Code', 'Course Title', 'Instructor', 'Assessment', 'Score', 'Total Marks', 'Percentage', 'Result', 'Submitted At'],
      ['roll_number', 'student_name', 'student_email', 'course_code', 'course_title', 'instructor_name', 'assessment_title', 'score_obtained', 'total_marks', 'percentage', 'result_status', 'submitted_at'],
      result.rows
    );
  })
);

// 2. Topic-wise Analytics Report (Admin + Instructor)
router.get(
  '/topic-analytics',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const fromDate = parseDate(req.query.from_date);
    const toDate = parseDate(req.query.to_date);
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
    if (fromDate) {
      params.push(fromDate);
      conditions.push(`att.submitted_at >= $${params.length}::date`);
    }
    if (toDate) {
      params.push(toDate);
      conditions.push(`att.submitted_at < ($${params.length}::date + INTERVAL '1 day')`);
    }

    const result = await query(
      `SELECT c.code AS course_code, c.title AS course_title, q.topic,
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

    sendOrCsv(
      res,
      format,
      'topic-analytics-report.csv',
      ['Course Code', 'Course Title', 'Topic', 'Responses', 'Correct', 'Earned Marks', 'Total Marks', 'Avg Percentage (%)'],
      ['course_code', 'course_title', 'topic', 'attempts_count', 'correct_count', 'earned_marks', 'total_marks', 'avg_percentage'],
      result.rows
    );
  })
);

// 3. Student Registration Report (Admin)
router.get(
  '/student-registration',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const fromDate = parseDate(req.query.from_date);
    const toDate = parseDate(req.query.to_date);
    const format = (req.query.format as string | undefined)?.toLowerCase();
    const params: any[] = [];
    const conditions: string[] = [`u.role = 'STUDENT'`];
    if (fromDate) {
      params.push(fromDate);
      conditions.push(`u.created_at >= $${params.length}::date`);
    }
    if (toDate) {
      params.push(toDate);
      conditions.push(`u.created_at < ($${params.length}::date + INTERVAL '1 day')`);
    }
    const result = await query(
      `SELECT u.roll_number, u.full_name, u.email, u.phone, u.department,
              CASE WHEN u.is_active THEN 'ACTIVE' ELSE 'INACTIVE' END AS status,
              (SELECT COUNT(*) FROM enrollments e WHERE e.student_id = u.id) AS enrolled_courses,
              u.created_at AS registered_at
       FROM users u WHERE ${conditions.join(' AND ')}
       ORDER BY u.created_at DESC`,
      params
    );
    sendOrCsv(
      res,
      format,
      'student-registration-report.csv',
      ['Student ID', 'Full Name', 'Email', 'Phone', 'Department', 'Status', 'Enrolled Courses', 'Registered At'],
      ['roll_number', 'full_name', 'email', 'phone', 'department', 'status', 'enrolled_courses', 'registered_at'],
      result.rows
    );
  })
);

// 4. Instructor Details Report (Admin)
router.get(
  '/instructor-details',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const format = (req.query.format as string | undefined)?.toLowerCase();
    const result = await query(`
      SELECT u.roll_number AS instructor_id, u.full_name, u.email, u.phone, u.qualification, u.department,
             CASE WHEN u.is_active THEN 'ACTIVE' ELSE 'INACTIVE' END AS status,
             COALESCE((SELECT STRING_AGG(c.code || ' - ' || c.title, '; ') FROM courses c WHERE c.instructor_id = u.id), 'None') AS assigned_courses,
             u.created_at AS joined_at
      FROM users u WHERE u.role = 'INSTRUCTOR'
      ORDER BY u.created_at DESC
    `);
    sendOrCsv(
      res,
      format,
      'instructor-details-report.csv',
      ['Instructor ID', 'Full Name', 'Email', 'Phone', 'Qualification', 'Department', 'Status', 'Assigned Courses', 'Joined At'],
      ['instructor_id', 'full_name', 'email', 'phone', 'qualification', 'department', 'status', 'assigned_courses', 'joined_at'],
      result.rows
    );
  })
);

// 5. Course Enrollment Report (Admin)
router.get(
  '/course-enrollment',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const format = (req.query.format as string | undefined)?.toLowerCase();
    const params: any[] = [];
    const conditions: string[] = [];
    if (courseId) {
      params.push(courseId);
      conditions.push(`c.id = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT c.code AS course_code, c.title AS course_title, ins.full_name AS instructor_name,
              u.roll_number AS student_id, u.full_name AS student_name, u.email AS student_email,
              e.enrolled_at
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = e.student_id
       LEFT JOIN users ins ON ins.id = c.instructor_id
       ${where}
       ORDER BY c.code ASC, u.full_name ASC`,
      params
    );
    sendOrCsv(
      res,
      format,
      'course-enrollment-report.csv',
      ['Course Code', 'Course Title', 'Instructor', 'Student ID', 'Student Name', 'Email', 'Enrolled At'],
      ['course_code', 'course_title', 'instructor_name', 'student_id', 'student_name', 'student_email', 'enrolled_at'],
      result.rows
    );
  })
);

// 6. Assessment Performance Report (Admin)
router.get(
  '/assessment-performance',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const instructorId = req.query.instructor_id ? Number(req.query.instructor_id) : undefined;
    const format = (req.query.format as string | undefined)?.toLowerCase();
    const params: any[] = [];
    const conditions: string[] = [];
    if (courseId) {
      params.push(courseId);
      conditions.push(`c.id = $${params.length}`);
    }
    if (instructorId) {
      params.push(instructorId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT a.title AS assessment_title, c.code AS course_code, u.full_name AS instructor_name,
              a.total_marks, a.duration_minutes,
              CASE WHEN a.is_published THEN 'PUBLISHED' ELSE 'DRAFT' END AS status,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrolled_students,
              (SELECT COUNT(*) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED','AUTO_SUBMITTED')) AS attempted_count,
              (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att WHERE att.assessment_id = a.id AND att.status IN ('SUBMITTED','AUTO_SUBMITTED')) AS avg_score
       FROM assessments a
       JOIN courses c ON c.id = a.course_id
       LEFT JOIN users u ON u.id = a.created_by
       ${where}
       ORDER BY a.created_at DESC`,
      params
    );
    sendOrCsv(
      res,
      format,
      'assessment-performance-report.csv',
      ['Assessment', 'Course', 'Instructor', 'Total Marks', 'Duration (min)', 'Status', 'Enrolled', 'Attempted', 'Avg Score (%)'],
      ['assessment_title', 'course_code', 'instructor_name', 'total_marks', 'duration_minutes', 'status', 'enrolled_students', 'attempted_count', 'avg_score'],
      result.rows
    );
  })
);

// 7. Student Academic Progress Report (Admin)
router.get(
  '/student-progress',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const studentId = req.query.student_id ? Number(req.query.student_id) : undefined;
    const format = (req.query.format as string | undefined)?.toLowerCase();
    const params: any[] = [];
    const conditions: string[] = [`u.role = 'STUDENT'`];
    if (studentId) {
      params.push(studentId);
      conditions.push(`u.id = $${params.length}`);
    }
    const result = await query(
      `SELECT u.roll_number AS student_id, u.full_name AS student_name, u.email,
              COUNT(DISTINCT e.course_id) AS enrolled_courses,
              COUNT(DISTINCT tc.topic_id) AS completed_topics,
              (SELECT COUNT(*) FROM topics t JOIN enrollments e2 ON e2.course_id = t.course_id AND e2.student_id = u.id WHERE t.is_published = TRUE) AS total_topics,
              COUNT(DISTINCT att.id) AS assessments_completed,
              COALESCE(ROUND(AVG(att.percentage), 1), 0) AS avg_score
       FROM users u
       LEFT JOIN enrollments e ON e.student_id = u.id
       LEFT JOIN topic_completions tc ON tc.student_id = u.id
       LEFT JOIN assessment_attempts att ON att.student_id = u.id AND att.status IN ('SUBMITTED','AUTO_SUBMITTED')
       WHERE ${conditions.join(' AND ')}
       GROUP BY u.id, u.roll_number, u.full_name, u.email
       ORDER BY avg_score DESC`,
      params
    );
    sendOrCsv(
      res,
      format,
      'student-progress-report.csv',
      ['Student ID', 'Student Name', 'Email', 'Enrolled Courses', 'Completed Topics', 'Total Topics', 'Assessments Done', 'Avg Score (%)'],
      ['student_id', 'student_name', 'email', 'enrolled_courses', 'completed_topics', 'total_topics', 'assessments_completed', 'avg_score'],
      result.rows
    );
  })
);

export default router;
