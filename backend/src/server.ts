import http from 'http';
import app from './app';
import { env } from './config/env';
import { initDatabase, closeDatabase } from './config/db';
import { runMigrations } from './db/migrate';
import { seedDatabase } from './db/seed';
import { initSocketIO } from './socket/chatSocket';

async function startServer() {
  try {
    await initDatabase();
    await runMigrations();
    if (env.autoSeed) {
      await seedDatabase(false);
    }

    // Create HTTP server and attach Socket.IO
    const httpServer = http.createServer(app);
    initSocketIO(httpServer);

    httpServer.listen(env.port, '0.0.0.0', () => {
      console.log(`========================================================`);
      console.log(`  EduPulse Analytics API running on http://0.0.0.0:${env.port}`);
      console.log(`  Environment: ${env.nodeEnv}`);
      console.log(`  AI Provider: ${env.geminiApiKey ? 'Google Gemini' : 'Built-in NLP Generator'}`);
      console.log(`  Socket.IO: enabled (chat system)`);
      console.log(`========================================================`);
    });

    process.on('unhandledRejection', (reason) => {
      console.error('[Server] Unhandled promise rejection:', reason);
    });
    process.on('uncaughtException', (err) => {
      console.error('[Server] Uncaught exception:', err);
    });

    const shutdown = async () => {
      console.log('\n[Server] Shutting down gracefully...');
      httpServer.close(async () => {
        await closeDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  }
}

startServer();
