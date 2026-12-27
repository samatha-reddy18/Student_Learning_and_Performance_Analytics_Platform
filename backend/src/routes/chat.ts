import path from 'path';
import fs from 'fs';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { uploadChatFile, getMessageType } from '../middleware/uploadChat';
import { emitNewMessage, emitConversationUpdate, emitUnreadBadge, isUserOnline } from '../socket/chatSocket';
import { env } from '../config/env';

const router = Router();
router.use(authenticate);

// ─────────────────────────────────────────────
// HELPER: verify user is a participant
// ─────────────────────────────────────────────
async function assertParticipant(conversationId: number, userId: number) {
  const r = await query(
    `SELECT 1 FROM conversation_participants WHERE conversation_id=$1 AND user_id=$2`,
    [conversationId, userId]
  );
  if (r.rows.length === 0) throw Object.assign(new Error('Not a participant in this conversation.'), { status: 403 });
}

// ─────────────────────────────────────────────
// HELPER: get other participant ids
// ─────────────────────────────────────────────
async function getParticipantIds(conversationId: number): Promise<number[]> {
  const r = await query(
    `SELECT user_id FROM conversation_participants WHERE conversation_id=$1`,
    [conversationId]
  );
  return r.rows.map((x: any) => Number(x.user_id));
}

// ─────────────────────────────────────────────
// HELPER: check if student can message instructor
// ─────────────────────────────────────────────
async function studentCanMessageInstructor(studentId: number, instructorId: number): Promise<boolean> {
  const r = await query(
    `SELECT 1 FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     WHERE e.student_id = $1 AND c.instructor_id = $2 AND e.status = 'APPROVED'
     LIMIT 1`,
    [studentId, instructorId]
  );
  return r.rows.length > 0;
}

// ─────────────────────────────────────────────
// GET /chat/conversations — list my conversations
// ─────────────────────────────────────────────
router.get(
  '/conversations',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.userId;

    const result = await query(
      `SELECT
         c.id AS conversation_id,
         c.conversation_type,
         c.updated_at,
         -- other participant
         ou.id AS other_user_id,
         ou.full_name AS other_name,
         ou.role AS other_role,
         ou.avatar_url AS other_avatar,
         -- last message
         lm.message_text AS last_text,
         lm.message_type AS last_type,
         lm.attachment_name AS last_attachment,
         lm.created_at AS last_at,
         lm.sender_id AS last_sender_id,
         -- unread count
         (SELECT COUNT(*) FROM messages m2
          WHERE m2.conversation_id = c.id
            AND m2.sender_id <> $1
            AND m2.is_deleted = FALSE
            AND (cp.last_read_at IS NULL OR m2.created_at > cp.last_read_at)) AS unread_count
       FROM conversations c
       JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = $1
       JOIN conversation_participants cp2 ON cp2.conversation_id = c.id AND cp2.user_id <> $1
       JOIN users ou ON ou.id = cp2.user_id
       LEFT JOIN LATERAL (
         SELECT message_text, message_type, attachment_name, created_at, sender_id
         FROM messages
         WHERE conversation_id = c.id AND is_deleted = FALSE
         ORDER BY created_at DESC, id DESC
         LIMIT 1
       ) lm ON TRUE
       ORDER BY COALESCE(lm.created_at, c.created_at) DESC`,
      [userId]
    );

    res.json({
      conversations: result.rows.map((r: any) => ({
        conversation_id: Number(r.conversation_id),
        conversation_type: r.conversation_type,
        updated_at: r.updated_at,
        other_user: {
          id: Number(r.other_user_id),
          full_name: r.other_name,
          role: r.other_role,
          avatar_url: r.other_avatar,
          is_online: isUserOnline(Number(r.other_user_id)),
        },
        last_message: r.last_at ? {
          text: r.last_text,
          type: r.last_type,
          attachment_name: r.last_attachment,
          created_at: r.last_at,
          is_mine: Number(r.last_sender_id) === userId,
        } : null,
        unread_count: Number(r.unread_count || 0),
      })),
    });
  })
);

// ─────────────────────────────────────────────
// POST /chat/conversations — start or get existing conversation
// ─────────────────────────────────────────────
router.post(
  '/conversations',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({ target_user_id: z.number().int().positive() });
    const { target_user_id } = schema.parse(req.body);
    const myId = req.user!.userId;
    const myRole = req.user!.role;

    if (target_user_id === myId) {
      res.status(400).json({ error: 'Cannot message yourself.' });
      return;
    }

    // Fetch target user
    const targetRes = await query(
      `SELECT id, full_name, role, is_active FROM users WHERE id=$1`,
      [target_user_id]
    );
    if (targetRes.rows.length === 0 || !targetRes.rows[0].is_active) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const targetRole = targetRes.rows[0].role as string;

    // ── Permission matrix ──
    const allowed = await (async () => {
      // Admin can talk to anyone
      if (myRole === 'ADMIN') return true;
      // Instructor ↔ Admin
      if (myRole === 'INSTRUCTOR' && targetRole === 'ADMIN') return true;
      if (myRole === 'INSTRUCTOR' && targetRole === 'INSTRUCTOR') return false;
      // Instructor ↔ Student (must have shared course)
      if (myRole === 'INSTRUCTOR' && targetRole === 'STUDENT') {
        return studentCanMessageInstructor(target_user_id, myId);
      }
      // Student ↔ Admin (help & support — always allowed)
      if (myRole === 'STUDENT' && targetRole === 'ADMIN') return true;
      // Student ↔ Instructor (must be enrolled in instructor's course)
      if (myRole === 'STUDENT' && targetRole === 'INSTRUCTOR') {
        return studentCanMessageInstructor(myId, target_user_id);
      }
      // Student ↔ Student — not allowed
      return false;
    })();

    if (!allowed) {
      res.status(403).json({
        error: myRole === 'STUDENT' && targetRole === 'INSTRUCTOR'
          ? 'You can only message instructors whose courses you are enrolled in.'
          : 'You are not authorized to message this user.',
      });
      return;
    }

    // Check existing conversation between the two
    const existing = await query(
      `SELECT cp1.conversation_id FROM conversation_participants cp1
       JOIN conversation_participants cp2 ON cp2.conversation_id = cp1.conversation_id
       WHERE cp1.user_id = $1 AND cp2.user_id = $2
       LIMIT 1`,
      [myId, target_user_id]
    );

    if (existing.rows.length > 0) {
      res.json({ conversation_id: Number(existing.rows[0].conversation_id), existed: true });
      return;
    }

    // Create new conversation
    const convType = (myRole === 'STUDENT' && targetRole === 'ADMIN') ? 'SUPPORT' : 'DIRECT';
    const convRes = await query(
      `INSERT INTO conversations (conversation_type) VALUES ($1) RETURNING id`,
      [convType]
    );
    const convId = Number(convRes.rows[0].id);
    await query(
      `INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1,$2),($1,$3)`,
      [convId, myId, target_user_id]
    );

    res.status(201).json({ conversation_id: convId, existed: false });
  })
);

// ─────────────────────────────────────────────
// GET /chat/conversations/:id/messages
// ─────────────────────────────────────────────
router.get(
  '/conversations/:id/messages',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const convId = Number(req.params.id);
    const userId = req.user!.userId;
    await assertParticipant(convId, userId);

    const before = req.query.before ? new Date(req.query.before as string) : null;
    const limit = Math.min(Number(req.query.limit || 50), 100);

    const params: any[] = [convId, limit];
    const beforeClause = before ? `AND m.created_at < $3` : '';
    if (before) params.push(before);

    const result = await query(
      `SELECT
         m.id, m.conversation_id, m.sender_id, m.message_type,
         m.message_text, m.attachment_url, m.attachment_name,
         m.attachment_type, m.attachment_size, m.reply_to_id,
         m.is_deleted, m.created_at,
         u.full_name AS sender_name, u.avatar_url AS sender_avatar, u.role AS sender_role,
         -- reply preview
         rm.message_text AS reply_text, rm.sender_id AS reply_sender_id,
         ru.full_name AS reply_sender_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       LEFT JOIN messages rm ON rm.id = m.reply_to_id
       LEFT JOIN users ru ON ru.id = rm.sender_id
       WHERE m.conversation_id = $1 ${beforeClause}
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT $2`,
      params
    );

    // Mark messages as read
    await query(
      `UPDATE conversation_participants
       SET last_read_at = NOW()
       WHERE conversation_id = $1 AND user_id = $2`,
      [convId, userId]
    );

    // Insert read receipts for unread messages
    for (const msg of result.rows) {
      if (Number(msg.sender_id) !== userId) {
        await query(
          `INSERT INTO message_receipts (message_id, user_id, delivered_at, read_at)
           VALUES ($1, $2, NOW(), NOW())
           ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = NOW()`,
          [msg.id, userId]
        );
      }
    }

    const messages = result.rows.reverse().map((m: any) => ({
      id: Number(m.id),
      conversation_id: Number(m.conversation_id),
      sender_id: Number(m.sender_id),
      sender_name: m.sender_name,
      sender_avatar: m.sender_avatar,
      sender_role: m.sender_role,
      message_type: m.message_type,
      message_text: m.is_deleted ? null : m.message_text,
      attachment_url: m.is_deleted ? null : m.attachment_url,
      attachment_name: m.is_deleted ? null : m.attachment_name,
      attachment_type: m.attachment_type,
      attachment_size: m.attachment_size,
      reply_to: m.reply_to_id ? {
        id: Number(m.reply_to_id),
        text: m.reply_text,
        sender_name: m.reply_sender_name,
      } : null,
      is_deleted: m.is_deleted,
      is_mine: Number(m.sender_id) === userId,
      created_at: m.created_at,
    }));

    res.json({ messages });
  })
);

// ─────────────────────────────────────────────
// POST /chat/conversations/:id/messages — send text message
// ─────────────────────────────────────────────
router.post(
  '/conversations/:id/messages',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const convId = Number(req.params.id);
    const userId = req.user!.userId;
    await assertParticipant(convId, userId);

    const schema = z.object({
      message_text: z.string().min(1).max(5000),
      reply_to_id: z.number().int().positive().optional(),
    });
    const { message_text, reply_to_id } = schema.parse(req.body);

    const result = await query(
      `INSERT INTO messages (conversation_id, sender_id, message_type, message_text, reply_to_id)
       VALUES ($1,$2,'TEXT',$3,$4)
       RETURNING id, conversation_id, sender_id, message_type, message_text, reply_to_id, created_at`,
      [convId, userId, message_text.trim(), reply_to_id || null]
    );

    // Update conversation timestamp
    await query(`UPDATE conversations SET updated_at=NOW() WHERE id=$1`, [convId]);

    const msgRow = result.rows[0];
    const senderRes = await query(`SELECT full_name, avatar_url, role FROM users WHERE id=$1`, [userId]);
    const sender = senderRes.rows[0];

    const message = {
      id: Number(msgRow.id),
      conversation_id: convId,
      sender_id: userId,
      sender_name: sender.full_name,
      sender_avatar: sender.avatar_url,
      sender_role: sender.role,
      message_type: 'TEXT',
      message_text: msgRow.message_text,
      attachment_url: null,
      attachment_name: null,
      reply_to: reply_to_id ? { id: reply_to_id } : null,
      is_deleted: false,
      is_mine: true,
      created_at: msgRow.created_at,
    };

    // Real-time broadcast
    emitNewMessage(convId, { ...message, is_mine: false });

    // Notify other participants
    const participantIds = await getParticipantIds(convId);
    for (const pid of participantIds) {
      if (pid !== userId) {
        emitConversationUpdate([pid], { conversation_id: convId, last_message: message });
        // Count unread for badge
        const unreadRes = await query(
          `SELECT COUNT(*) AS cnt FROM messages m
           WHERE m.conversation_id = $1 AND m.sender_id <> $2 AND m.is_deleted = FALSE
           AND (SELECT last_read_at FROM conversation_participants WHERE conversation_id=$1 AND user_id=$2) IS NULL
           OR m.created_at > (SELECT last_read_at FROM conversation_participants WHERE conversation_id=$1 AND user_id=$2)`,
          [convId, pid, convId, pid]
        );
        emitUnreadBadge(pid, Number(unreadRes.rows[0]?.cnt || 1));
      }
    }

    res.status(201).json({ message });
  })
);

// ─────────────────────────────────────────────
// POST /chat/conversations/:id/upload — send file/image/voice
// ─────────────────────────────────────────────
router.post(
  '/conversations/:id/upload',
  uploadChatFile.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const convId = Number(req.params.id);
    const userId = req.user!.userId;
    await assertParticipant(convId, userId);

    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded.' });
      return;
    }

    const msgType = getMessageType(req.file.originalname);
    const attachmentUrl = `/api/chat/files/${req.file.filename}`;
    const caption = (req.body.caption as string || '').trim() || null;
    const replyToId = req.body.reply_to_id ? Number(req.body.reply_to_id) : null;

    const result = await query(
      `INSERT INTO messages
         (conversation_id, sender_id, message_type, message_text,
          attachment_url, attachment_name, attachment_type, attachment_size, reply_to_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, created_at`,
      [
        convId, userId, msgType, caption,
        attachmentUrl,
        req.file.originalname,
        req.file.mimetype,
        req.file.size,
        replyToId,
      ]
    );

    await query(`UPDATE conversations SET updated_at=NOW() WHERE id=$1`, [convId]);

    const msgRow = result.rows[0];
    const senderRes = await query(`SELECT full_name, avatar_url, role FROM users WHERE id=$1`, [userId]);
    const sender = senderRes.rows[0];

    const message = {
      id: Number(msgRow.id),
      conversation_id: convId,
      sender_id: userId,
      sender_name: sender.full_name,
      sender_avatar: sender.avatar_url,
      sender_role: sender.role,
      message_type: msgType,
      message_text: caption,
      attachment_url: attachmentUrl,
      attachment_name: req.file.originalname,
      attachment_type: req.file.mimetype,
      attachment_size: req.file.size,
      reply_to: replyToId ? { id: replyToId } : null,
      is_deleted: false,
      is_mine: true,
      created_at: msgRow.created_at,
    };

    emitNewMessage(convId, { ...message, is_mine: false });

    const participantIds = await getParticipantIds(convId);
    emitConversationUpdate(
      participantIds.filter((p) => p !== userId),
      { conversation_id: convId, last_message: message }
    );

    res.status(201).json({ message });
  })
);

// ─────────────────────────────────────────────
// DELETE /chat/messages/:id — soft-delete any message (participant can delete any message in their conv)
// ─────────────────────────────────────────────
router.delete(
  '/messages/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const msgId = Number(req.params.id);
    const userId = req.user!.userId;

    const msgRes = await query(
      `SELECT sender_id, conversation_id FROM messages WHERE id=$1`,
      [msgId]
    );
    if (msgRes.rows.length === 0) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }

    const convId = Number(msgRes.rows[0].conversation_id);

    // Must be a participant in the conversation to delete any message
    await assertParticipant(convId, userId);

    await query(`UPDATE messages SET is_deleted=TRUE, updated_at=NOW() WHERE id=$1`, [msgId]);

    getIO_safe()?.to(`conv:${convId}`).emit('message:deleted', { id: msgId, conversation_id: convId });

    res.json({ ok: true });
  })
);

// ─────────────────────────────────────────────
// DELETE /chat/conversations/:id — remove participant from conversation (clears their view)
// ─────────────────────────────────────────────
router.delete(
  '/conversations/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const convId = Number(req.params.id);
    const userId = req.user!.userId;
    await assertParticipant(convId, userId);

    // Remove this user from the conversation (soft delete — other participant keeps their copy)
    await query(
      `DELETE FROM conversation_participants WHERE conversation_id=$1 AND user_id=$2`,
      [convId, userId]
    );

    res.json({ ok: true });
  })
);
router.get(
  '/files/:filename',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const filename = path.basename(String(req.params.filename));
    const filePath = path.join(env.uploadDir, 'chat', filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(filePath);
  })
);

// ─────────────────────────────────────────────
// GET /chat/contacts — list contacts I can message
// ─────────────────────────────────────────────
router.get(
  '/contacts',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.userId;
    const role = req.user!.role;

    let contacts: any[] = [];

    if (role === 'ADMIN') {
      // Admin can see all instructors and students
      const r = await query(
        `SELECT id, full_name, role, avatar_url, department, roll_number
         FROM users WHERE id <> $1 AND is_active = TRUE AND role IN ('INSTRUCTOR','STUDENT')
         ORDER BY role, full_name`,
        [userId]
      );
      contacts = r.rows;
    } else if (role === 'INSTRUCTOR') {
      // My enrolled students + Admin
      const r = await query(
        `SELECT DISTINCT u.id, u.full_name, u.role, u.avatar_url, u.department, u.roll_number
         FROM users u
         WHERE u.is_active = TRUE AND (
           u.role = 'ADMIN'
           OR (
             u.role = 'STUDENT' AND EXISTS (
               SELECT 1 FROM enrollments e
               JOIN courses c ON c.id = e.course_id
               WHERE e.student_id = u.id AND c.instructor_id = $1 AND e.status = 'APPROVED'
             )
           )
         )
         ORDER BY u.role DESC, u.full_name`,
        [userId]
      );
      contacts = r.rows;
    } else {
      // Student: my assigned instructors + Admin
      const r = await query(
        `SELECT DISTINCT u.id, u.full_name, u.role, u.avatar_url, u.department, u.qualification
         FROM users u
         WHERE u.is_active = TRUE AND (
           u.role = 'ADMIN'
           OR (
             u.role = 'INSTRUCTOR' AND EXISTS (
               SELECT 1 FROM enrollments e
               JOIN courses c ON c.id = e.course_id
               WHERE e.student_id = $1 AND c.instructor_id = u.id AND e.status = 'APPROVED'
             )
           )
         )
         ORDER BY u.role DESC, u.full_name`,
        [userId]
      );
      contacts = r.rows;
    }

    res.json({
      contacts: contacts.map((c) => ({
        ...c,
        id: Number(c.id),
        is_online: isUserOnline(Number(c.id)),
      })),
    });
  })
);

// ─────────────────────────────────────────────
// GET /chat/unread — total unread count
// ─────────────────────────────────────────────
router.get(
  '/unread',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.userId;
    const r = await query(
      `SELECT COUNT(*) AS cnt
       FROM messages m
       JOIN conversation_participants cp
         ON cp.conversation_id = m.conversation_id AND cp.user_id = $1
       WHERE m.sender_id <> $1
         AND m.is_deleted = FALSE
         AND (cp.last_read_at IS NULL OR m.created_at > cp.last_read_at)`,
      [userId]
    );
    res.json({ unread: Number(r.rows[0]?.cnt || 0) });
  })
);

// Safe getter to avoid circular dep issues
function getIO_safe() {
  try {
    const { getIO } = require('../socket/chatSocket');
    return getIO();
  } catch {
    return null;
  }
}

export default router;
