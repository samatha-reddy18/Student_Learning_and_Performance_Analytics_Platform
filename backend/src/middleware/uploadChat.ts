import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { env } from '../config/env';

const chatUploadDir = path.join(env.uploadDir, 'chat');
fs.mkdirSync(chatUploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, chatUploadDir),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeName}`);
  },
});

const ALLOWED_IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const ALLOWED_DOC_EXT   = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt'];
const ALLOWED_VOICE_EXT = ['.webm', '.ogg', '.mp3', '.wav', '.m4a'];
export const ALLOWED_CHAT_EXT = [...ALLOWED_IMAGE_EXT, ...ALLOWED_DOC_EXT, ...ALLOWED_VOICE_EXT];

export const uploadChatFile = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_CHAT_EXT.includes(ext)) return cb(null, true);
    cb(new Error(`File type ${ext} not allowed in chat.`));
  },
});

export function getMessageType(filename: string): 'IMAGE' | 'DOCUMENT' | 'VOICE' {
  const ext = path.extname(filename).toLowerCase();
  if (ALLOWED_IMAGE_EXT.includes(ext)) return 'IMAGE';
  if (ALLOWED_VOICE_EXT.includes(ext)) return 'VOICE';
  return 'DOCUMENT';
}
