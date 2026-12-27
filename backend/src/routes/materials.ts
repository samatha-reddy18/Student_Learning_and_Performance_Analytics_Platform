import fs from 'fs';
import path from 'path';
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
import { uploadMaterial } from '../middleware/upload';
import { asyncHandler } from '../middleware/errorHandler';
import { extractTextFromFile } from '../services/materialParser';
import { logInstructorActivity, notifyEnrolledStudents } from '../services/notificationService';

const router = Router();
router.use(authenticate);

const MATERIAL_TYPES = ['PDF', 'DOC', 'PPT', 'IMAGE', 'VIDEO', 'LINK', 'NOTES', 'PRACTICE', 'TEXT'] as const;

function detectTypeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return 'PDF';
  if (['.doc', '.docx'].includes(ext)) return 'DOC';
  if (['.ppt', '.pptx'].includes(ext)) return 'PPT';
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return 'IMAGE';
  return 'TEXT';
}

// List learning materials across accessible courses (approved enrollment required for students)
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const topicId = req.query.topic_id ? Number(req.query.topic_id) : undefined;
    const topic = (req.query.topic as string | undefined)?.trim();
    const materialType = (req.query.material_type as string | undefined)?.toUpperCase();
    const search = (req.query.search as string | undefined)?.trim();

    if (courseId) {
      const allowed = await canAccessCourse(req.user!, courseId);
      if (!allowed) {
        res.status(403).json({ error: 'Access denied to this course’s learning materials.' });
        return;
      }
    }

    const params: any[] = [];
    const conditions: string[] = [];

    if (req.user!.role === 'STUDENT') {
      params.push(req.user!.userId);
      conditions.push(`EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = m.course_id AND e.student_id = $${params.length} AND e.status = 'APPROVED')`);
      conditions.push(`m.is_published = TRUE`);
    } else if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }

    if (courseId) {
      params.push(courseId);
      conditions.push(`m.course_id = $${params.length}`);
    }
    if (topicId) {
      params.push(topicId);
      conditions.push(`m.topic_id = $${params.length}`);
    }
    if (topic) {
      params.push(topic);
      conditions.push(`(LOWER(m.topic) = LOWER($${params.length}) OR LOWER(m.concept) = LOWER($${params.length}))`);
    }
    if (materialType && MATERIAL_TYPES.includes(materialType as any)) {
      params.push(materialType);
      conditions.push(`m.material_type = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(m.title) LIKE LOWER($${params.length}) OR LOWER(m.topic) LIKE LOWER($${params.length}) OR LOWER(COALESCE(m.concept, '')) LIKE LOWER($${params.length}) OR LOWER(m.description) LIKE LOWER($${params.length}))`
      );
    }

    const isStudent = req.user!.role === 'STUDENT';
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT m.*, c.code AS course_code, c.title AS course_title,
              t.module_group AS topic_module_group,
              u.full_name AS uploaded_by_name
              ${isStudent ? `, EXISTS (SELECT 1 FROM material_views mv WHERE mv.material_id = m.id AND mv.student_id = $1) AS is_viewed` : `, FALSE AS is_viewed`}
       FROM learning_materials m
       JOIN courses c ON c.id = m.course_id
       LEFT JOIN topics t ON t.id = m.topic_id
       LEFT JOIN users u ON u.id = m.uploaded_by
       ${where}
       ORDER BY m.created_at DESC, m.id DESC`,
      params
    );

    res.json({ materials: result.rows });
  })
);

// Upload file or create notes/video/link/practice material (no admin approval needed!)
router.post(
  '/',
  requireRole('INSTRUCTOR'),
  uploadMaterial.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      topic_id: z.coerce.number().int().positive().nullable().optional(),
      title: z.string().min(2).max(200),
      topic: z.string().min(2).max(160),
      concept: z.string().max(200).optional(),
      description: z.string().max(2000).optional(),
      material_type: z.enum(MATERIAL_TYPES).optional(),
      external_url: z.string().max(500).optional(),
      content_text: z.string().max(50000).optional(),
      is_published: z.union([z.boolean(), z.string()]).optional(),
    });

    const data = schema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'You are not authorized to add materials to this course.' });
      return;
    }

    let materialType: string = data.material_type || 'NOTES';
    let fileName: string | null = null;
    let filePath: string | null = null;
    let mimeType: string | null = null;
    let extractedContent = (data.content_text || '').trim();
    const isPublished =
      data.is_published === undefined
        ? true
        : typeof data.is_published === 'boolean'
        ? data.is_published
        : data.is_published !== 'false';

    if (req.file) {
      fileName = req.file.originalname;
      filePath = req.file.path;
      mimeType = req.file.mimetype;
      if (!data.material_type) {
        materialType = detectTypeFromExt(req.file.originalname);
      }

      const parsed = await extractTextFromFile(req.file.path, req.file.mimetype);
      if (parsed) {
        extractedContent = extractedContent ? `${extractedContent}\n\n${parsed}` : parsed;
      }
    }

    const conceptVal = (data.concept || data.topic).trim();
    const result = await query(
      `INSERT INTO learning_materials
         (course_id, topic_id, uploaded_by, title, topic, concept, description, material_type, file_name, file_path, mime_type, external_url, content_text, is_published)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        data.course_id,
        data.topic_id ?? null,
        req.user!.userId,
        data.title.trim(),
        data.topic.trim(),
        conceptVal,
        data.description || '',
        materialType,
        fileName,
        filePath,
        mimeType,
        data.external_url?.trim() || null,
        extractedContent,
        isPublished,
      ]
    );

    const courseRes = await query<{ code: string; title: string }>(
      `SELECT code, title FROM courses WHERE id = $1`,
      [data.course_id]
    );
    const courseLabel = courseRes.rows[0] ? `${courseRes.rows[0].code}` : 'Course';

    await logInstructorActivity({
      instructorId: req.user!.userId,
      courseId: data.course_id,
      topicName: data.topic.trim(),
      conceptName: conceptVal,
      activityType: 'MATERIAL_UPLOADED',
      description: `Uploaded ${materialType} material "${data.title.trim()}" (${isPublished ? 'published' : 'draft'}) under ${data.topic.trim()} → ${conceptVal}.`,
    });

    if (isPublished) {
      await notifyEnrolledStudents(data.course_id, {
        type: 'NEW_MATERIAL',
        title: `New Material in ${courseLabel}`,
        message: `${req.user!.fullName} published "${data.title.trim()}" under ${data.topic.trim()}.`,
        link: `/student/materials?course_id=${data.course_id}&topic=${encodeURIComponent(data.topic.trim())}`,
      });
    }

    res.status(201).json({ material: result.rows[0] });
  })
);

// Update learning material
router.put(
  '/:id',
  requireRole('INSTRUCTOR'),
  uploadMaterial.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const existingRes = await query('SELECT * FROM learning_materials WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      res.status(404).json({ error: 'Learning material not found.' });
      return;
    }
    const existing = existingRes.rows[0];
    const allowed = await canManageCourse(req.user!, Number(existing.course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to edit this material.' });
      return;
    }

    const schema = z.object({
      title: z.string().min(2).max(200).optional(),
      topic: z.string().min(2).max(160).optional(),
      concept: z.string().max(200).optional(),
      topic_id: z.coerce.number().int().positive().nullable().optional(),
      description: z.string().max(2000).optional(),
      material_type: z.enum(MATERIAL_TYPES).optional(),
      external_url: z.string().max(500).nullable().optional(),
      content_text: z.string().max(50000).optional(),
      is_published: z.union([z.boolean(), z.string()]).optional(),
    });
    const data = schema.parse(req.body);

    const sets: string[] = [];
    const params: any[] = [];
    let newlyPublished = false;

    if (data.title !== undefined) {
      params.push(data.title.trim());
      sets.push(`title = $${params.length}`);
    }
    if (data.topic !== undefined) {
      params.push(data.topic.trim());
      sets.push(`topic = $${params.length}`);
    }
    if (data.concept !== undefined) {
      params.push(data.concept.trim());
      sets.push(`concept = $${params.length}`);
    }
    if (data.topic_id !== undefined) {
      params.push(data.topic_id);
      sets.push(`topic_id = $${params.length}`);
    }
    if (data.description !== undefined) {
      params.push(data.description);
      sets.push(`description = $${params.length}`);
    }
    if (data.material_type !== undefined) {
      params.push(data.material_type);
      sets.push(`material_type = $${params.length}`);
    }
    if (data.external_url !== undefined) {
      params.push(data.external_url ? data.external_url.trim() : null);
      sets.push(`external_url = $${params.length}`);
    }
    if (data.content_text !== undefined) {
      params.push(data.content_text);
      sets.push(`content_text = $${params.length}`);
    }
    if (data.is_published !== undefined) {
      const pub = typeof data.is_published === 'boolean' ? data.is_published : data.is_published !== 'false';
      if (pub && !existing.is_published) newlyPublished = true;
      params.push(pub);
      sets.push(`is_published = $${params.length}`);
    }
    if (req.file) {
      params.push(req.file.originalname);
      sets.push(`file_name = $${params.length}`);
      params.push(req.file.path);
      sets.push(`file_path = $${params.length}`);
      params.push(req.file.mimetype);
      sets.push(`mime_type = $${params.length}`);
    }

    if (sets.length === 0) {
      res.status(400).json({ error: 'No fields provided to update.' });
      return;
    }

    params.push(id);
    const result = await query(
      `UPDATE learning_materials SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );
    const updated = result.rows[0];

    await logInstructorActivity({
      instructorId: req.user!.userId,
      courseId: Number(existing.course_id),
      topicName: updated.topic,
      conceptName: updated.concept || updated.topic,
      activityType: newlyPublished ? 'MATERIAL_PUBLISHED' : 'MATERIAL_UPDATED',
      description: `${newlyPublished ? 'Published' : 'Updated'} material "${updated.title}".`,
    });

    if (newlyPublished) {
      const courseRes = await query<{ code: string }>(`SELECT code FROM courses WHERE id = $1`, [existing.course_id]);
      const courseCode = courseRes.rows[0]?.code || 'Course';
      await notifyEnrolledStudents(Number(existing.course_id), {
        type: 'NEW_MATERIAL',
        title: `New Material in ${courseCode}`,
        message: `${req.user!.fullName} published "${updated.title}" under ${updated.topic}.`,
        link: `/student/materials?course_id=${existing.course_id}&topic=${encodeURIComponent(updated.topic)}`,
      });
    }

    res.json({ material: updated });
  })
);

// Record a student viewing a learning material -> automatically updates topic & course progress!
router.post(
  '/:id/view-track',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const materialId = Number(req.params.id);
    const studentId = req.user!.userId;

    const matRes = await query(
      `SELECT id, course_id, topic_id, is_published FROM learning_materials WHERE id = $1`,
      [materialId]
    );
    if (matRes.rows.length === 0) {
      res.status(404).json({ error: 'Learning material not found.' });
      return;
    }
    const mat = matRes.rows[0];
    const allowed = await canAccessCourse(req.user!, Number(mat.course_id));
    if (!allowed || !mat.is_published) {
      res.status(403).json({ error: 'Access denied to this material.' });
      return;
    }

    await query(
      `INSERT INTO material_views (student_id, material_id, viewed_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (student_id, material_id) DO NOTHING`,
      [studentId, materialId]
    );

    let topicStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' = 'NOT_STARTED';
    let viewedCount = 0;
    let totalCount = 0;

    if (mat.topic_id) {
      const countsRes = await query(
        `SELECT
           COUNT(*) AS total_cnt,
           COUNT(mv.id) AS viewed_cnt
         FROM learning_materials m
         LEFT JOIN material_views mv ON mv.material_id = m.id AND mv.student_id = $2
         WHERE m.topic_id = $1 AND m.is_published = TRUE`,
        [mat.topic_id, studentId]
      );
      totalCount = Number(countsRes.rows[0]?.total_cnt || 0);
      viewedCount = Number(countsRes.rows[0]?.viewed_cnt || 0);

      if (totalCount > 0 && viewedCount >= totalCount) {
        topicStatus = 'COMPLETED';
      } else if (viewedCount > 0) {
        topicStatus = 'IN_PROGRESS';
      }

      if (topicStatus === 'NOT_STARTED') {
        await query(`DELETE FROM topic_completions WHERE student_id = $1 AND topic_id = $2`, [
          studentId,
          mat.topic_id,
        ]);
      } else {
        await query(
          `INSERT INTO topic_completions (student_id, topic_id, status, completed_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (student_id, topic_id)
           DO UPDATE SET status = EXCLUDED.status, completed_at = NOW()`,
          [studentId, mat.topic_id, topicStatus]
        );
      }
    }

    const courseProgRes = await query(
      `SELECT
         (SELECT COUNT(*) FROM topics t WHERE t.course_id = $1 AND t.is_published = TRUE) AS total_topics,
         (SELECT COUNT(*) FROM topic_completions tc
            JOIN topics t ON t.id = tc.topic_id
            WHERE t.course_id = $1 AND t.is_published = TRUE AND tc.student_id = $2 AND tc.status = 'COMPLETED') AS completed_topics`,
      [mat.course_id, studentId]
    );
    const totalTopics = Number(courseProgRes.rows[0]?.total_topics || 0);
    const completedTopics = Number(courseProgRes.rows[0]?.completed_topics || 0);

    res.json({
      viewed: true,
      material_id: materialId,
      topic_id: mat.topic_id ? Number(mat.topic_id) : null,
      topic_status: topicStatus,
      viewed_count: viewedCount,
      total_count: totalCount,
      total_topics: totalTopics,
      completed_topics: completedTopics,
      course_progress_pct: totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0,
    });
  })
);

// Inline viewer endpoint (opens PDFs directly in browser PDF viewer & previews images!)
router.get(
  '/:id/view',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const matRes = await query('SELECT * FROM learning_materials WHERE id = $1', [id]);
    if (matRes.rows.length === 0) {
      res.status(404).json({ error: 'Learning material not found.' });
      return;
    }
    const mat = matRes.rows[0];
    const allowed = await canAccessCourse(req.user!, Number(mat.course_id));
    if (!allowed || (req.user!.role === 'STUDENT' && !mat.is_published)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    if (mat.file_path && fs.existsSync(mat.file_path)) {
      if (mat.mime_type) res.setHeader('Content-Type', mat.mime_type);
      res.setHeader('Content-Disposition', `inline; filename="${mat.file_name || 'material'}"`);
      res.sendFile(path.resolve(mat.file_path));
      return;
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(mat.content_text || mat.description || '');
  })
);

// Download material file (enrollment-protected)
router.get(
  '/:id/download',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const matRes = await query('SELECT * FROM learning_materials WHERE id = $1', [id]);
    if (matRes.rows.length === 0) {
      res.status(404).json({ error: 'Learning material not found.' });
      return;
    }

    const mat = matRes.rows[0];
    const allowed = await canAccessCourse(req.user!, Number(mat.course_id));
    if (!allowed || (req.user!.role === 'STUDENT' && !mat.is_published)) {
      res.status(403).json({ error: 'Access denied. You must be enrolled in this course.' });
      return;
    }

    if (mat.file_path && fs.existsSync(mat.file_path)) {
      res.download(mat.file_path, mat.file_name || 'material');
      return;
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${String(mat.title).replace(/[^a-zA-Z0-9_-]/g, '_')}.txt"`
    );
    res.send(
      `${mat.title}\nType: ${mat.material_type}\nTopic: ${mat.topic}\nConcept: ${mat.concept || mat.topic}\n${mat.external_url ? `URL: ${mat.external_url}\n` : ''}\n${mat.description || ''}\n\n${mat.content_text || ''}`
    );
  })
);

router.delete(
  '/:id',
  requireRole('INSTRUCTOR'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const matRes = await query('SELECT * FROM learning_materials WHERE id = $1', [id]);
    if (matRes.rows.length === 0) {
      res.status(404).json({ error: 'Material not found.' });
      return;
    }
    const mat = matRes.rows[0];
    const allowed = await canManageCourse(req.user!, Number(mat.course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to delete this material.' });
      return;
    }

    if (mat.file_path && fs.existsSync(mat.file_path)) {
      try {
        fs.unlinkSync(mat.file_path);
      } catch {
        // Ignore cleanup error
      }
    }
    await query('DELETE FROM learning_materials WHERE id = $1', [id]);

    await logInstructorActivity({
      instructorId: req.user!.userId,
      courseId: Number(mat.course_id),
      topicName: mat.topic,
      conceptName: mat.concept || mat.topic,
      activityType: 'MATERIAL_DELETED',
      description: `Deleted material "${mat.title}".`,
    });

    res.json({ message: 'Learning material deleted successfully.' });
  })
);

export default router;
