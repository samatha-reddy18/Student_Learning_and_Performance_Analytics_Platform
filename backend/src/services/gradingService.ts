import { DbClient, query, withTransaction } from '../config/db';
import { refreshStudentRecommendations } from './recommendationService';

export async function recalculateAssessmentTotalMarks(
  assessmentId: number,
  client?: DbClient
): Promise<number> {
  const runner = client ? client.query.bind(client) : query;
  const res = await runner<{ total: string }>(
    `SELECT COALESCE(SUM(marks), 0) AS total FROM assessment_questions WHERE assessment_id = $1`,
    [assessmentId]
  );
  const total = Number(res.rows[0]?.total || 0);
  await runner(
    `UPDATE assessments SET total_marks = $2, updated_at = NOW() WHERE id = $1`,
    [assessmentId, total]
  );
  return total;
}

export interface GradeResult {
  attemptId: number;
  status: 'SUBMITTED' | 'AUTO_SUBMITTED';
  scoreObtained: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  submittedAt: string;
  resultsReleased: boolean;
}

/**
 * Atomically submits and grades an in-progress attempt.
 * Duplicate submission prevention: transitions status only if currently 'IN_PROGRESS'.
 */
export async function submitAndGradeAttempt(
  attemptId: number,
  options: {
    studentId?: number;
    autoSubmitted?: boolean;
    answers?: Array<{ question_id: number; selected_option: string | null }>;
  } = {}
): Promise<GradeResult> {
  return withTransaction(async (client) => {
    const attemptRes = await client.query(
      `SELECT att.*, a.passing_marks_pct, a.results_released
       FROM assessment_attempts att
       JOIN assessments a ON a.id = att.assessment_id
       WHERE att.id = $1
       FOR UPDATE`,
      [attemptId]
    );

    if (attemptRes.rows.length === 0) {
      const err: any = new Error('Attempt not found');
      err.status = 404;
      throw err;
    }

    const attempt = attemptRes.rows[0];
    if (options.studentId && Number(attempt.student_id) !== Number(options.studentId)) {
      const err: any = new Error('You do not have access to this attempt');
      err.status = 403;
      throw err;
    }

    if (attempt.status !== 'IN_PROGRESS') {
      const err: any = new Error('Duplicate submission prevented: this assessment has already been submitted.');
      err.status = 409;
      throw err;
    }

    // Persist any final answers sent with submit payload (only for valid questions in assessment)
    const qRes = await client.query(
      `SELECT aq.question_id, aq.marks, q.correct_option, q.topic
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       WHERE aq.assessment_id = $1
       ORDER BY aq.question_order ASC, aq.id ASC`,
      [attempt.assessment_id]
    );

    const validQuestionIds = new Set(qRes.rows.map((r) => Number(r.question_id)));

    if (Array.isArray(options.answers)) {
      for (const ans of options.answers) {
        const qId = Number(ans.question_id);
        if (!validQuestionIds.has(qId)) continue;
        const opt = ans.selected_option ? String(ans.selected_option).toUpperCase() : null;
        if (opt !== null && !['A', 'B', 'C', 'D'].includes(opt)) continue;

        await client.query(
          `INSERT INTO attempt_answers (attempt_id, question_id, selected_option, answered_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (attempt_id, question_id)
           DO UPDATE SET selected_option = EXCLUDED.selected_option, answered_at = NOW()`,
          [attemptId, qId, opt]
        );
      }
    }

    // Load saved answers
    const savedAnsRes = await client.query(
      `SELECT question_id, selected_option FROM attempt_answers WHERE attempt_id = $1`,
      [attemptId]
    );
    const savedMap = new Map<number, string | null>();
    for (const r of savedAnsRes.rows) {
      savedMap.set(Number(r.question_id), r.selected_option);
    }

    let scoreObtained = 0;
    let totalMarks = 0;

    for (const q of qRes.rows) {
      const qId = Number(q.question_id);
      const qMarks = Number(q.marks || 1);
      totalMarks += qMarks;
      const selected = savedMap.get(qId) ?? null;
      const isCorrect = selected !== null && selected.toUpperCase() === String(q.correct_option).toUpperCase();
      const awarded = isCorrect ? qMarks : 0;
      scoreObtained += awarded;

      await client.query(
        `INSERT INTO attempt_answers (attempt_id, question_id, selected_option, is_correct, marks_awarded, answered_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (attempt_id, question_id)
         DO UPDATE SET is_correct = EXCLUDED.is_correct, marks_awarded = EXCLUDED.marks_awarded`,
        [attemptId, qId, selected, isCorrect, awarded]
      );
    }

    const percentage = totalMarks > 0 ? Math.round((scoreObtained / totalMarks) * 10000) / 100 : 0;
    const passed = percentage >= Number(attempt.passing_marks_pct || 50);
    const finalStatus: 'SUBMITTED' | 'AUTO_SUBMITTED' = options.autoSubmitted
      ? 'AUTO_SUBMITTED'
      : 'SUBMITTED';

    const updateRes = await client.query(
      `UPDATE assessment_attempts
       SET status = $2,
           submitted_at = NOW(),
           score_obtained = $3,
           total_marks = $4,
           percentage = $5,
           passed = $6
       WHERE id = $1 AND status = 'IN_PROGRESS'
       RETURNING submitted_at`,
      [attemptId, finalStatus, scoreObtained, totalMarks, percentage, passed]
    );

    if (updateRes.rowCount === 0) {
      const err: any = new Error('Duplicate submission prevented: attempt already finalized.');
      err.status = 409;
      throw err;
    }

    // Recalculate personalized recommendations based on actual database records
    await refreshStudentRecommendations(Number(attempt.student_id), client);

    return {
      attemptId,
      status: finalStatus,
      scoreObtained,
      totalMarks,
      percentage,
      passed,
      submittedAt: new Date(updateRes.rows[0].submitted_at).toISOString(),
      resultsReleased: Boolean(attempt.results_released),
    };
  });
}

/**
 * Checks whether an in-progress attempt has expired and auto-submits it immediately.
 */
export async function finalizeIfExpired(attemptRow: any): Promise<boolean> {
  if (!attemptRow || attemptRow.status !== 'IN_PROGRESS') return false;
  const expiresAt = new Date(attemptRow.expires_at).getTime();
  if (Date.now() > expiresAt + 1000) {
    try {
      await submitAndGradeAttempt(Number(attemptRow.id), { autoSubmitted: true });
      return true;
    } catch (err: any) {
      if (err?.status === 409) return true;
      throw err;
    }
  }
  return false;
}
