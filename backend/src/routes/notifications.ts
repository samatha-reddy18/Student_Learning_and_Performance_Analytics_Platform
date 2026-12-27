import { Router } from 'express';
import { query } from '../config/db';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate);

// List current user's notifications + unread count
router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.userId;
    const listRes = await query(
      `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 30`,
      [userId]
    );
    const unreadRes = await query<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = $1 AND is_read = FALSE`,
      [userId]
    );
    res.json({
      notifications: listRes.rows,
      unreadCount: Number(unreadRes.rows[0]?.cnt || 0),
    });
  })
);

router.post(
  '/:id/read',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    await query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`,
      [id, req.user!.userId]
    );
    res.json({ ok: true });
  })
);

router.post(
  '/read-all',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
      [req.user!.userId]
    );
    res.json({ ok: true });
  })
);

export default router;
