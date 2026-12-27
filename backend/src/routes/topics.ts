import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db';
import {
  authenticate,
  requireRole,
  canAccessCourse,
  canManageCourse,
  AuthenticatedRequest,
} from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logInstructorActivity } from '../services/notificationService';

const router = Router();
router.use(authenticate);

const topicSchema = z.object({
  course_id: z.coerce.number().int().positive(),
  module_group: z.string().min(2).max(140).default('General'),
  title: z.string().min(2).max(200),
  description: z.string().max(1500).optional(),
  topic_order: z.coerce.number().int().min(0).optional(),
  is_published: z.boolean().optional(),
});

// List topics (students see only published topics for APPROVED enrolled courses)
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const search = (req.query.search as string | undefined)?.trim();
    const publishedFilter = req.query.is_published as string | undefined;

    if (courseId) {
      const allowed = await canAccessCourse(req.user!, courseId);
      if (!allowed) {
        res.status(403).json({ error: 'Access denied to this course’s topics.' });
        return;
      }
    }

    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'STUDENT') {
      params.push(req.user!.userId);
      conditions.push(`EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = t.course_id AND e.student_id = $${params.length} AND e.status = 'APPROVED')`);
      conditions.push(`t.is_published = TRUE`);
    } else if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }

    if (courseId) {
      params.push(courseId);
      conditions.push(`t.course_id = $${params.length}`);
    }
    if (publishedFilter === 'true') conditions.push(`t.is_published = TRUE`);
    if (publishedFilter === 'false') conditions.push(`t.is_published = FALSE`);
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(t.title) LIKE LOWER($${params.length}) OR LOWER(t.module_group) LIKE LOWER($${params.length}) OR LOWER(t.description) LIKE LOWER($${params.length}))`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const isStudent = req.user!.role === 'STUDENT';
    let stuParam = '';
    if (isStudent) {
      params.push(req.user!.userId);
      stuParam = `$${params.length}`;
    }

    const result = await query(
      `SELECT t.*, c.code AS course_code, c.title AS course_title,
         (SELECT COUNT(*) FROM learning_materials m WHERE (m.topic_id = t.id OR (m.course_id = t.course_id AND (LOWER(m.topic) = LOWER(t.title) OR LOWER(m.topic) = LOWER(t.module_group)))) ${isStudent ? 'AND m.is_published = TRUE' : ''}) AS material_count,
         (SELECT COUNT(*) FROM questions q WHERE q.course_id = t.course_id AND (LOWER(q.topic) = LOWER(t.title) OR LOWER(q.topic) = LOWER(t.module_group))) AS question_count
         ${isStudent ? `, COALESCE((SELECT tc.status FROM topic_completions tc WHERE tc.topic_id = t.id AND tc.student_id = ${stuParam}), 'NOT_STARTED') AS completion_status, EXISTS (SELECT 1 FROM topic_completions tc WHERE tc.topic_id = t.id AND tc.student_id = ${stuParam} AND tc.status = 'COMPLETED') AS is_completed` : `, 'NOT_STARTED' AS completion_status, FALSE AS is_completed`}
       FROM topics t
       JOIN courses c ON c.id = t.course_id
       ${where}
       ORDER BY t.course_id ASC, t.topic_order ASC, t.id ASC`,
      params
    );

    res.json({
      topics: result.rows.map((r) => ({
        ...r,
        topic_order: Number(r.topic_order),
        material_count: Number(r.material_count || 0),
        question_count: Number(r.question_count || 0),
        is_completed: Boolean(r.is_completed),
      })),
    });
  })
);

router.post(
  '/',
  requireRole('INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const data = topicSchema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to add topics to this course.' });
      return;
    }

    let order = data.topic_order;
    if (order === undefined) {
      const maxRes = await query<{ max_ord: string }>(
        `SELECT COALESCE(MAX(topic_order), 0) AS max_ord FROM topics WHERE course_id = $1`,
        [data.course_id]
      );
      order = Number(maxRes.rows[0]?.max_ord || 0) + 1;
    }

    const result = await query(
      `INSERT INTO topics (course_id, module_group, title, description, topic_order, is_published)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        data.course_id,
        data.module_group.trim(),
        data.title.trim(),
        data.description || '',
        order,
        data.is_published ?? true,
      ]
    );

    await logInstructorActivity({
      instructorId: req.user!.userId,
      courseId: data.course_id,
      topicName: data.module_group.trim(),
      conceptName: data.title.trim(),
      activityType: 'TOPIC_CREATED',
      description: `Created topic "${data.title.trim()}" under module "${data.module_group.trim()}".`,
    });

    res.status(201).json({ topic: result.rows[0] });
  })
);

router.put(
  '/:id',
  requireRole('INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = await query('SELECT * FROM topics WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(existing.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to update this topic.' });
      return;
    }

    const data = topicSchema.partial().parse(req.body);
    const sets: string[] = [];
    const params: any[] = [];
    if (data.module_group !== undefined) {
      params.push(data.module_group.trim());
      sets.push(`module_group = $${params.length}`);
    }
    if (data.title !== undefined) {
      params.push(data.title.trim());
      sets.push(`title = $${params.length}`);
    }
    if (data.description !== undefined) {
      params.push(data.description);
      sets.push(`description = $${params.length}`);
    }
    if (data.topic_order !== undefined) {
      params.push(data.topic_order);
      sets.push(`topic_order = $${params.length}`);
    }
    if (data.is_published !== undefined) {
      params.push(data.is_published);
      sets.push(`is_published = $${params.length}`);
    }

    if (sets.length === 0) {
      res.status(400).json({ error: 'No fields provided to update.' });
      return;
    }

    params.push(id);
    const result = await query(
      `UPDATE topics SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );

    await logInstructorActivity({
      instructorId: req.user!.userId,
      courseId: Number(existing.rows[0].course_id),
      topicName: result.rows[0].module_group,
      conceptName: result.rows[0].title,
      activityType: 'TOPIC_UPDATED',
      description: `Updated topic "${result.rows[0].title}".`,
    });

    res.json({ topic: result.rows[0] });
  })
);

router.post(
  '/:id/publish',
  requireRole('INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = await query('SELECT * FROM topics WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(existing.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to publish/unpublish this topic.' });
      return;
    }

    const isPublished =
      req.body?.is_published !== undefined
        ? Boolean(req.body.is_published)
        : !Boolean(existing.rows[0].is_published);

    const result = await query(
      `UPDATE topics SET is_published = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, isPublished]
    );

    await logInstructorActivity({
      instructorId: req.user!.userId,
      courseId: Number(existing.rows[0].course_id),
      topicName: result.rows[0].module_group,
      conceptName: result.rows[0].title,
      activityType: isPublished ? 'TOPIC_PUBLISHED' : 'TOPIC_UNPUBLISHED',
      description: `${isPublished ? 'Published' : 'Unpublished'} topic "${result.rows[0].title}".`,
    });

    res.json({ topic: result.rows[0] });
  })
);

router.post(
  '/reorder',
  requireRole('INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      ordered_ids: z.array(z.coerce.number().int().positive()).min(1),
    });
    const { course_id, ordered_ids } = schema.parse(req.body);
    const allowed = await canManageCourse(req.user!, course_id);
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to reorder topics for this course.' });
      return;
    }

    await withTransaction(async (client) => {
      for (let i = 0; i < ordered_ids.length; i++) {
        await client.query(
          `UPDATE topics SET topic_order = $1, updated_at = NOW() WHERE id = $2 AND course_id = $3`,
          [i + 1, ordered_ids[i], course_id]
        );
      }
    });

    res.json({ reordered: true, count: ordered_ids.length });
  })
);

// Student: Set topic progress status (NOT_STARTED, IN_PROGRESS, COMPLETED)
router.post(
  '/:id/complete',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const tRes = await query('SELECT id, course_id, is_published FROM topics WHERE id = $1', [id]);
    if (tRes.rows.length === 0) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }
    const topic = tRes.rows[0];
    const allowed = await canAccessCourse(req.user!, Number(topic.course_id));
    if (!allowed || !topic.is_published) {
      res.status(403).json({ error: 'Access denied to this topic.' });
      return;
    }

    // Topic completion is driven automatically by viewing all materials in the topic.
    const countsRes = await query(
      `SELECT COUNT(*) AS total_cnt, COUNT(mv.id) AS viewed_cnt
       FROM learning_materials m
       LEFT JOIN material_views mv ON mv.material_id = m.id AND mv.student_id = $2
       WHERE m.topic_id = $1 AND m.is_published = TRUE`,
      [id, req.user!.userId]
    );
    const totalCnt = Number(countsRes.rows[0]?.total_cnt || 0);
    const viewedCnt = Number(countsRes.rows[0]?.viewed_cnt || 0);
    if (totalCnt > 0 && viewedCnt < totalCnt) {
      res.status(400).json({
        error: `Please view all ${totalCnt} learning materials in this topic to mark it finished (${viewedCnt}/${totalCnt} viewed).`,
      });
      return;
    }

    const status = totalCnt > 0 && viewedCnt >= totalCnt ? 'COMPLETED' : 'NOT_STARTED';
    if (status === 'COMPLETED') {
      await query(
        `INSERT INTO topic_completions (student_id, topic_id, status, completed_at)
         VALUES ($1, $2, 'COMPLETED', NOW())
         ON CONFLICT (student_id, topic_id)
         DO UPDATE SET status = 'COMPLETED', completed_at = NOW()`,
        [req.user!.userId, id]
      );
    }

    res.json({
      topic_id: id,
      status,
      is_completed: status === 'COMPLETED',
      viewed_count: viewedCnt,
      total_count: totalCnt,
    });
  })
);

router.delete(
  '/:id',
  requireRole('INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existing = await query('SELECT course_id, title, module_group FROM topics WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(existing.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to delete this topic.' });
      return;
    }
    await query('DELETE FROM topics WHERE id = $1', [id]);

    await logInstructorActivity({
      instructorId: req.user!.userId,
      courseId: Number(existing.rows[0].course_id),
      topicName: existing.rows[0].module_group,
      conceptName: existing.rows[0].title,
      activityType: 'TOPIC_DELETED',
      description: `Deleted topic "${existing.rows[0].title}".`,
    });

    res.json({ message: 'Topic deleted successfully.' });
  })
);

export default router;
