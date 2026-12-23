import { query } from '../config/db';
import { getStudentRecommendations } from './recommendationService';

export async function getStudentDashboardData(studentId: number) {
  const summaryRes = await query(
    `SELECT
       (SELECT COUNT(*) FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_id = $1 AND c.is_active = TRUE) AS enrolled_courses,
       (SELECT COUNT(*) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS completed_assessments,
       (SELECT COALESCE(ROUND(AVG(percentage), 2), 0) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score,
       (SELECT COUNT(*) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND passed = TRUE) AS passed_count,
       (SELECT COUNT(*) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND passed = FALSE) AS failed_count,
       (SELECT COUNT(*)
        FROM assessments a
        JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = $1
        WHERE a.is_published = TRUE
          AND NOT EXISTS (
            SELECT 1 FROM assessment_attempts att
            WHERE att.assessment_id = a.id AND att.student_id = $1 AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
          )) AS pending_assessments`,
    [studentId]
  );

  const topicPerformanceRes = await query(
    `SELECT
       c.id AS course_id,
       c.code AS course_code,
       c.title AS course_title,
       q.topic,
       COUNT(aq.id) AS total_questions,
       SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct_questions,
       COALESCE(SUM(aa.marks_awarded), 0) AS earned_marks,
       COALESCE(SUM(aq.marks), 0) AS possible_marks,
       CASE WHEN COALESCE(SUM(aq.marks), 0) > 0
         THEN ROUND((COALESCE(SUM(aa.marks_awarded), 0) / SUM(aq.marks)) * 100, 1)
         ELSE 0
       END AS score_pct
     FROM assessment_attempts att
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     JOIN assessment_questions aq ON aq.assessment_id = a.id
     JOIN questions q ON q.id = aq.question_id
     LEFT JOIN attempt_answers aa ON aa.attempt_id = att.id AND aa.question_id = q.id
     WHERE att.student_id = $1
       AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
     GROUP BY c.id, c.code, c.title, q.topic
     ORDER BY score_pct ASC, q.topic ASC`,
    [studentId]
  );

  const trendRes = await query(
    `SELECT
       att.id AS attempt_id,
       a.title AS assessment_title,
       c.code AS course_code,
       att.percentage,
       att.score_obtained,
       att.total_marks,
       att.passed,
       att.submitted_at,
       a.results_released
     FROM assessment_attempts att
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     WHERE att.student_id = $1
       AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
     ORDER BY att.submitted_at ASC`,
    [studentId]
  );

  const upcomingRes = await query(
    `SELECT
       a.id, a.title, a.duration_minutes, a.passing_marks_pct, a.total_marks, a.due_date,
       c.id AS course_id, c.code AS course_code, c.title AS course_title,
       att.id AS attempt_id, att.status AS attempt_status, att.expires_at
     FROM assessments a
     JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = $1
     JOIN courses c ON c.id = a.course_id
     LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.student_id = $1
     WHERE a.is_published = TRUE
       AND (att.id IS NULL OR att.status = 'IN_PROGRESS')
     ORDER BY CASE WHEN att.status = 'IN_PROGRESS' THEN 0 ELSE 1 END, a.due_date ASC NULLS LAST, a.created_at DESC
     LIMIT 6`,
    [studentId]
  );

  const recommendations = await getStudentRecommendations(studentId, false);
  const summary = summaryRes.rows[0];
  const completed = Number(summary.completed_assessments || 0);
  const passed = Number(summary.passed_count || 0);

  return {
    summary: {
      enrolledCourses: Number(summary.enrolled_courses || 0),
      completedAssessments: completed,
      pendingAssessments: Number(summary.pending_assessments || 0),
      averageScore: Number(summary.avg_score || 0),
      passedCount: passed,
      failedCount: Number(summary.failed_count || 0),
      passRate: completed > 0 ? Math.round((passed / completed) * 1000) / 10 : 0,
      weakTopicsCount: recommendations.length,
    },
    topicPerformance: topicPerformanceRes.rows.map((r) => ({
      ...r,
      total_questions: Number(r.total_questions),
      correct_questions: Number(r.correct_questions),
      earned_marks: Number(r.earned_marks),
      possible_marks: Number(r.possible_marks),
      score_pct: Number(r.score_pct),
    })),
    scoreTrend: trendRes.rows.map((r) => ({
      ...r,
      percentage: Number(r.percentage),
      score_obtained: Number(r.score_obtained),
      total_marks: Number(r.total_marks),
    })),
    upcomingAssessments: upcomingRes.rows,
    recommendations,
  };
}

export async function getInstructorDashboardData(instructorId: number, isAdmin = false, courseId?: number) {
  const params: any[] = [];
  let courseFilter = 'WHERE c.is_active = TRUE';
  if (!isAdmin) {
    params.push(instructorId);
    courseFilter += ` AND c.instructor_id = $${params.length}`;
  }
  if (courseId) {
    params.push(courseId);
    courseFilter += ` AND c.id = $${params.length}`;
  }

  const coursesRes = await query(
    `SELECT c.id, c.code, c.title,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count,
       (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id) AS assessment_count,
       (SELECT COUNT(*) FROM questions q WHERE q.course_id = c.id AND q.status = 'PENDING_REVIEW') AS pending_questions,
       (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0)
        FROM assessment_attempts att
        JOIN assessments a ON a.id = att.assessment_id
        WHERE a.course_id = c.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score
     FROM courses c
     ${courseFilter}
     ORDER BY c.title ASC`,
    params
  );

  const courseIds = coursesRes.rows.map((c) => Number(c.id));
  if (courseIds.length === 0) {
    return {
      summary: {
        totalCourses: 0,
        totalStudents: 0,
        totalAssessments: 0,
        pendingReviewQuestions: 0,
        totalSubmissions: 0,
        averageScore: 0,
        passRate: 0,
      },
      courses: [],
      topicPerformance: [],
      passFailDistribution: [],
      recentSubmissions: [],
      atRiskStudents: [],
    };
  }

  const statsRes = await query(
    `SELECT
       (SELECT COUNT(DISTINCT e.student_id) FROM enrollments e WHERE e.course_id = ANY($1::int[])) AS total_students,
       (SELECT COUNT(*) FROM assessments a WHERE a.course_id = ANY($1::int[])) AS total_assessments,
       (SELECT COUNT(*) FROM questions q WHERE q.course_id = ANY($1::int[]) AND q.status = 'PENDING_REVIEW') AS pending_questions,
       (SELECT COUNT(*)
        FROM assessment_attempts att
        JOIN assessments a ON a.id = att.assessment_id
        WHERE a.course_id = ANY($1::int[]) AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS total_submissions,
       (SELECT COALESCE(ROUND(AVG(att.percentage), 2), 0)
        FROM assessment_attempts att
        JOIN assessments a ON a.id = att.assessment_id
        WHERE a.course_id = ANY($1::int[]) AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score,
       (SELECT COUNT(*)
        FROM assessment_attempts att
        JOIN assessments a ON a.id = att.assessment_id
        WHERE a.course_id = ANY($1::int[]) AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND att.passed = TRUE) AS passed_count,
       (SELECT COUNT(*)
        FROM assessment_attempts att
        JOIN assessments a ON a.id = att.assessment_id
        WHERE a.course_id = ANY($1::int[]) AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND att.passed = FALSE) AS failed_count`,
    [courseIds]
  );

  const topicRes = await query(
    `SELECT
       c.code AS course_code,
       q.topic,
       COUNT(aa.id) AS total_answers,
       SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct_answers,
       CASE WHEN COALESCE(SUM(aq.marks), 0) > 0
         THEN ROUND((COALESCE(SUM(aa.marks_awarded), 0) / SUM(aq.marks)) * 100, 1)
         ELSE 0
       END AS avg_pct
     FROM assessment_attempts att
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     JOIN assessment_questions aq ON aq.assessment_id = a.id
     JOIN questions q ON q.id = aq.question_id
     LEFT JOIN attempt_answers aa ON aa.attempt_id = att.id AND aa.question_id = q.id
     WHERE a.course_id = ANY($1::int[])
       AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
     GROUP BY c.code, q.topic
     ORDER BY avg_pct ASC`,
    [courseIds]
  );

  const recentRes = await query(
    `SELECT
       att.id AS attempt_id,
       u.full_name AS student_name,
       u.roll_number,
       c.code AS course_code,
       a.id AS assessment_id,
       a.title AS assessment_title,
       a.results_released,
       att.score_obtained,
       att.total_marks,
       att.percentage,
       att.passed,
       att.status,
       att.submitted_at
     FROM assessment_attempts att
     JOIN users u ON u.id = att.student_id
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     WHERE a.course_id = ANY($1::int[])
       AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
     ORDER BY att.submitted_at DESC
     LIMIT 10`,
    [courseIds]
  );

  const atRiskRes = await query(
    `SELECT
       u.id AS student_id,
       u.full_name AS student_name,
       u.email,
       u.roll_number,
       COUNT(r.id) AS weak_topics,
       ROUND(MIN(r.score_pct), 1) AS lowest_topic_score,
       STRING_AGG(r.topic, ', ' ORDER BY r.score_pct ASC) AS topics
     FROM recommendations r
     JOIN users u ON u.id = r.student_id
     WHERE r.course_id = ANY($1::int[])
       AND r.is_resolved = FALSE
     GROUP BY u.id, u.full_name, u.email, u.roll_number
     ORDER BY weak_topics DESC, lowest_topic_score ASC
     LIMIT 8`,
    [courseIds]
  );

  const s = statsRes.rows[0];
  const totalSubs = Number(s.total_submissions || 0);
  const passed = Number(s.passed_count || 0);
  const failed = Number(s.failed_count || 0);

  return {
    summary: {
      totalCourses: coursesRes.rows.length,
      totalStudents: Number(s.total_students || 0),
      totalAssessments: Number(s.total_assessments || 0),
      pendingReviewQuestions: Number(s.pending_questions || 0),
      totalSubmissions: totalSubs,
      averageScore: Number(s.avg_score || 0),
      passRate: totalSubs > 0 ? Math.round((passed / totalSubs) * 1000) / 10 : 0,
    },
    courses: coursesRes.rows.map((c) => ({
      ...c,
      student_count: Number(c.student_count),
      assessment_count: Number(c.assessment_count),
      pending_questions: Number(c.pending_questions),
      avg_score: Number(c.avg_score),
    })),
    topicPerformance: topicRes.rows.map((t) => ({
      ...t,
      total_answers: Number(t.total_answers),
      correct_answers: Number(t.correct_answers),
      avg_pct: Number(t.avg_pct),
    })),
    passFailDistribution: [
      { name: 'Passed', value: passed, color: '#10b981' },
      { name: 'Failed', value: failed, color: '#ef4444' },
    ],
    recentSubmissions: recentRes.rows.map((r) => ({
      ...r,
      score_obtained: Number(r.score_obtained),
      total_marks: Number(r.total_marks),
      percentage: Number(r.percentage),
    })),
    atRiskStudents: atRiskRes.rows.map((r) => ({
      ...r,
      weak_topics: Number(r.weak_topics),
      lowest_topic_score: Number(r.lowest_topic_score),
    })),
  };
}

export async function getAdminDashboardData() {
  const countsRes = await query(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE role = 'STUDENT') AS total_students,
      (SELECT COUNT(*) FROM users WHERE role = 'INSTRUCTOR') AS total_instructors,
      (SELECT COUNT(*) FROM users WHERE role = 'ADMIN') AS total_admins,
      (SELECT COUNT(*) FROM courses WHERE is_active = TRUE) AS total_courses,
      (SELECT COUNT(*) FROM learning_materials) AS total_materials,
      (SELECT COUNT(*) FROM questions) AS total_questions,
      (SELECT COUNT(*) FROM questions WHERE is_ai_generated = TRUE) AS ai_questions,
      (SELECT COUNT(*) FROM questions WHERE status = 'PENDING_REVIEW') AS pending_questions,
      (SELECT COUNT(*) FROM assessments) AS total_assessments,
      (SELECT COUNT(*) FROM assessments WHERE is_published = TRUE) AS published_assessments,
      (SELECT COUNT(*) FROM assessment_attempts WHERE status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS total_attempts,
      (SELECT COALESCE(ROUND(AVG(percentage), 2), 0) FROM assessment_attempts WHERE status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score,
      (SELECT COUNT(*) FROM assessment_attempts WHERE status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND passed = TRUE) AS passed_attempts,
      (SELECT COUNT(*) FROM recommendations WHERE is_resolved = FALSE) AS active_recommendations
  `);

  const coursePerfRes = await query(`
    SELECT
      c.id, c.code, c.title, c.category,
      u.full_name AS instructor_name,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrolled_students,
      (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id) AS assessments_count,
      (SELECT COUNT(*) FROM assessment_attempts att JOIN assessments a ON a.id = att.assessment_id WHERE a.course_id = c.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS attempts_count,
      (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att JOIN assessments a ON a.id = att.assessment_id WHERE a.course_id = c.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score
    FROM courses c
    LEFT JOIN users u ON u.id = c.instructor_id
    ORDER BY enrolled_students DESC, c.title ASC
  `);

  const c = countsRes.rows[0];
  const totalAttempts = Number(c.total_attempts || 0);
  const passedAttempts = Number(c.passed_attempts || 0);

  return {
    summary: {
      totalStudents: Number(c.total_students || 0),
      totalInstructors: Number(c.total_instructors || 0),
      totalAdmins: Number(c.total_admins || 0),
      totalCourses: Number(c.total_courses || 0),
      totalMaterials: Number(c.total_materials || 0),
      totalQuestions: Number(c.total_questions || 0),
      aiQuestions: Number(c.ai_questions || 0),
      pendingQuestions: Number(c.pending_questions || 0),
      totalAssessments: Number(c.total_assessments || 0),
      publishedAssessments: Number(c.published_assessments || 0),
      totalAttempts,
      averageScore: Number(c.avg_score || 0),
      passRate: totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 1000) / 10 : 0,
      activeRecommendations: Number(c.active_recommendations || 0),
    },
    coursePerformance: coursePerfRes.rows.map((r) => ({
      ...r,
      enrolled_students: Number(r.enrolled_students),
      assessments_count: Number(r.assessments_count),
      attempts_count: Number(r.attempts_count),
      avg_score: Number(r.avg_score),
    })),
  };
}
