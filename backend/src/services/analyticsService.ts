import { query } from '../config/db';
import { getStudentRecommendations } from './recommendationService';

export async function getStudentDashboardData(studentId: number) {
  const summaryRes = await query(
    `SELECT
       (SELECT COUNT(*) FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_id = $1 AND e.status = 'APPROVED' AND c.is_active = TRUE) AS enrolled_courses,
       (SELECT COUNT(*) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS completed_assessments,
       (SELECT COALESCE(ROUND(AVG(percentage), 2), 0) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score,
       (SELECT COUNT(*) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND passed = TRUE) AS passed_count,
       (SELECT COUNT(*) FROM assessment_attempts WHERE student_id = $1 AND status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND passed = FALSE) AS failed_count,
       (SELECT COUNT(*)
        FROM assessments a
        JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = $1 AND e.status = 'APPROVED'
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
       a.id, a.title, a.duration_minutes, a.passing_marks_pct, a.total_marks, a.start_date, a.end_date, a.due_date,
       c.id AS course_id, c.code AS course_code, c.title AS course_title,
       att.id AS attempt_id, att.status AS attempt_status, att.expires_at
     FROM assessments a
     JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = $1 AND e.status = 'APPROVED'
     JOIN courses c ON c.id = a.course_id
     LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.student_id = $1
     WHERE a.is_published = TRUE
       AND (att.id IS NULL OR att.status = 'IN_PROGRESS')
     ORDER BY CASE WHEN att.status = 'IN_PROGRESS' THEN 0 ELSE 1 END, a.due_date ASC NULLS LAST, a.created_at DESC
     LIMIT 5`,
    [studentId]
  );

  const recentMaterialsRes = await query(
    `SELECT m.id, m.course_id, m.title, m.topic, m.concept, m.material_type, m.external_url, m.created_at,
            c.code AS course_code, c.title AS course_title
     FROM learning_materials m
     JOIN enrollments e ON e.course_id = m.course_id AND e.student_id = $1 AND e.status = 'APPROVED'
     JOIN courses c ON c.id = m.course_id
     WHERE m.is_published = TRUE
     ORDER BY m.created_at DESC
     LIMIT 5`,
    [studentId]
  );

  const topicProgRes = await query(
    `SELECT
       (SELECT COUNT(*) FROM topics t JOIN enrollments e ON e.course_id = t.course_id AND e.student_id = $1 AND e.status = 'APPROVED' WHERE t.is_published = TRUE) AS total_topics,
       (SELECT COUNT(*) FROM topic_completions tc JOIN topics t ON t.id = tc.topic_id JOIN enrollments e ON e.course_id = t.course_id AND e.student_id = $1 AND e.status = 'APPROVED' WHERE tc.student_id = $1 AND tc.status = 'COMPLETED' AND t.is_published = TRUE) AS completed_topics,
       (SELECT COUNT(*) FROM topic_completions tc JOIN topics t ON t.id = tc.topic_id JOIN enrollments e ON e.course_id = t.course_id AND e.student_id = $1 AND e.status = 'APPROVED' WHERE tc.student_id = $1 AND tc.status = 'IN_PROGRESS' AND t.is_published = TRUE) AS in_progress_topics`,
    [studentId]
  );

  const totalTopics = Number(topicProgRes.rows[0]?.total_topics || 0);
  const completedTopics = Number(topicProgRes.rows[0]?.completed_topics || 0);
  const inProgressTopics = Number(topicProgRes.rows[0]?.in_progress_topics || 0);
  const notStartedTopics = Math.max(0, totalTopics - completedTopics - inProgressTopics);
  const recommendations = await getStudentRecommendations(studentId, false);
  const summary = summaryRes.rows[0];
  const completed = Number(summary.completed_assessments || 0);
  const passed = Number(summary.passed_count || 0);
  const pending = Number(summary.pending_assessments || 0);
  const totalAssessments = completed + pending;
  const topicPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
  const assessPct = totalAssessments > 0 ? Math.round((completed / totalAssessments) * 100) : 0;
  const overallProgressPct = totalTopics > 0 ? Math.round(topicPct * 0.5 + assessPct * 0.5) : assessPct;

  const recentResults = [...trendRes.rows]
    .reverse()
    .slice(0, 5)
    .map((r) => ({
      ...r,
      percentage: Number(r.percentage),
      score_obtained: Number(r.score_obtained),
      total_marks: Number(r.total_marks),
    }));

  return {
    summary: {
      enrolledCourses: Number(summary.enrolled_courses || 0),
      completedAssessments: completed,
      pendingAssessments: pending,
      averageScore: Number(summary.avg_score || 0),
      passedCount: passed,
      failedCount: Number(summary.failed_count || 0),
      passRate: completed > 0 ? Math.round((passed / completed) * 1000) / 10 : 0,
      weakTopicsCount: recommendations.length,
      totalTopics,
      completedTopics,
      inProgressTopics,
      notStartedTopics,
      topicCompletionPct: topicPct,
      overallProgressPct,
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
    recentResults,
    recentMaterials: recentMaterialsRes.rows,
    upcomingAssessments: upcomingRes.rows,
    recommendations,
  };
}

export async function getStudentAcademicProgress(studentId: number) {
  const dash = await getStudentDashboardData(studentId);
  const courseProgressRes = await query(
    `SELECT
       c.id, c.code, c.title,
       u.full_name AS instructor_name,
       (SELECT COUNT(*) FROM topics t WHERE t.course_id = c.id AND t.is_published = TRUE) AS total_topics,
       (SELECT COUNT(*) FROM topic_completions tc JOIN topics t ON t.id = tc.topic_id WHERE t.course_id = c.id AND t.is_published = TRUE AND tc.student_id = $1 AND tc.status = 'COMPLETED') AS completed_topics,
       (SELECT COUNT(*) FROM topic_completions tc JOIN topics t ON t.id = tc.topic_id WHERE t.course_id = c.id AND t.is_published = TRUE AND tc.student_id = $1 AND tc.status = 'IN_PROGRESS') AS in_progress_topics,
       (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id AND a.is_published = TRUE) AS total_assessments,
       (SELECT COUNT(*) FROM assessment_attempts att JOIN assessments a ON a.id = att.assessment_id WHERE a.course_id = c.id AND att.student_id = $1 AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS completed_assessments,
       (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att JOIN assessments a ON a.id = att.assessment_id WHERE a.course_id = c.id AND att.student_id = $1 AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     LEFT JOIN users u ON u.id = c.instructor_id
     WHERE e.student_id = $1 AND e.status = 'APPROVED' AND c.is_active = TRUE
     ORDER BY CASE c.code WHEN 'JAVA101' THEN 0 WHEN 'WEB101' THEN 1 ELSE 2 END, c.title ASC`,
    [studentId]
  );

  // Per-topic status list across enrolled courses
  const topicStatusRes = await query(
    `SELECT t.id, t.course_id, c.code AS course_code, t.module_group, t.title,
            COALESCE(tc.status, 'NOT_STARTED') AS status
     FROM topics t
     JOIN enrollments e ON e.course_id = t.course_id AND e.student_id = $1 AND e.status = 'APPROVED'
     JOIN courses c ON c.id = t.course_id
     LEFT JOIN topic_completions tc ON tc.topic_id = t.id AND tc.student_id = $1
     WHERE t.is_published = TRUE
     ORDER BY c.code ASC, t.topic_order ASC, t.id ASC`,
    [studentId]
  );

  const courses = courseProgressRes.rows.map((c) => {
    const totalTopics = Number(c.total_topics || 0);
    const completedTopics = Number(c.completed_topics || 0);
    const inProgressTopics = Number(c.in_progress_topics || 0);
    const notStartedTopics = Math.max(0, totalTopics - completedTopics - inProgressTopics);
    return {
      ...c,
      total_topics: totalTopics,
      completed_topics: completedTopics,
      in_progress_topics: inProgressTopics,
      not_started_topics: notStartedTopics,
      topic_completion_pct: totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0,
      total_assessments: Number(c.total_assessments || 0),
      completed_assessments: Number(c.completed_assessments || 0),
      avg_score: Number(c.avg_score || 0),
    };
  });

  const strongTopics = dash.topicPerformance.filter((t) => t.score_pct > 50);
  const weakTopics = dash.topicPerformance.filter((t) => t.score_pct <= 50);

  return {
    summary: dash.summary,
    courses,
    topicsByCourse: topicStatusRes.rows,
    topicPerformance: dash.topicPerformance,
    strongTopics,
    weakTopics,
    scoreTrend: dash.scoreTrend,
  };
}

function classifyProficiency(avgPct: number): 'Advanced' | 'Proficient' | 'Intermediate' | 'Basic' {
  if (avgPct >= 80) return 'Advanced';
  if (avgPct >= 65) return 'Proficient';
  if (avgPct >= 50) return 'Intermediate';
  return 'Basic';
}

function classifyProgressStatus(avgPct: number, completed: number, expected: number): 'Completed' | 'Ahead' | 'On Track' | 'Lagging' {
  if (avgPct < 50) return 'Lagging';
  if (expected > 0 && completed >= expected && avgPct >= 75) return 'Completed';
  if (avgPct >= 75) return 'Ahead';
  return 'On Track';
}

export async function getInstructorDashboardData(instructorId: number, isAdmin = false, courseId?: number) {
  // Always load all assigned courses for the dropdown filter
  const allCourseParams: any[] = [];
  let allCourseFilter = 'WHERE c.is_active = TRUE';
  if (!isAdmin) {
    allCourseParams.push(instructorId);
    allCourseFilter += ` AND c.instructor_id = $${allCourseParams.length}`;
  }

  const allCoursesRes = await query(
    `SELECT c.id, c.code, c.title,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'APPROVED') AS student_count,
       (SELECT COUNT(*) FROM topics t WHERE t.course_id = c.id) AS topic_count,
       (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id) AS assessment_count,
       (SELECT COUNT(*) FROM questions q WHERE q.course_id = c.id AND q.status = 'PENDING_REVIEW') AS pending_questions,
       (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0)
        FROM assessment_attempts att
        JOIN assessments a ON a.id = att.assessment_id
        WHERE a.course_id = c.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score
     FROM courses c
     ${allCourseFilter}
     ORDER BY CASE c.code WHEN 'JAVA101' THEN 0 WHEN 'WEB101' THEN 1 ELSE 2 END, c.title ASC`,
    allCourseParams
  );

  const selectedCourses = courseId
    ? allCoursesRes.rows.filter((c) => Number(c.id) === Number(courseId))
    : allCoursesRes.rows;

  const courseIds = selectedCourses.map((c) => Number(c.id));
  if (courseIds.length === 0) {
    return {
      summary: {
        totalCourses: 0,
        totalStudents: 0,
        strugglingCount: 0,
        excellingCount: 0,
        classProgressPct: 0,
        averageProficiencyLabel: 'Basic',
        averageProficiencyPct: 0,
        totalAssessments: 0,
        pendingReviewQuestions: 0,
        totalSubmissions: 0,
        averageScore: 0,
        passRate: 0,
      },
      allCourses: [],
      courses: [],
      skillProficiency: [],
      progressBreakdown: [],
      topStudents: [],
      bottomStruggling: [],
      topExcelling: [],
      topicPerformance: [],
      passFailDistribution: [],
      recentSubmissions: [],
      atRiskStudents: [],
    };
  }

  const statsRes = await query(
    `SELECT
       (SELECT COUNT(DISTINCT e.student_id) FROM enrollments e WHERE e.course_id = ANY($1::int[]) AND e.status = 'APPROVED') AS total_students,
       (SELECT COUNT(*) FROM assessments a WHERE a.course_id = ANY($1::int[]) AND a.is_published = TRUE) AS published_assessments,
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

  // Per-student rollup across selected courses for Skill Proficiency Donut, Struggling/Excelling, Top Students
  const studentsPerfRes = await query(
    `SELECT
       u.id AS student_id,
       u.full_name AS student_name,
       u.email,
       u.roll_number,
       COUNT(att.id) AS completed_count,
       COALESCE(ROUND(AVG(att.percentage), 1), 0) AS avg_score,
       STRING_AGG(DISTINCT c.code, ', ' ORDER BY c.code) AS course_codes,
       (SELECT STRING_AGG(DISTINCT r.topic, ', ')
        FROM recommendations r
        WHERE r.student_id = u.id AND r.course_id = ANY($1::int[]) AND r.is_resolved = FALSE) AS weak_topics,
       (SELECT COUNT(DISTINCT a2.id)
        FROM assessments a2
        JOIN enrollments e2 ON e2.course_id = a2.course_id AND e2.student_id = u.id AND e2.status = 'APPROVED'
        WHERE a2.course_id = ANY($1::int[]) AND a2.is_published = TRUE) AS expected_count
     FROM enrollments e
     JOIN users u ON u.id = e.student_id
     JOIN courses c ON c.id = e.course_id
     LEFT JOIN assessments a ON a.course_id = e.course_id AND a.is_published = TRUE
     LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.student_id = u.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
     WHERE e.course_id = ANY($1::int[]) AND e.status = 'APPROVED'
     GROUP BY u.id, u.full_name, u.email, u.roll_number
     ORDER BY avg_score DESC, u.full_name ASC`,
    [courseIds]
  );

  const studentRows = studentsPerfRes.rows.map((r) => {
    const avg = Number(r.avg_score || 0);
    const completed = Number(r.completed_count || 0);
    const expected = Number(r.expected_count || 0);
    return {
      student_id: Number(r.student_id),
      student_name: r.student_name,
      email: r.email,
      roll_number: r.roll_number,
      avg_score: avg,
      completed_count: completed,
      expected_count: expected,
      course_codes: r.course_codes || '',
      weak_topics: r.weak_topics || '',
      skill_level: classifyProficiency(avg),
      progress_status: classifyProgressStatus(avg, completed, expected),
    };
  });

  const totalStudents = studentRows.length;
  const strugglingCount = studentRows.filter((s) => s.avg_score < 50).length;
  const excellingCount = studentRows.filter((s) => s.avg_score >= 50).length;

  const skillCounts = { Advanced: 0, Intermediate: 0, Basic: 0, Proficient: 0 };
  const statusCounts = { Lagging: 0, 'On Track': 0, Completed: 0, Ahead: 0 };
  let totalExpected = 0;
  let totalCompleted = 0;
  for (const s of studentRows) {
    skillCounts[s.skill_level]++;
    statusCounts[s.progress_status]++;
    totalExpected += s.expected_count;
    totalCompleted += s.completed_count;
  }

  const pctOf = (n: number) => (totalStudents > 0 ? Math.round((n / totalStudents) * 100) : 0);

  const skillProficiency = [
    { name: 'Advanced', count: skillCounts.Advanced, pct: pctOf(skillCounts.Advanced), color: '#10b981' },
    { name: 'Intermediate', count: skillCounts.Intermediate, pct: pctOf(skillCounts.Intermediate), color: '#f43f5e' },
    { name: 'Basic', count: skillCounts.Basic, pct: pctOf(skillCounts.Basic), color: '#f97316' },
    { name: 'Proficient', count: skillCounts.Proficient, pct: pctOf(skillCounts.Proficient), color: '#38bdf8' },
  ];

  const progressBreakdown = [
    { name: 'Lagging', count: statusCounts.Lagging, pct: pctOf(statusCounts.Lagging), color: '#f97316' },
    { name: 'On Track', count: statusCounts['On Track'], pct: pctOf(statusCounts['On Track']), color: '#f43f5e' },
    { name: 'Completed', count: statusCounts.Completed, pct: pctOf(statusCounts.Completed), color: '#10b981' },
    { name: 'Ahead', count: statusCounts.Ahead, pct: pctOf(statusCounts.Ahead), color: '#38bdf8' },
  ];

  const classProgressPct = totalExpected > 0 ? Math.min(100, Math.round((totalCompleted / totalExpected) * 100)) : 0;

  const bottomStruggling = [...studentRows]
    .sort((a, b) => a.avg_score - b.avg_score)
    .slice(0, 3);
  const topExcelling = [...studentRows]
    .sort((a, b) => b.avg_score - a.avg_score)
    .slice(0, 3);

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

  const s = statsRes.rows[0];
  const totalSubs = Number(s.total_submissions || 0);
  const passed = Number(s.passed_count || 0);
  const failed = Number(s.failed_count || 0);
  const avgScore = Number(s.avg_score || 0);

  return {
    summary: {
      totalCourses: selectedCourses.length,
      totalStudents: Number(s.total_students || 0),
      strugglingCount,
      excellingCount,
      classProgressPct,
      averageProficiencyLabel: classifyProficiency(avgScore),
      averageProficiencyPct: Math.round(avgScore),
      totalAssessments: Number(s.total_assessments || 0),
      pendingReviewQuestions: Number(s.pending_questions || 0),
      totalSubmissions: totalSubs,
      averageScore: avgScore,
      passRate: totalSubs > 0 ? Math.round((passed / totalSubs) * 1000) / 10 : 0,
    },
    allCourses: allCoursesRes.rows.map((c) => ({
      id: Number(c.id),
      code: c.code,
      title: c.title,
      student_count: Number(c.student_count),
      topic_count: Number(c.topic_count),
      assessment_count: Number(c.assessment_count),
      pending_questions: Number(c.pending_questions),
      avg_score: Number(c.avg_score),
    })),
    courses: selectedCourses.map((c) => ({
      ...c,
      id: Number(c.id),
      student_count: Number(c.student_count),
      topic_count: Number(c.topic_count),
      assessment_count: Number(c.assessment_count),
      pending_questions: Number(c.pending_questions),
      avg_score: Number(c.avg_score),
    })),
    skillProficiency,
    progressBreakdown,
    topStudents: studentRows.slice(0, 4),
    bottomStruggling,
    topExcelling,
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
    atRiskStudents: studentRows
      .filter((st) => st.avg_score < 50)
      .map((st) => ({
        student_id: st.student_id,
        student_name: st.student_name,
        roll_number: st.roll_number,
        lowest_topic_score: st.avg_score,
        topics: st.weak_topics || st.course_codes,
      })),
  };
}

export async function getInstructorStudentPerformance(
  instructorId: number,
  isAdmin: boolean,
  filters: { courseId?: number; studentId?: number; assessmentId?: number }
) {
  const params: any[] = [];
  const conditions: string[] = [`att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')`];
  if (!isAdmin) {
    params.push(instructorId);
    conditions.push(`c.instructor_id = $${params.length}`);
  }
  if (filters.courseId) {
    params.push(filters.courseId);
    conditions.push(`c.id = $${params.length}`);
  }
  if (filters.studentId) {
    params.push(filters.studentId);
    conditions.push(`u.id = $${params.length}`);
  }
  if (filters.assessmentId) {
    params.push(filters.assessmentId);
    conditions.push(`a.id = $${params.length}`);
  }

  const rowsRes = await query(
    `SELECT
       att.id AS attempt_id,
       u.id AS student_id, u.full_name AS student_name, u.email AS student_email, u.roll_number,
       c.id AS course_id, c.code AS course_code, c.title AS course_title,
       a.id AS assessment_id, a.title AS assessment_title,
       att.score_obtained, att.total_marks, att.percentage, att.passed, att.submitted_at, att.status
     FROM assessment_attempts att
     JOIN users u ON u.id = att.student_id
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY att.submitted_at DESC`,
    params
  );

  // Topic-wise struggle breakdown with same filters
  const topicRes = await query(
    `SELECT
       c.code AS course_code,
       u.full_name AS student_name,
       u.id AS student_id,
       q.topic,
       COUNT(aa.id) AS total_questions,
       SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct_questions,
       CASE WHEN COALESCE(SUM(aq.marks), 0) > 0
         THEN ROUND((COALESCE(SUM(aa.marks_awarded), 0) / SUM(aq.marks)) * 100, 1)
         ELSE 0
       END AS score_pct
     FROM assessment_attempts att
     JOIN users u ON u.id = att.student_id
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     JOIN assessment_questions aq ON aq.assessment_id = a.id
     JOIN questions q ON q.id = aq.question_id
     LEFT JOIN attempt_answers aa ON aa.attempt_id = att.id AND aa.question_id = q.id
     WHERE ${conditions.join(' AND ')}
     GROUP BY c.code, u.full_name, u.id, q.topic
     ORDER BY score_pct ASC, q.topic ASC`,
    params
  );

  return {
    rows: rowsRes.rows.map((r) => ({
      ...r,
      score_obtained: Number(r.score_obtained),
      total_marks: Number(r.total_marks),
      percentage: Number(r.percentage),
    })),
    topicStruggles: topicRes.rows.map((t) => ({
      ...t,
      total_questions: Number(t.total_questions),
      correct_questions: Number(t.correct_questions),
      score_pct: Number(t.score_pct),
    })),
  };
}

export async function getInstructorReportsAnalytics(
  instructorId: number,
  isAdmin: boolean,
  filters: { courseId?: number; fromDate?: string; toDate?: string }
) {
  const params: any[] = [];
  const conditions: string[] = [`att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')`];
  const courseConditions: string[] = [`c.is_active = TRUE`];
  const courseParams: any[] = [];

  if (!isAdmin) {
    params.push(instructorId);
    conditions.push(`c.instructor_id = $${params.length}`);
    courseParams.push(instructorId);
    courseConditions.push(`c.instructor_id = $${courseParams.length}`);
  }
  if (filters.courseId) {
    params.push(filters.courseId);
    conditions.push(`c.id = $${params.length}`);
    courseParams.push(filters.courseId);
    courseConditions.push(`c.id = $${courseParams.length}`);
  }
  if (filters.fromDate) {
    params.push(filters.fromDate);
    conditions.push(`att.submitted_at >= $${params.length}::date`);
  }
  if (filters.toDate) {
    params.push(filters.toDate);
    conditions.push(`att.submitted_at < ($${params.length}::date + INTERVAL '1 day')`);
  }

  const summaryRes = await query(
    `SELECT
       COUNT(*) AS total_attempts,
       COALESCE(ROUND(AVG(att.score_obtained), 2), 0) AS avg_marks,
       COALESCE(ROUND(AVG(att.percentage), 2), 0) AS avg_pct,
       COALESCE(MAX(att.percentage), 0) AS highest_score,
       COALESCE(MIN(att.percentage), 0) AS lowest_score,
       SUM(CASE WHEN att.passed = TRUE THEN 1 ELSE 0 END) AS passed_count,
       SUM(CASE WHEN att.passed = FALSE THEN 1 ELSE 0 END) AS failed_count
     FROM assessment_attempts att
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     WHERE ${conditions.join(' AND ')}`,
    params
  );

  // Expected vs completed for Assessment Completion Rate
  const expectedRes = await query(
    `SELECT COUNT(*) AS expected_attempts
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN assessments a ON a.course_id = c.id AND a.is_published = TRUE
     WHERE e.status = 'APPROVED' AND ${courseConditions.join(' AND ')}`,
    courseParams
  );

  const courseWiseRes = await query(
    `SELECT
       c.code AS course_code,
       c.title AS course_title,
       COUNT(att.id) AS attempts,
       COALESCE(ROUND(AVG(att.percentage), 1), 0) AS avg_pct,
       COALESCE(MAX(att.percentage), 0) AS highest_pct,
       COALESCE(MIN(att.percentage), 0) AS lowest_pct
     FROM courses c
     LEFT JOIN assessments a ON a.course_id = c.id
     LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
       ${filters.fromDate ? `AND att.submitted_at >= '${filters.fromDate}'::date` : ''}
       ${filters.toDate ? `AND att.submitted_at < ('${filters.toDate}'::date + INTERVAL '1 day')` : ''}
     WHERE ${courseConditions.join(' AND ')}
     GROUP BY c.id, c.code, c.title
     ORDER BY avg_pct DESC`,
    courseParams
  );

  const topicWiseRes = await query(
    `SELECT
       c.code AS course_code,
       q.topic,
       COUNT(aa.id) AS responses,
       SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct,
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
     WHERE ${conditions.join(' AND ')}
     GROUP BY c.code, q.topic
     ORDER BY avg_pct ASC`,
    params
  );

  const needsImprovementRes = await query(
    `SELECT
       u.id AS student_id,
       u.full_name AS student_name,
       u.roll_number,
       c.code AS course_code,
       ROUND(AVG(att.percentage), 1) AS avg_pct,
       COUNT(att.id) AS attempts_count
     FROM assessment_attempts att
     JOIN users u ON u.id = att.student_id
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     WHERE ${conditions.join(' AND ')}
     GROUP BY u.id, u.full_name, u.roll_number, c.code
     HAVING AVG(att.percentage) < 60
     ORDER BY avg_pct ASC
     LIMIT 12`,
    params
  );

  const s = summaryRes.rows[0];
  const totalAttempts = Number(s.total_attempts || 0);
  const passedCount = Number(s.passed_count || 0);
  const failedCount = Number(s.failed_count || 0);
  const expected = Number(expectedRes.rows[0]?.expected_attempts || 0);

  return {
    summary: {
      totalAttempts,
      averageMarks: Number(s.avg_marks || 0),
      averagePercentage: Number(s.avg_pct || 0),
      passPercentage: totalAttempts > 0 ? Math.round((passedCount / totalAttempts) * 1000) / 10 : 0,
      failPercentage: totalAttempts > 0 ? Math.round((failedCount / totalAttempts) * 1000) / 10 : 0,
      completionRate: expected > 0 ? Math.min(100, Math.round((totalAttempts / expected) * 1000) / 10) : 0,
      highestScore: Number(s.highest_score || 0),
      lowestScore: Number(s.lowest_score || 0),
    },
    courseWise: courseWiseRes.rows.map((r) => ({
      ...r,
      attempts: Number(r.attempts),
      avg_pct: Number(r.avg_pct),
      highest_pct: Number(r.highest_pct),
      lowest_pct: Number(r.lowest_pct),
    })),
    topicWise: topicWiseRes.rows.map((r) => ({
      ...r,
      responses: Number(r.responses),
      correct: Number(r.correct),
      avg_pct: Number(r.avg_pct),
    })),
    needsImprovement: needsImprovementRes.rows.map((r) => ({
      ...r,
      avg_pct: Number(r.avg_pct),
      attempts_count: Number(r.attempts_count),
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
      (SELECT COUNT(*) FROM enrollments) AS total_enrollments,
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

  const recentStudentsRes = await query(`
    SELECT id, full_name, email, roll_number, department, is_active, created_at
    FROM users WHERE role = 'STUDENT'
    ORDER BY created_at DESC, id DESC LIMIT 5
  `);

  const recentInstructorsRes = await query(`
    SELECT u.id, u.full_name, u.email, u.roll_number, u.qualification, u.is_active, u.created_at,
           (SELECT COUNT(*) FROM courses c WHERE c.instructor_id = u.id) AS assigned_courses
    FROM users u WHERE u.role = 'INSTRUCTOR'
    ORDER BY u.created_at DESC, u.id DESC LIMIT 5
  `);

  const coursePerfRes = await query(`
    SELECT
      c.id, c.code, c.title, c.category, c.duration, c.is_active,
      u.full_name AS instructor_name,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrolled_students,
      (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id) AS assessments_count,
      (SELECT COUNT(*) FROM assessment_attempts att JOIN assessments a ON a.id = att.assessment_id WHERE a.course_id = c.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS attempts_count,
      (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att JOIN assessments a ON a.id = att.assessment_id WHERE a.course_id = c.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score
    FROM courses c
    LEFT JOIN users u ON u.id = c.instructor_id
    ORDER BY CASE c.code WHEN 'JAVA101' THEN 0 WHEN 'WEB101' THEN 1 ELSE 2 END, enrolled_students DESC, c.title ASC
  `);

  // Recent platform activities built strictly from real database records
  const activityRes = await query(`
    (SELECT 'SUBMISSION' AS kind, u.full_name || ' submitted "' || a.title || '" (' || ROUND(att.percentage, 0) || '%)' AS description, att.submitted_at AS ts
     FROM assessment_attempts att JOIN users u ON u.id = att.student_id JOIN assessments a ON a.id = att.assessment_id
     WHERE att.submitted_at IS NOT NULL ORDER BY att.submitted_at DESC LIMIT 4)
    UNION ALL
    (SELECT 'ENROLLMENT' AS kind, u.full_name || ' enrolled in ' || c.code || ' (' || c.title || ')' AS description, e.enrolled_at AS ts
     FROM enrollments e JOIN users u ON u.id = e.student_id JOIN courses c ON c.id = e.course_id
     ORDER BY e.enrolled_at DESC LIMIT 4)
    UNION ALL
    (SELECT 'ASSESSMENT' AS kind, 'Assessment "' || a.title || '" created in ' || c.code AS description, a.created_at AS ts
     FROM assessments a JOIN courses c ON c.id = a.course_id
     ORDER BY a.created_at DESC LIMIT 3)
    ORDER BY ts DESC LIMIT 8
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
      totalEnrollments: Number(c.total_enrollments || 0),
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
    recentStudents: recentStudentsRes.rows,
    recentInstructors: recentInstructorsRes.rows.map((r) => ({
      ...r,
      assigned_courses: Number(r.assigned_courses || 0),
    })),
    coursePerformance: coursePerfRes.rows.map((r) => ({
      ...r,
      enrolled_students: Number(r.enrolled_students),
      assessments_count: Number(r.assessments_count),
      attempts_count: Number(r.attempts_count),
      avg_score: Number(r.avg_score),
    })),
    recentActivities: activityRes.rows,
  };
}

export async function getAdminAnalyticsData() {
  const reports = await getInstructorReportsAnalytics(0, true, {});
  const attemptedStudentsRes = await query(`
    SELECT COUNT(DISTINCT student_id) AS cnt
    FROM assessment_attempts
    WHERE status IN ('SUBMITTED', 'AUTO_SUBMITTED')
  `);
  const instructorPerfRes = await query(`
    SELECT u.id AS instructor_id, u.full_name AS instructor_name, u.email,
           COUNT(DISTINCT c.id) AS course_count,
           COUNT(DISTINCT e.student_id) AS student_count,
           COUNT(DISTINCT att.id) AS attempts_count,
           COALESCE(ROUND(AVG(att.percentage), 1), 0) AS avg_score,
           COALESCE(ROUND(100.0 * SUM(CASE WHEN att.passed = TRUE THEN 1 ELSE 0 END) / NULLIF(COUNT(att.id), 0), 1), 0) AS pass_rate
    FROM users u
    LEFT JOIN courses c ON c.instructor_id = u.id
    LEFT JOIN enrollments e ON e.course_id = c.id
    LEFT JOIN assessments a ON a.course_id = c.id
    LEFT JOIN assessment_attempts att ON att.assessment_id = a.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
    WHERE u.role = 'INSTRUCTOR'
    GROUP BY u.id, u.full_name, u.email
    ORDER BY avg_score DESC
  `);
  const studentProgressRes = await query(`
    SELECT u.id, u.full_name, u.roll_number,
           COUNT(DISTINCT e.course_id) AS enrolled_courses,
           COUNT(DISTINCT tc.topic_id) AS completed_topics,
           (SELECT COUNT(*) FROM topics t JOIN enrollments e2 ON e2.course_id = t.course_id AND e2.student_id = u.id WHERE t.is_published = TRUE) AS total_topics,
           COUNT(DISTINCT att.id) AS assessments_done,
           COALESCE(ROUND(AVG(att.percentage), 1), 0) AS avg_score
    FROM users u
    LEFT JOIN enrollments e ON e.student_id = u.id
    LEFT JOIN topic_completions tc ON tc.student_id = u.id
    LEFT JOIN assessment_attempts att ON att.student_id = u.id AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
    WHERE u.role = 'STUDENT'
    GROUP BY u.id, u.full_name, u.roll_number
    ORDER BY avg_score DESC
  `);

  return {
    ...reports,
    studentsAttemptedCount: Number(attemptedStudentsRes.rows[0]?.cnt || 0),
    instructorPerformance: instructorPerfRes.rows.map((r) => ({
      ...r,
      course_count: Number(r.course_count || 0),
      student_count: Number(r.student_count || 0),
      attempts_count: Number(r.attempts_count || 0),
      avg_score: Number(r.avg_score || 0),
      pass_rate: Number(r.pass_rate || 0),
    })),
    studentProgress: studentProgressRes.rows.map((r) => {
      const done = Number(r.completed_topics || 0);
      const total = Number(r.total_topics || 0);
      return {
        ...r,
        enrolled_courses: Number(r.enrolled_courses || 0),
        completed_topics: done,
        total_topics: total,
        topic_pct: total > 0 ? Math.round((done / total) * 100) : 0,
        assessments_done: Number(r.assessments_done || 0),
        avg_score: Number(r.avg_score || 0),
      };
    }),
  };
}

/**
 * Detailed per-student, per-course enrollment & progress roster for Instructor pages.
 * Strictly returns APPROVED enrolled students in the instructor's assigned courses.
 */
export async function getInstructorCourseStudents(
  instructorId: number,
  isAdmin: boolean,
  courseId?: number
) {
  const params: any[] = [];
  const conditions: string[] = [`c.is_active = TRUE`, `e.status = 'APPROVED'`];
  if (!isAdmin) {
    params.push(instructorId);
    conditions.push(`c.instructor_id = $${params.length}`);
  }
  if (courseId) {
    params.push(courseId);
    conditions.push(`c.id = $${params.length}`);
  }

  const res = await query(
    `SELECT
       e.id AS enrollment_id,
       e.enrolled_at,
       c.id AS course_id,
       c.code AS course_code,
       c.title AS course_title,
       u.id AS student_id,
       u.full_name AS student_name,
       u.email AS student_email,
       u.roll_number,
       u.department,
       u.phone,
       (SELECT COUNT(*) FROM topics t WHERE t.course_id = c.id AND t.is_published = TRUE) AS total_topics,
       (SELECT COUNT(*) FROM topic_completions tc
          JOIN topics t ON t.id = tc.topic_id
          WHERE t.course_id = c.id AND t.is_published = TRUE
            AND tc.student_id = u.id AND tc.status = 'COMPLETED') AS completed_topics,
       (SELECT COUNT(*) FROM topic_completions tc
          JOIN topics t ON t.id = tc.topic_id
          WHERE t.course_id = c.id AND t.is_published = TRUE
            AND tc.student_id = u.id AND tc.status = 'IN_PROGRESS') AS in_progress_topics,
       (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id AND a.is_published = TRUE) AS total_assessments,
       (SELECT COUNT(*) FROM assessment_attempts att
          JOIN assessments a ON a.id = att.assessment_id
          WHERE a.course_id = c.id AND att.student_id = u.id
            AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS completed_assessments,
       (SELECT COALESCE(ROUND(AVG(att.percentage), 1), 0) FROM assessment_attempts att
          JOIN assessments a ON a.id = att.assessment_id
          WHERE a.course_id = c.id AND att.student_id = u.id
            AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')) AS avg_score,
       (SELECT COUNT(*) FROM assessment_attempts att
          JOIN assessments a ON a.id = att.assessment_id
          WHERE a.course_id = c.id AND att.student_id = u.id
            AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND att.passed = TRUE) AS passed_count,
       (SELECT COUNT(*) FROM assessment_attempts att
          JOIN assessments a ON a.id = att.assessment_id
          WHERE a.course_id = c.id AND att.student_id = u.id
            AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED') AND att.passed = FALSE) AS failed_count,
       (SELECT STRING_AGG(r.topic, ', ' ORDER BY r.score_pct ASC)
          FROM recommendations r
          WHERE r.student_id = u.id AND r.course_id = c.id AND r.is_resolved = FALSE) AS weak_topics
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN users u ON u.id = e.student_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY c.code ASC, u.full_name ASC`,
    params
  );

  return res.rows.map((r) => {
    const totalTopics = Number(r.total_topics || 0);
    const completedTopics = Number(r.completed_topics || 0);
    const inProgressTopics = Number(r.in_progress_topics || 0);
    const notStartedTopics = Math.max(0, totalTopics - completedTopics - inProgressTopics);
    const topicPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    const totalAssessments = Number(r.total_assessments || 0);
    const completedAssessments = Number(r.completed_assessments || 0);
    const assessmentPct = totalAssessments > 0 ? Math.round((completedAssessments / totalAssessments) * 100) : 0;

    const overallPct =
      totalTopics > 0 && totalAssessments > 0
        ? Math.round(topicPct * 0.5 + assessmentPct * 0.5)
        : totalTopics > 0
        ? topicPct
        : assessmentPct;

    const avgScore = Number(r.avg_score || 0);
    let progressStatus: 'Completed' | 'Ahead' | 'On Track' | 'Lagging' | 'Just Started' = 'On Track';
    if (completedTopics === 0 && completedAssessments === 0) progressStatus = 'Just Started';
    else if (completedAssessments > 0 && avgScore < 50) progressStatus = 'Lagging';
    else if (overallPct >= 90 && avgScore >= 60) progressStatus = 'Completed';
    else if (avgScore >= 75 || overallPct >= 75) progressStatus = 'Ahead';

    return {
      enrollment_id: Number(r.enrollment_id),
      enrolled_at: r.enrolled_at,
      course_id: Number(r.course_id),
      course_code: r.course_code,
      course_title: r.course_title,
      student_id: Number(r.student_id),
      student_name: r.student_name,
      student_email: r.student_email,
      roll_number: r.roll_number,
      department: r.department || 'Other',
      phone: r.phone || '',
      total_topics: totalTopics,
      completed_topics: completedTopics,
      in_progress_topics: inProgressTopics,
      not_started_topics: notStartedTopics,
      topic_completion_pct: topicPct,
      total_assessments: totalAssessments,
      completed_assessments: completedAssessments,
      assessment_completion_pct: assessmentPct,
      overall_progress_pct: overallPct,
      avg_score: avgScore,
      passed_count: Number(r.passed_count || 0),
      failed_count: Number(r.failed_count || 0),
      weak_topics: r.weak_topics || '',
      status: progressStatus,
    };
  });
}
