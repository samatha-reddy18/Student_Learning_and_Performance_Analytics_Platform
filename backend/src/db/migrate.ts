import fs from 'fs';
import path from 'path';
import { execSql, initDatabase, closeDatabase } from '../config/db';

export async function runMigrations(): Promise<void> {
  await initDatabase();
  const candidates = [
    path.resolve(__dirname, 'schema.sql'),
    path.resolve(process.cwd(), 'src/db/schema.sql'),
  ];
  const schemaPath = candidates.find((p) => fs.existsSync(p));
  if (!schemaPath) {
    throw new Error(`schema.sql not found in: ${candidates.join(', ')}`);
  }
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await execSql(schemaSql);
  console.log('[DB] Schema migrations applied successfully.');
}

if (require.main === module) {
  runMigrations()
    .then(async () => {
      await closeDatabase();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[DB] Migration failed:', err);
      await closeDatabase();
      process.exit(1);
    });
}
