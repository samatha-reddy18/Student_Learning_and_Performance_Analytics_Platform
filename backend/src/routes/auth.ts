import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { query } from '../config/db';
import { signToken } from '../utils/jwt';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/emailService';
import { notifyAdmins } from '../services/notificationService';
import { env } from '../config/env';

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

    // Create account as active immediately — email verification requires
    // a verified sending domain which is not configured
    const result = await query(
      `INSERT INTO users (full_name, email, password_hash, role, department, roll_number, is_active, email_verified)
       VALUES ($1, $2, $3, 'STUDENT', $4, $5, TRUE, TRUE)
       RETURNING id, full_name, email, role, department, roll_number, is_active, created_at`,
      [
        data.full_name.trim(),
        email,
        hash,
        data.department || 'Computer Science',
        data.roll_number || null,
      ]
    );

    const user = result.rows[0];

    // Notify all admins that a new student has registered
    await notifyAdmins({
      type: 'NEW_STUDENT_REGISTERED',
      title: 'New Student Registered',
      message: `${data.full_name.trim()} (${email}) has created a student account.`,
      link: '/admin/students',
    });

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
      `SELECT id, full_name, email, role, department, roll_number, phone, qualification, avatar_url, is_active, created_at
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

// Update permitted profile fields (cannot change role, email, or student ID)
router.put(
  '/profile',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      full_name: z.string().min(2).max(120).optional(),
      department: z.string().max(120).optional(),
      phone: z.string().max(40).nullable().optional(),
      qualification: z.string().max(160).nullable().optional(),
      avatar_url: z.string().max(500).nullable().optional(),
    });
    const data = schema.parse(req.body);
    const sets: string[] = [];
    const params: any[] = [];
    if (data.full_name !== undefined) {
      params.push(data.full_name.trim());
      sets.push(`full_name = $${params.length}`);
    }
    if (data.department !== undefined) {
      params.push(data.department.trim());
      sets.push(`department = $${params.length}`);
    }
    if (data.phone !== undefined) {
      params.push(data.phone ? data.phone.trim() : null);
      sets.push(`phone = $${params.length}`);
    }
    if (data.qualification !== undefined) {
      params.push(data.qualification ? data.qualification.trim() : null);
      sets.push(`qualification = $${params.length}`);
    }
    if (data.avatar_url !== undefined) {
      const cleanUrl = data.avatar_url ? data.avatar_url.trim() : null;
      if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
        res.status(400).json({ error: 'Profile picture URL must start with http:// or https://' });
        return;
      }
      params.push(cleanUrl);
      sets.push(`avatar_url = $${params.length}`);
    }
    if (sets.length === 0) {
      res.status(400).json({ error: 'No fields provided to update.' });
      return;
    }
    params.push(req.user!.userId);
    const result = await query(
      `UPDATE users SET ${sets.join(', ')}, updated_at = NOW()
       WHERE id = $${params.length}
       RETURNING id, full_name, email, role, department, roll_number, phone, qualification, avatar_url, is_active, created_at`,
      params
    );
    res.json({ user: result.rows[0] });
  })
);

// Change password (authenticated — requires current password)
router.put(
  '/password',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      current_password: z.string().min(1),
      new_password: z.string().min(8, 'Password must contain at least 8 characters.').max(100),
    });
    const data = schema.parse(req.body);
    const userRes = await query('SELECT password_hash FROM users WHERE id = $1', [req.user!.userId]);
    if (userRes.rows.length === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const ok = await bcrypt.compare(data.current_password, userRes.rows[0].password_hash);
    if (!ok) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = await bcrypt.hash(data.new_password, 10);
    await query('UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1', [
      req.user!.userId,
      newHash,
    ]);
    res.json({ message: 'Password updated successfully.' });
  })
);

// Forgot password — generates a reset token (valid 1 hour)
// In production wire this to an email provider; for now the token is returned in the response
// so the admin/instructor can retrieve it from the API or logs.
router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const schema = z.object({ email: z.string().email() });
    const { email } = schema.parse(req.body);
    const lowerEmail = email.toLowerCase().trim();

    const userRes = await query('SELECT id, full_name, is_active FROM users WHERE email = $1', [lowerEmail]);

    // Always return 200 so we don't reveal whether an email exists
    if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
      res.json({ message: 'If that email is registered, a reset link has been sent.' });
      return;
    }

    const user = userRes.rows[0];
    const token = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Invalidate any existing unused tokens for this user
    await query('UPDATE password_reset_tokens SET used = TRUE WHERE user_id = $1 AND used = FALSE', [user.id]);

    await query(
      'INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    // Try sending the real email
    const emailSent = await sendPasswordResetEmail(lowerEmail, user.full_name, token);

    if (emailSent) {
      // Email sent successfully — do NOT expose the token
      res.json({ message: 'A password reset link has been sent to your email address.' });
    } else {
      // No SMTP configured — return token in response for demo mode
      res.json({
        message: 'If that email is registered, a reset link has been sent.',
        reset_token: token,
      });
    }
  })
);

// Reset password — validates token and sets new password
router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      token: z.string().min(1),
      new_password: z.string().min(6).max(100),
    });
    const { token, new_password } = schema.parse(req.body);

    const tokenRes = await query(
      `SELECT prt.id, prt.user_id, prt.expires_at, prt.used
       FROM password_reset_tokens prt
       WHERE prt.token = $1`,
      [token]
    );

    if (tokenRes.rows.length === 0) {
      res.status(400).json({ error: 'Invalid or expired reset link. Please request a new one.' });
      return;
    }

    const tokenRow = tokenRes.rows[0];

    if (tokenRow.used) {
      res.status(400).json({ error: 'This reset link has already been used. Please request a new one.' });
      return;
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      res.status(400).json({ error: 'This reset link has expired. Please request a new one.' });
      return;
    }

    const newHash = await bcrypt.hash(new_password, 10);
    await query('UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1', [tokenRow.user_id, newHash]);
    await query('UPDATE password_reset_tokens SET used = TRUE WHERE id = $1', [tokenRow.id]);

    res.json({ message: 'Password reset successfully. You can now log in with your new password.' });
  })
);

// Verify email address (called from the link in the verification email)
router.get(
  '/verify-email',
  asyncHandler(async (req, res) => {
    const token = (req.query.token as string || '').trim();
    if (!token) {
      res.status(400).json({ error: 'Missing verification token.' });
      return;
    }

    const tokenRes = await query(
      `SELECT id, user_id, expires_at, used FROM email_verification_tokens WHERE token = $1`,
      [token]
    );

    if (tokenRes.rows.length === 0) {
      res.status(400).json({ error: 'Invalid verification link.' });
      return;
    }

    const row = tokenRes.rows[0];

    if (row.used) {
      res.status(400).json({ error: 'This verification link has already been used. Please log in.' });
      return;
    }

    if (new Date(row.expires_at) < new Date()) {
      res.status(400).json({ error: 'This verification link has expired. Please register again.' });
      return;
    }

    // Activate account and mark email as verified
    await query(
      'UPDATE users SET is_active = TRUE, email_verified = TRUE, updated_at = NOW() WHERE id = $1',
      [row.user_id]
    );
    await query('UPDATE email_verification_tokens SET used = TRUE WHERE id = $1', [row.id]);

    res.json({ message: 'Email verified successfully! You can now log in.' });
  })
);

// Resend verification email
router.post(
  '/resend-verification',
  asyncHandler(async (req, res) => {
    const schema = z.object({ email: z.string().email() });
    const { email } = schema.parse(req.body);
    const lowerEmail = email.toLowerCase().trim();

    const userRes = await query(
      'SELECT id, full_name, is_active, email_verified FROM users WHERE email = $1',
      [lowerEmail]
    );

    if (userRes.rows.length === 0) {
      res.json({ message: 'If that email is registered and unverified, a new link has been sent.' });
      return;
    }

    const user = userRes.rows[0];
    if (user.is_active || user.email_verified) {
      res.json({ message: 'This account is already verified. Please log in.' });
      return;
    }

    // Invalidate old tokens
    await query(
      'UPDATE email_verification_tokens SET used = TRUE WHERE user_id = $1 AND used = FALSE',
      [user.id]
    );

    const verifyToken = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await query(
      'INSERT INTO email_verification_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, verifyToken, expiresAt]
    );
    await sendVerificationEmail(lowerEmail, user.full_name, verifyToken);

    res.json({ message: 'A new verification link has been sent to your email.' });
  })
);

export default router;
