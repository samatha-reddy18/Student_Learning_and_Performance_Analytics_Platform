import { Request, Response, NextFunction } from 'express';
import { query } from '../config/db';
import { TokenPayload, UserRole, verifyToken } from '../utils/jwt';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : (req.query.token as string | undefined);

    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const decoded = verifyToken(token);
    const userRes = await query(
      `SELECT id, email, role, full_name, is_active FROM users WHERE id = $1`,
      [decoded.userId]
    );

    if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
      res.status(401).json({ error: 'User account is inactive or no longer exists.' });
      return;
    }

    const u = userRes.rows[0];
    req.user = {
      userId: Number(u.id),
      email: u.email,
      role: u.role as UserRole,
      fullName: u.full_name,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

export async function canAccessCourse(
  user: TokenPayload,
  courseId: number
): Promise<boolean> {
  if (user.role === 'ADMIN') return true;

  if (user.role === 'INSTRUCTOR') {
    const res = await query(
      `SELECT 1 FROM courses WHERE id = $1 AND instructor_id = $2`,
      [courseId, user.userId]
    );
    return res.rows.length > 0;
  }

  // STUDENT: STRICTLY approved enrolled courses only
  const res = await query(
    `SELECT 1 FROM enrollments WHERE course_id = $1 AND student_id = $2 AND status = 'APPROVED'`,
    [courseId, user.userId]
  );
  return res.rows.length > 0;
}

export async function canManageCourse(
  user: TokenPayload,
  courseId: number
): Promise<boolean> {
  // Strictly assigned INSTRUCTOR only (Admin manages courses/assignments/enrollments, NOT topics/materials/assessments)
  if (user.role !== 'INSTRUCTOR') return false;
  const res = await query(
    `SELECT 1 FROM courses WHERE id = $1 AND instructor_id = $2`,
    [courseId, user.userId]
  );
  return res.rows.length > 0;
}

export async function canViewCourseData(
  user: TokenPayload,
  courseId: number
): Promise<boolean> {
  if (user.role === 'ADMIN') return true;
  return canManageCourse(user, courseId);
}
