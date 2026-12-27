import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import {
  authenticate,
  requireRole,
  canManageCourse,
  AuthenticatedRequest,
} from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { generateMcqQuestions } from '../services/aiService';

const router = Router();
router.use(authenticate, requireRole('INSTRUCTOR'));

const questionSchema = z.object({
  course_id: z.coerce.number().int().positive(),
  material_id: z.coerce.number().int().positive().nullable().optional(),
  topic: z.string().min(2).max(120),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
  question_text: z.string().min(5).max(2000),
  option_a: z.string().min(1).max(500),
  option_b: z.string().min(1).max(500),
  option_c: z.string().min(1).max(500),
  option_d: z.string().min(1).max(500),
  correct_option: z.enum(['A', 'B', 'C', 'D']),
  explanation: z.string().max(1500).optional(),
  marks: z.coerce.number().int().min(1).max(20).optional(),
});

// List questions in question bank (with filters)
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const status = (req.query.status as string | undefined)?.toUpperCase();
    const difficulty = (req.query.difficulty as string | undefined)?.toUpperCase();
    const topic = (req.query.topic as string | undefined)?.trim();
    const aiOnly = req.query.ai_only === 'true';
    const search = (req.query.search as string | undefined)?.trim();

    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }
    if (courseId) {
      params.push(courseId);
      conditions.push(`q.course_id = $${params.length}`);
    }
    if (status && ['PENDING_REVIEW', 'APPROVED', 'REJECTED'].includes(status)) {
      params.push(status);
      conditions.push(`q.status = $${params.length}`);
    }
    if (difficulty && ['EASY', 'MEDIUM', 'HARD'].includes(difficulty)) {
      params.push(difficulty);
      conditions.push(`q.difficulty = $${params.length}`);
    }
    if (topic) {
      params.push(topic);
      conditions.push(`LOWER(q.topic) = LOWER($${params.length})`);
    }
    if (aiOnly) {
      conditions.push(`q.is_ai_generated = TRUE`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(q.question_text) LIKE LOWER($${params.length}) OR LOWER(q.topic) LIKE LOWER($${params.length}))`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT q.*, c.code AS course_code, c.title AS course_title,
              m.title AS material_title,
              u.full_name AS created_by_name,
              ap.full_name AS approved_by_name
       FROM questions q
       JOIN courses c ON c.id = q.course_id
       LEFT JOIN learning_materials m ON m.id = q.material_id
       LEFT JOIN users u ON u.id = q.created_by
       LEFT JOIN users ap ON ap.id = q.approved_by
       ${where}
       ORDER BY CASE WHEN q.status = 'PENDING_REVIEW' THEN 0 ELSE 1 END, q.created_at DESC, q.id DESC`,
      params
    );

    res.json({ questions: result.rows });
  })
);

// AI Question Generation — ALWAYS saves with status = 'PENDING_REVIEW' (Business Rule!)
router.post(
  '/generate',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      material_id: z.coerce.number().int().positive().nullable().optional(),
      topic: z.string().max(160).optional(),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
      count: z.coerce.number().int().min(1).max(30).default(3),
      question_style: z.enum(['MIXED', 'THEORY', 'CODING', 'PROBLEM_SOLVING']).default('MIXED'),
      exclude_questions: z.array(z.string()).optional(),
    });

    const data = schema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to generate questions for this course.' });
      return;
    }

    const courseRes = await query('SELECT title FROM courses WHERE id = $1', [data.course_id]);
    if (courseRes.rows.length === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    let materialTitle: string | undefined;
    let materialContent: string | undefined;
    let topic = (data.topic || '').trim();

    if (data.material_id) {
      const matRes = await query(
        'SELECT title, topic, description, content_text FROM learning_materials WHERE id = $1 AND course_id = $2',
        [data.material_id, data.course_id]
      );
      if (matRes.rows.length > 0) {
        const mat = matRes.rows[0];
        materialTitle = mat.title;
        materialContent = `${mat.description || ''}\n${mat.content_text || ''}`.trim();
        if (!topic) topic = mat.topic;
      }
    }

    if (!topic) {
      res.status(400).json({ error: 'Please specify a topic or select a learning material.' });
      return;
    }

    const existingTextsRes = await query<{ question_text: string }>(
      `SELECT question_text FROM questions WHERE course_id = $1`,
      [data.course_id]
    );
    const excludeList = [
      ...existingTextsRes.rows.map((r) => r.question_text),
      ...(data.exclude_questions || []),
    ];

    const aiResult = await generateMcqQuestions({
      topic,
      difficulty: data.difficulty,
      count: data.count,
      materialTitle,
      materialContent,
      courseTitle: courseRes.rows[0].title,
      excludeQuestions: excludeList,
      questionStyle: data.question_style,
    });

    const savedQuestions: any[] = [];
    for (const q of aiResult.questions) {
      const inserted = await query(
        `INSERT INTO questions
           (course_id, material_id, created_by, topic, difficulty, question_text,
            option_a, option_b, option_c, option_d, correct_option, explanation, marks,
            is_ai_generated, ai_provider, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE, $14, 'PENDING_REVIEW')
         RETURNING *`,
        [
          data.course_id,
          data.material_id ?? null,
          req.user!.userId,
          q.topic,
          q.difficulty,
          q.question_text,
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.correct_option,
          q.explanation,
          q.marks,
          q.ai_provider,
        ]
      );
      savedQuestions.push(inserted.rows[0]);
    }

    res.status(201).json({
      provider: aiResult.provider,
      note: aiResult.note,
      count: savedQuestions.length,
      questions: savedQuestions,
    });
  })
);

// Batch AI Question Generation across MULTIPLE selected topics (used in Create Assessment!)
router.post(
  '/generate-batch',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      topics: z.array(z.string().min(1).max(160)).min(1),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
      count: z.coerce.number().int().min(1).max(30).default(5),
      question_style: z.enum(['MIXED', 'THEORY', 'CODING', 'PROBLEM_SOLVING']).default('MIXED'),
      exclude_questions: z.array(z.string()).optional(),
    });

    const data = schema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to generate questions for this course.' });
      return;
    }

    const courseRes = await query('SELECT title FROM courses WHERE id = $1', [data.course_id]);
    if (courseRes.rows.length === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const courseTitle = courseRes.rows[0].title;

    const existingTextsRes = await query<{ question_text: string }>(
      `SELECT question_text FROM questions WHERE course_id = $1`,
      [data.course_id]
    );
    const runningExclude: string[] = [
      ...existingTextsRes.rows.map((r) => r.question_text),
      ...(data.exclude_questions || []),
    ];

    // Distribute requested count evenly across selected topics
    const uniqueTopics = Array.from(new Set(data.topics.map((t) => t.trim()).filter(Boolean)));
    const allocation: Array<{ topic: string; qty: number }> = [];
    const base = Math.floor(data.count / uniqueTopics.length);
    let rem = data.count % uniqueTopics.length;
    for (const t of uniqueTopics) {
      const qty = base + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
      if (qty > 0) allocation.push({ topic: t, qty });
    }

    const savedQuestions: any[] = [];
    let providerUsed = 'builtin-nlp';
    let noteUsed = '';

    let topicIdx = 0;
    for (const item of allocation) {
      // Pull best learning material for this topic to ground the AI questions!
      const matRes = await query(
        `SELECT id, title, description, content_text
         FROM learning_materials
         WHERE course_id = $1 AND LOWER(topic) = LOWER($2)
           AND LENGTH(COALESCE(content_text, '')) >= 40
         ORDER BY CASE material_type WHEN 'PDF' THEN 0 WHEN 'NOTES' THEN 1 WHEN 'PPT' THEN 2 ELSE 3 END, id ASC
         LIMIT 1`,
        [data.course_id, item.topic]
      );
      const mat = matRes.rows[0];

      const aiResult = await generateMcqQuestions({
        topic: item.topic,
        difficulty: data.difficulty,
        count: item.qty,
        materialTitle: mat?.title,
        materialContent: mat ? `${mat.description || ''}\n${mat.content_text || ''}`.trim() : undefined,
        courseTitle,
        excludeQuestions: runningExclude,
        questionStyle: data.question_style,
        styleOffset: topicIdx,
      });
      topicIdx += item.qty;
      providerUsed = aiResult.provider;
      noteUsed = aiResult.note;

      for (const q of aiResult.questions) {
        const inserted = await query(
          `INSERT INTO questions
             (course_id, material_id, created_by, topic, difficulty, question_text,
              option_a, option_b, option_c, option_d, correct_option, explanation, marks,
              is_ai_generated, ai_provider, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE, $14, 'PENDING_REVIEW')
           RETURNING *`,
          [
            data.course_id,
            mat?.id ?? null,
            req.user!.userId,
            item.topic,
            q.difficulty,
            q.question_text,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.correct_option,
            q.explanation,
            q.marks,
            q.ai_provider,
          ]
        );
        savedQuestions.push(inserted.rows[0]);
        runningExclude.push(q.question_text);
      }
    }

    res.status(201).json({
      provider: providerUsed,
      note: noteUsed,
      count: savedQuestions.length,
      questions: savedQuestions,
    });
  })
);

// Replace rejected questions with the exact same count of brand-new AI questions (leaving approved untouched!)
router.post(
  '/replace-rejected',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      rejected_ids: z.array(z.coerce.number().int().positive()).min(1),
      question_style: z.enum(['MIXED', 'THEORY', 'CODING', 'PROBLEM_SOLVING']).default('MIXED'),
      exclude_questions: z.array(z.string()).optional(),
    });
    const data = schema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to replace questions for this course.' });
      return;
    }

    const courseRes = await query('SELECT title FROM courses WHERE id = $1', [data.course_id]);
    const courseTitle = courseRes.rows[0]?.title || '';

    const rejRes = await query(
      `SELECT id, topic, difficulty, question_text, material_id
       FROM questions WHERE course_id = $1 AND id = ANY($2::int[])`,
      [data.course_id, data.rejected_ids]
    );
    if (rejRes.rows.length === 0) {
      res.status(404).json({ error: 'No matching questions found to reject.' });
      return;
    }

    // Mark every listed question as REJECTED
    await query(
      `UPDATE questions SET status = 'REJECTED', approved_by = $2, approved_at = NULL, updated_at = NOW()
       WHERE course_id = $1 AND id = ANY($3::int[])`,
      [data.course_id, req.user!.userId, data.rejected_ids]
    );

    // Gather all existing question texts so replacements are guaranteed fresh
    const existingTextsRes = await query<{ question_text: string }>(
      `SELECT question_text FROM questions WHERE course_id = $1`,
      [data.course_id]
    );
    const runningExclude: string[] = [
      ...existingTextsRes.rows.map((r) => r.question_text),
      ...(data.exclude_questions || []),
    ];

    const replacements: any[] = [];
    for (const r of rejRes.rows) {
      const matRes = await query(
        `SELECT id, title, description, content_text
         FROM learning_materials
         WHERE course_id = $1 AND LOWER(topic) = LOWER($2)
           AND LENGTH(COALESCE(content_text, '')) >= 40
         ORDER BY CASE material_type WHEN 'PDF' THEN 0 WHEN 'NOTES' THEN 1 ELSE 2 END, id ASC
         LIMIT 1`,
        [data.course_id, r.topic]
      );
      const mat = matRes.rows[0];
      const aiResult = await generateMcqQuestions({
        topic: r.topic,
        difficulty: r.difficulty,
        count: 1,
        materialTitle: mat?.title,
        materialContent: mat ? `${mat.description || ''}\n${mat.content_text || ''}`.trim() : undefined,
        courseTitle,
        excludeQuestions: runningExclude,
        questionStyle: data.question_style,
      });

      const q = aiResult.questions[0];
      if (q) {
        const inserted = await query(
          `INSERT INTO questions
             (course_id, material_id, created_by, topic, difficulty, question_text,
              option_a, option_b, option_c, option_d, correct_option, explanation, marks,
              is_ai_generated, ai_provider, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE, $14, 'PENDING_REVIEW')
           RETURNING *`,
          [
            data.course_id,
            mat?.id ?? r.material_id ?? null,
            req.user!.userId,
            r.topic,
            q.difficulty,
            q.question_text,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.correct_option,
            q.explanation,
            q.marks,
            q.ai_provider,
          ]
        );
        replacements.push(inserted.rows[0]);
        runningExclude.push(q.question_text);
      }
    }

    res.status(201).json({
      rejectedCount: rejRes.rows.length,
      replacementCount: replacements.length,
      replacements,
    });
  })
);

// Create manual question (defaults to APPROVED for instructor)
router.post(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const data = questionSchema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to add questions to this course.' });
      return;
    }

    const result = await query(
      `INSERT INTO questions
         (course_id, material_id, created_by, approved_by, topic, difficulty, question_text,
          option_a, option_b, option_c, option_d, correct_option, explanation, marks,
          is_ai_generated, ai_provider, status, approved_at)
       VALUES ($1, $2, $3, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, FALSE, 'manual', 'APPROVED', NOW())
       RETURNING *`,
      [
        data.course_id,
        data.material_id ?? null,
        req.user!.userId,
        data.topic.trim(),
        data.difficulty,
        data.question_text.trim(),
        data.option_a.trim(),
        data.option_b.trim(),
        data.option_c.trim(),
        data.option_d.trim(),
        data.correct_option,
        data.explanation || '',
        data.marks ?? 2,
      ]
    );
    res.status(201).json({ question: result.rows[0] });
  })
);

// Update / Edit question (before or after review)
router.put(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = await query('SELECT * FROM questions WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(existing.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to edit this question.' });
      return;
    }

    const data = questionSchema.partial().parse(req.body);
    const sets: string[] = [];
    const params: any[] = [];
    const fields: Array<[string, any]> = [
      ['topic', data.topic?.trim()],
      ['difficulty', data.difficulty],
      ['question_text', data.question_text?.trim()],
      ['option_a', data.option_a?.trim()],
      ['option_b', data.option_b?.trim()],
      ['option_c', data.option_c?.trim()],
      ['option_d', data.option_d?.trim()],
      ['correct_option', data.correct_option],
      ['explanation', data.explanation],
      ['marks', data.marks],
    ];

    for (const [col, val] of fields) {
      if (val !== undefined) {
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      }
    }

    if (sets.length === 0) {
      res.status(400).json({ error: 'No fields provided to update.' });
      return;
    }

    params.push(id);
    const result = await query(
      `UPDATE questions SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );
    res.json({ question: result.rows[0] });
  })
);

// Approve or Reject AI-generated question
router.post(
  '/:id/review',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      action: z.enum(['APPROVE', 'REJECT']),
      review_note: z.string().max(500).optional(),
      replace_on_reject: z.boolean().optional(),
      exclude_questions: z.array(z.string()).optional(),
    });
    const data = schema.parse(req.body);

    const existing = await query('SELECT * FROM questions WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    const curQ = existing.rows[0];
    const allowed = await canManageCourse(req.user!, Number(curQ.course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to review this question.' });
      return;
    }

    const newStatus = data.action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const approvedAt = newStatus === 'APPROVED' ? new Date().toISOString() : null;
    const result = await query(
      `UPDATE questions
       SET status = $2,
           approved_by = $3,
           approved_at = $4,
           review_note = $5,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, newStatus, req.user!.userId, approvedAt, data.review_note || '']
    );

    let replacement: any = null;
    if (newStatus === 'REJECTED' && data.replace_on_reject) {
      const courseRes = await query('SELECT title FROM courses WHERE id = $1', [curQ.course_id]);
      const existingTextsRes = await query<{ question_text: string }>(
        `SELECT question_text FROM questions WHERE course_id = $1`,
        [curQ.course_id]
      );
      const excludeList = [
        ...existingTextsRes.rows.map((r) => r.question_text),
        ...(data.exclude_questions || []),
      ];
      const matRes = await query(
        `SELECT id, title, description, content_text
         FROM learning_materials
         WHERE course_id = $1 AND LOWER(topic) = LOWER($2)
           AND LENGTH(COALESCE(content_text, '')) >= 40
         ORDER BY CASE material_type WHEN 'PDF' THEN 0 WHEN 'NOTES' THEN 1 ELSE 2 END, id ASC
         LIMIT 1`,
        [curQ.course_id, curQ.topic]
      );
      const mat = matRes.rows[0];
      const aiResult = await generateMcqQuestions({
        topic: curQ.topic,
        difficulty: curQ.difficulty,
        count: 1,
        materialTitle: mat?.title,
        materialContent: mat ? `${mat.description || ''}\n${mat.content_text || ''}`.trim() : undefined,
        courseTitle: courseRes.rows[0]?.title,
        excludeQuestions: excludeList,
      });
      const q = aiResult.questions[0];
      if (q) {
        const inserted = await query(
          `INSERT INTO questions
             (course_id, material_id, created_by, topic, difficulty, question_text,
              option_a, option_b, option_c, option_d, correct_option, explanation, marks,
              is_ai_generated, ai_provider, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE, $14, 'PENDING_REVIEW')
           RETURNING *`,
          [
            curQ.course_id,
            mat?.id ?? curQ.material_id ?? null,
            req.user!.userId,
            curQ.topic,
            q.difficulty,
            q.question_text,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.correct_option,
            q.explanation,
            q.marks,
            q.ai_provider,
          ]
        );
        replacement = inserted.rows[0];
      }
    }

    res.json({ question: result.rows[0], replacement });
  })
);

// Bulk approve pending questions
router.post(
  '/bulk-approve',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      question_ids: z.array(z.coerce.number().int().positive()).min(1),
    });
    const { question_ids } = schema.parse(req.body);

    const approvedIds: number[] = [];
    for (const qId of question_ids) {
      const qRes = await query('SELECT course_id FROM questions WHERE id = $1', [qId]);
      if (qRes.rows.length === 0) continue;
      if (await canManageCourse(req.user!, Number(qRes.rows[0].course_id))) {
        await query(
          `UPDATE questions SET status = 'APPROVED', approved_by = $2, approved_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [qId, req.user!.userId]
        );
        approvedIds.push(qId);
      }
    }
    res.json({ approvedCount: approvedIds.length, approvedIds });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = await query('SELECT course_id FROM questions WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(existing.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to delete this question.' });
      return;
    }
    await query('DELETE FROM questions WHERE id = $1', [id]);
    res.json({ message: 'Question deleted successfully.' });
  })
);

export default router;
