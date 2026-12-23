import { DbClient, query } from '../config/db';

/**
 * Recomputes personalized learning recommendations strictly from actual database records.
 * Business Rule: Students scoring below 50% in a topic must receive relevant learning recommendations.
 */
export async function refreshStudentRecommendations(
  studentId: number,
  client?: DbClient
): Promise<void> {
  const runner = client ? client.query.bind(client) : query;

  // Aggregate actual student performance per (course_id, topic) across all submitted attempts
  const topicRes = await runner<{
    course_id: number;
    course_title: string;
    topic: string;
    earned_marks: string;
    possible_marks: string;
    total_questions: string;
    correct_questions: string;
  }>(
    `SELECT
       a.course_id,
       c.title AS course_title,
       q.topic,
       COALESCE(SUM(aa.marks_awarded), 0) AS earned_marks,
       COALESCE(SUM(aq.marks), 0) AS possible_marks,
       COUNT(aq.id) AS total_questions,
       SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct_questions
     FROM assessment_attempts att
     JOIN assessments a ON a.id = att.assessment_id
     JOIN courses c ON c.id = a.course_id
     JOIN assessment_questions aq ON aq.assessment_id = a.id
     JOIN questions q ON q.id = aq.question_id
     LEFT JOIN attempt_answers aa ON aa.attempt_id = att.id AND aa.question_id = q.id
     WHERE att.student_id = $1
       AND att.status IN ('SUBMITTED', 'AUTO_SUBMITTED')
     GROUP BY a.course_id, c.title, q.topic`,
    [studentId]
  );

  for (const row of topicRes.rows) {
    const possible = Number(row.possible_marks || 0);
    if (possible <= 0) continue;
    const earned = Number(row.earned_marks || 0);
    const pct = Math.round((earned / possible) * 10000) / 100;

    if (pct < 50) {
      // Find best matching learning material for this course & topic
      const matRes = await runner<{ id: number; title: string }>(
        `SELECT id, title
         FROM learning_materials
         WHERE course_id = $1
           AND (LOWER(topic) = LOWER($2) OR LOWER(title) LIKE LOWER($3) OR LOWER(topic) LIKE LOWER($3))
         ORDER BY CASE WHEN LOWER(topic) = LOWER($2) THEN 0 ELSE 1 END, created_at DESC
         LIMIT 1`,
        [row.course_id, row.topic, `%${row.topic}%`]
      );

      let material = matRes.rows[0];
      if (!material) {
        const fallbackMat = await runner<{ id: number; title: string }>(
          `SELECT id, title FROM learning_materials WHERE course_id = $1 ORDER BY created_at ASC LIMIT 1`,
          [row.course_id]
        );
        material = fallbackMat.rows[0];
      }

      const priority = pct < 25 ? 'CRITICAL' : pct < 40 ? 'HIGH' : 'MEDIUM';
      const correctCount = Number(row.correct_questions || 0);
      const totalQ = Number(row.total_questions || 0);
      const materialHint = material
        ? ` Start by reviewing "${material.title}" and retry practice MCQs.`
        : ` Revisit your instructor's lecture notes and work through foundational examples on ${row.topic}.`;

      const message = `You scored ${pct.toFixed(1)}% (${correctCount}/${totalQ} questions correct) in "${row.topic}" under ${row.course_title}, which is below the 50% mastery threshold.${materialHint}`;

      await runner(
        `INSERT INTO recommendations
           (student_id, course_id, topic, score_pct, priority, message, suggested_material_id, is_resolved, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE, NOW())
         ON CONFLICT (student_id, course_id, topic)
         DO UPDATE SET
           score_pct = EXCLUDED.score_pct,
           priority = EXCLUDED.priority,
           message = EXCLUDED.message,
           suggested_material_id = EXCLUDED.suggested_material_id,
           is_resolved = FALSE,
           updated_at = NOW()`,
        [studentId, row.course_id, row.topic, pct, priority, message, material ? material.id : null]
      );
    } else {
      // Mark previously flagged topic recommendation as resolved if student improved >= 50%
      await runner(
        `UPDATE recommendations
         SET score_pct = $4, is_resolved = TRUE, updated_at = NOW()
         WHERE student_id = $1 AND course_id = $2 AND LOWER(topic) = LOWER($3)`,
        [studentId, row.course_id, row.topic, pct]
      );
    }
  }
}

export async function getStudentRecommendations(studentId: number, includeResolved = false) {
  const filterClause = includeResolved ? '' : 'AND r.is_resolved = FALSE';
  const res = await query(
    `SELECT
       r.id, r.student_id, r.course_id, c.code AS course_code, c.title AS course_title,
       r.topic, r.score_pct, r.priority, r.message, r.is_resolved, r.updated_at,
       m.id AS material_id, m.title AS material_title, m.material_type, m.external_url
     FROM recommendations r
     JOIN courses c ON c.id = r.course_id
     LEFT JOIN learning_materials m ON m.id = r.suggested_material_id
     WHERE r.student_id = $1 ${filterClause}
     ORDER BY r.is_resolved ASC, r.score_pct ASC, r.updated_at DESC`,
    [studentId]
  );
  return res.rows.map((row) => ({
    ...row,
    score_pct: Number(row.score_pct),
  }));
}
