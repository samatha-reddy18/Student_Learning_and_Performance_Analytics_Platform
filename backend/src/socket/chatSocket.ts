import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyToken } from '../utils/jwt';
import { env } from '../config/env';

export interface AuthSocket extends Socket {
  userId?: number;
  userRole?: string;
  fullName?: string;
}

// Map userId -> Set of socketIds (a user can have multiple tabs)
const userSockets = new Map<number, Set<string>>();

let io: SocketIOServer;

export function initSocketIO(httpServer: HttpServer): SocketIOServer {
  const allowedOrigins = env.frontendUrl.split(',').map((s) => s.trim());

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          allowedOrigins.includes(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          return callback(null, true);
        }
        return callback(null, true); // allow all in dev
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    path: '/socket.io',
  });

  // JWT Authentication middleware
  io.use((socket: AuthSocket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string) ||
        (socket.handshake.query?.token as string);

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifyToken(token);
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      socket.fullName = decoded.fullName;
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket: AuthSocket) => {
    const userId = socket.userId!;
    console.log(`[Socket] User ${userId} (${socket.userRole}) connected: ${socket.id}`);

    // Track socket
    if (!userSockets.has(userId)) userSockets.set(userId, new Set());
    userSockets.get(userId)!.add(socket.id);

    // Join personal room for direct notifications
    socket.join(`user:${userId}`);

    // Join conversation rooms
    socket.on('join:conversation', (conversationId: number) => {
      socket.join(`conv:${conversationId}`);
    });

    socket.on('leave:conversation', (conversationId: number) => {
      socket.leave(`conv:${conversationId}`);
    });

    // Typing indicators
    socket.on('typing:start', (conversationId: number) => {
      socket.to(`conv:${conversationId}`).emit('typing:start', {
        conversationId,
        userId,
        name: socket.fullName,
      });
    });

    socket.on('typing:stop', (conversationId: number) => {
      socket.to(`conv:${conversationId}`).emit('typing:stop', {
        conversationId,
        userId,
      });
    });

    socket.on('disconnect', () => {
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) userSockets.delete(userId);
      }
      console.log(`[Socket] User ${userId} disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO(): SocketIOServer {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
}

/** Emit a new message to all participants of a conversation */
export function emitNewMessage(conversationId: number, message: any) {
  if (!io) return;
  io.to(`conv:${conversationId}`).emit('message:new', message);
}

/** Emit conversation update (last message preview) to specific users */
export function emitConversationUpdate(userIds: number[], data: any) {
  if (!io) return;
  for (const uid of userIds) {
    io.to(`user:${uid}`).emit('conversation:update', data);
  }
}

/** Notify a user of a new unread message badge */
export function emitUnreadBadge(userId: number, count: number) {
  if (!io) return;
  io.to(`user:${userId}`).emit('chat:unread', { count });
}

export function isUserOnline(userId: number): boolean {
  const s = userSockets.get(userId);
  return !!(s && s.size > 0);
}
