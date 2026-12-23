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

const router = Router();
router.use(authenticate);

// List learning materials across accessible courses
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const topic = (req.query.topic as string | undefined)?.trim();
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
      conditions.push(`EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = m.course_id AND e.student_id = $${params.length})`);
    } else if (req.user!.role === 'INSTRUCTOR') {
      params.push(req.user!.userId);
      conditions.push(`c.instructor_id = $${params.length}`);
    }

    if (courseId) {
      params.push(courseId);
      conditions.push(`m.course_id = $${params.length}`);
    }
    if (topic) {
      params.push(topic);
      conditions.push(`LOWER(m.topic) = LOWER($${params.length})`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(LOWER(m.title) LIKE LOWER($${params.length}) OR LOWER(m.topic) LIKE LOWER($${params.length}) OR LOWER(m.description) LIKE LOWER($${params.length}))`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT m.*, c.code AS course_code, c.title AS course_title, u.full_name AS uploaded_by_name
       FROM learning_materials m
       JOIN courses c ON c.id = m.course_id
       LEFT JOIN users u ON u.id = m.uploaded_by
       ${where}
       ORDER BY m.created_at DESC`,
      params
    );

    res.json({ materials: result.rows });
  })
);

// Upload file or create notes/link material
router.post(
  '/',
  requireRole('INSTRUCTOR', 'ADMIN'),
  uploadMaterial.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      course_id: z.coerce.number().int().positive(),
      title: z.string().min(2).max(200),
      topic: z.string().min(2).max(120),
      description: z.string().max(2000).optional(),
      material_type: z.enum(['PDF', 'TEXT', 'LINK', 'NOTES']).optional(),
      external_url: z.string().max(500).optional(),
      content_text: z.string().max(50000).optional(),
    });

    const data = schema.parse(req.body);
    const allowed = await canManageCourse(req.user!, data.course_id);
    if (!allowed) {
      res.status(403).json({ error: 'You are not authorized to add materials to this course.' });
      return;
    }

    let materialType = data.material_type || 'NOTES';
    let fileName: string | null = null;
    let filePath: string | null = null;
    let mimeType: string | null = null;
    let extractedContent = (data.content_text || '').trim();

    if (req.file) {
      fileName = req.file.originalname;
      filePath = req.file.path;
      mimeType = req.file.mimetype;
      const ext = path.extname(req.file.originalname).toLowerCase();
      materialType = ext === '.pdf' ? 'PDF' : 'TEXT';

      const parsed = await extractTextFromFile(req.file.path, req.file.mimetype);
      if (parsed) {
        extractedContent = extractedContent ? `${extractedContent}\n\n${parsed}` : parsed;
      }
    }

    const result = await query(
      `INSERT INTO learning_materials
         (course_id, uploaded_by, title, topic, description, material_type, file_name, file_path, mime_type, external_url, content_text)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.course_id,
        req.user!.userId,
        data.title.trim(),
        data.topic.trim(),
        data.description || '',
        materialType,
        fileName,
        filePath,
        mimeType,
        data.external_url || null,
        extractedContent,
      ]
    );

    res.status(201).json({ material: result.rows[0] });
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
    if (!allowed) {
      res.status(403).json({ error: 'Access denied. You must be enrolled in this course.' });
      return;
    }

    if (mat.file_path && fs.existsSync(mat.file_path)) {
      res.download(mat.file_path, mat.file_name || 'material');
      return;
    }

    // Return content_text as downloadable .txt if no binary file attached
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${String(mat.title).replace(/[^a-zA-Z0-9_-]/g, '_')}.txt"`
    );
    res.send(`${mat.title}\nTopic: ${mat.topic}\n\n${mat.description || ''}\n\n${mat.content_text || ''}`);
  })
);

router.delete(
  '/:id',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const matRes = await query('SELECT * FROM learning_materials WHERE id = $1', [id]);
    if (matRes.rows.length === 0) {
      res.status(404).json({ error: 'Material not found.' });
      return;
    }
    const allowed = await canManageCourse(req.user!, Number(matRes.rows[0].course_id));
    if (!allowed) {
      res.status(403).json({ error: 'Not authorized to delete this material.' });
      return;
    }

    if (matRes.rows[0].file_path && fs.existsSync(matRes.rows[0].file_path)) {
      try {
        fs.unlinkSync(matRes.rows[0].file_path);
      } catch {
        // Ignore cleanup error
      }
    }
    await query('DELETE FROM learning_materials WHERE id = $1', [id]);
    res.json({ message: 'Learning material deleted successfully.' });
  })
);

export default router;
