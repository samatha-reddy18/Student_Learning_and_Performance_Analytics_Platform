import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db';
import { signToken } from '../utils/jwt';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

const registerSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: z.string().min(6).max(100),
  department: z.string().max(120).optional(),
  roll_number: z.string().max(50).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();
    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const hash = await bcrypt.hash(data.password, 10);
    // Self-registration strictly creates STUDENT role (RBAC security)
    const result = await query(
      `INSERT INTO users (full_name, email, password_hash, role, department, roll_number)
       VALUES ($1, $2, $3, 'STUDENT', $4, $5)
       RETURNING id, full_name, email, role, department, roll_number, is_active, created_at`,
      [data.full_name.trim(), email, hash, data.department || 'Computer Science', data.roll_number || null]
    );

    const user = result.rows[0];
    const token = signToken({
      userId: Number(user.id),
      email: user.email,
      role: user.role,
      fullName: user.full_name,
    });

    res.status(201).json({ token, user });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();

    const result = await query(
      `SELECT id, full_name, email, password_hash, role, department, roll_number, is_active, created_at
       FROM users WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = result.rows[0];
    if (!user.is_active) {
      res.status(403).json({ error: 'Your account has been deactivated. Contact an administrator.' });
      return;
    }

    const valid = await bcrypt.compare(data.password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({
      userId: Number(user.id),
      email: user.email,
      role: user.role,
      fullName: user.full_name,
    });

    const { password_hash: _, ...safeUser } = user;
    res.json({ token, user: safeUser });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const result = await query(
      `SELECT id, full_name, email, role, department, roll_number, is_active, created_at
       FROM users WHERE id = $1`,
      [req.user!.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: result.rows[0] });
  })
);

export default router;
