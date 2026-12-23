import { Router } from 'express';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import {
  getStudentDashboardData,
  getInstructorDashboardData,
  getAdminDashboardData,
} from '../services/analyticsService';
import {
  getStudentRecommendations,
  refreshStudentRecommendations,
} from '../services/recommendationService';
import { env } from '../config/env';

const router = Router();
router.use(authenticate);

router.get(
  '/student/dashboard',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await refreshStudentRecommendations(req.user!.userId);
    const data = await getStudentDashboardData(req.user!.userId);
    res.json(data);
  })
);

router.get(
  '/student/recommendations',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const includeResolved = req.query.include_resolved === 'true';
    await refreshStudentRecommendations(req.user!.userId);
    const recommendations = await getStudentRecommendations(req.user!.userId, includeResolved);
    res.json({ recommendations });
  })
);

router.get(
  '/instructor/dashboard',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const data = await getInstructorDashboardData(
      req.user!.userId,
      req.user!.role === 'ADMIN',
      courseId
    );
    res.json(data);
  })
);

router.get(
  '/admin/dashboard',
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const data = await getAdminDashboardData();
    res.json(data);
  })
);

router.get(
  '/ai-status',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (_req, res) => {
    const activeProvider = env.geminiApiKey
      ? 'gemini'
      : env.openaiApiKey
      ? 'openai'
      : 'builtin-nlp';

    res.json({
      activeProvider,
      geminiConfigured: Boolean(env.geminiApiKey),
      openaiConfigured: Boolean(env.openaiApiKey),
      model: env.geminiApiKey
        ? env.geminiModel
        : env.openaiApiKey
        ? env.openaiModel
        : 'EduPulse NLP Concept Extractor v1',
      requiresKey: false,
    });
  })
);

export default router;
