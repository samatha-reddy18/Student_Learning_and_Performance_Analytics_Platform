import app from './app';
import { env } from './config/env';
import { initDatabase, closeDatabase } from './config/db';
import { runMigrations } from './db/migrate';
import { seedDatabase } from './db/seed';

async function startServer() {
  try {
    await initDatabase();
    await runMigrations();
    if (env.autoSeed) {
      await seedDatabase(false);
    }

    const server = app.listen(env.port, () => {
      console.log(`========================================================`);
      console.log(`  EduPulse Analytics API running on http://localhost:${env.port}`);
      console.log(`  Environment: ${env.nodeEnv}`);
      console.log(`  AI Provider: ${env.geminiApiKey ? 'Google Gemini' : env.openaiApiKey ? 'OpenAI' : 'Built-in NLP Generator'}`);
      console.log(`========================================================`);
    });

    const shutdown = async () => {
      console.log('\n[Server] Shutting down gracefully...');
      server.close(async () => {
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
