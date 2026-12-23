import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  jwtSecret:
    process.env.JWT_SECRET ||
    'dev-only-change-me-edupulse-analytics-super-secret-jwt-key-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  pgliteDataDir: path.resolve(process.cwd(), process.env.PGLITE_DATA_DIR || './data/pgdata'),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim(),
  openaiApiKey: (process.env.OPENAI_API_KEY || '').trim(),
  openaiModel: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
  autoSeed: (process.env.AUTO_SEED || 'true').toLowerCase() !== 'false',
  uploadDir: path.resolve(process.cwd(), 'uploads'),
};
