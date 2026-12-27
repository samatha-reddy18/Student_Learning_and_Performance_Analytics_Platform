import { Router } from 'express';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import {
  getStudentDashboardData,
  getStudentAcademicProgress,
  getInstructorDashboardData,
  getInstructorCourseStudents,
  getInstructorStudentPerformance,
  getInstructorReportsAnalytics,
  getAdminDashboardData,
  getAdminAnalyticsData,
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
  '/student/progress',
  requireRole('STUDENT'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await refreshStudentRecommendations(req.user!.userId);
    const data = await getStudentAcademicProgress(req.user!.userId);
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
  '/instructor/students',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const courseId = req.query.course_id ? Number(req.query.course_id) : undefined;
    const students = await getInstructorCourseStudents(
      req.user!.userId,
      req.user!.role === 'ADMIN',
      courseId
    );
    res.json({ students });
  })
);

router.get(
  '/instructor/student-performance',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const data = await getInstructorStudentPerformance(req.user!.userId, req.user!.role === 'ADMIN', {
      courseId: req.query.course_id ? Number(req.query.course_id) : undefined,
      studentId: req.query.student_id ? Number(req.query.student_id) : undefined,
      assessmentId: req.query.assessment_id ? Number(req.query.assessment_id) : undefined,
    });
    res.json(data);
  })
);

router.get(
  '/instructor/reports',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const fromDate = typeof req.query.from_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from_date)
      ? req.query.from_date
      : undefined;
    const toDate = typeof req.query.to_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to_date)
      ? req.query.to_date
      : undefined;

    const data = await getInstructorReportsAnalytics(req.user!.userId, req.user!.role === 'ADMIN', {
      courseId: req.query.course_id ? Number(req.query.course_id) : undefined,
      fromDate,
      toDate,
    });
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
  '/admin/analytics',
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const data = await getAdminAnalyticsData();
    res.json(data);
  })
);

router.get(
  '/ai-status',
  requireRole('INSTRUCTOR', 'ADMIN'),
  asyncHandler(async (_req, res) => {
    const activeProvider = env.geminiApiKey
      ? 'gemini'
      : 'builtin-nlp';

    res.json({
      activeProvider,
      geminiConfigured: Boolean(env.geminiApiKey),
      model: env.geminiApiKey
        ? env.geminiModel
        : 'EduPulse NLP Concept Extractor v1',
      requiresKey: false,
    });
  })
);

export default router;
