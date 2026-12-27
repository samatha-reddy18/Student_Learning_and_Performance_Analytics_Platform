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

  // Safe incremental upgrades for existing databases
  const upgrades = `
    ALTER TABLE learning_materials ADD COLUMN IF NOT EXISTS topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL;
    ALTER TABLE learning_materials ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE learning_materials DROP CONSTRAINT IF EXISTS learning_materials_material_type_check;
    ALTER TABLE learning_materials ADD CONSTRAINT learning_materials_material_type_check
      CHECK (material_type IN ('PDF', 'PPT', 'VIDEO', 'LINK', 'NOTES', 'PRACTICE', 'TEXT'));

    ALTER TABLE assessments ADD COLUMN IF NOT EXISTS topics_json TEXT NOT NULL DEFAULT '[]';
    ALTER TABLE assessments ADD COLUMN IF NOT EXISTS passing_marks NUMERIC(8,2) NOT NULL DEFAULT 0;
    ALTER TABLE assessments ADD COLUMN IF NOT EXISTS start_date TIMESTAMPTZ;
    ALTER TABLE assessments ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ;

    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(40);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS qualification VARCHAR(160);
    ALTER TABLE courses ADD COLUMN IF NOT EXISTS duration VARCHAR(60) NOT NULL DEFAULT '8 Weeks';
    ALTER TABLE courses ADD COLUMN IF NOT EXISTS thumbnail_url VARCHAR(500);

    -- Enrollment approval workflow upgrades
    ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'APPROVED';
    ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
    ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
    ALTER TABLE enrollments DROP CONSTRAINT IF EXISTS enrollments_status_check;
    ALTER TABLE enrollments ADD CONSTRAINT enrollments_status_check CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'));

    -- Learning materials concept & extended file formats
    ALTER TABLE learning_materials ADD COLUMN IF NOT EXISTS concept VARCHAR(200) NOT NULL DEFAULT '';
    ALTER TABLE learning_materials ALTER COLUMN topic TYPE VARCHAR(160);
    ALTER TABLE learning_materials DROP CONSTRAINT IF EXISTS learning_materials_material_type_check;
    ALTER TABLE learning_materials ADD CONSTRAINT learning_materials_material_type_check
      CHECK (material_type IN ('PDF', 'DOC', 'PPT', 'IMAGE', 'VIDEO', 'LINK', 'NOTES', 'PRACTICE', 'TEXT'));

    -- Topic progress states (NOT_STARTED, IN_PROGRESS, COMPLETED)
    CREATE TABLE IF NOT EXISTS topic_completions (
      id SERIAL PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      status VARCHAR(20) NOT NULL DEFAULT 'COMPLETED',
      completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (student_id, topic_id)
    );
    ALTER TABLE topic_completions ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'COMPLETED';

    -- Notifications & Instructor Activities tables
    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type VARCHAR(40) NOT NULL,
      title VARCHAR(180) NOT NULL,
      message TEXT NOT NULL,
      link VARCHAR(255),
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);

    CREATE TABLE IF NOT EXISTS instructor_activities (
      id SERIAL PRIMARY KEY,
      instructor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
      topic_name VARCHAR(200) NOT NULL DEFAULT '',
      concept_name VARCHAR(200) NOT NULL DEFAULT '',
      activity_type VARCHAR(40) NOT NULL,
      description TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_instructor_activities_ins ON instructor_activities(instructor_id, created_at);

    -- Automatic material view tracking (drives topic & course progress!)
    CREATE TABLE IF NOT EXISTS material_views (
      id SERIAL PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      material_id INTEGER NOT NULL REFERENCES learning_materials(id) ON DELETE CASCADE,
      viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (student_id, material_id)
    );
    CREATE INDEX IF NOT EXISTS idx_material_views_student ON material_views(student_id);
    ALTER TABLE questions ALTER COLUMN topic TYPE VARCHAR(160);
    ALTER TABLE recommendations ALTER COLUMN topic TYPE VARCHAR(160);

    -- Password reset tokens (for forgot-password flow)
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token VARCHAR(128) NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Email verification tokens (for student registration)
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token VARCHAR(128) NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- ============================================================
    -- MESSAGING SYSTEM TABLES
    -- ============================================================

    -- Conversations (1-to-1 or group)
    CREATE TABLE IF NOT EXISTS conversations (
      id SERIAL PRIMARY KEY,
      conversation_type VARCHAR(30) NOT NULL DEFAULT 'DIRECT'
        CHECK (conversation_type IN ('DIRECT', 'SUPPORT')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Participants in each conversation
    CREATE TABLE IF NOT EXISTS conversation_participants (
      id SERIAL PRIMARY KEY,
      conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_read_at TIMESTAMPTZ,
      UNIQUE (conversation_id, user_id)
    );

    -- Messages
    CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_type VARCHAR(20) NOT NULL DEFAULT 'TEXT'
        CHECK (message_type IN ('TEXT', 'IMAGE', 'DOCUMENT', 'VOICE')),
      message_text TEXT,
      attachment_url VARCHAR(600),
      attachment_name VARCHAR(255),
      attachment_type VARCHAR(60),
      attachment_size INTEGER,
      reply_to_id INTEGER REFERENCES messages(id) ON DELETE SET NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Read receipts
    CREATE TABLE IF NOT EXISTS message_receipts (
      id SERIAL PRIMARY KEY,
      message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      delivered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      read_at TIMESTAMPTZ,
      UNIQUE (message_id, user_id)
    );

    -- Indexes for messaging
    CREATE INDEX IF NOT EXISTS idx_conv_participants_user ON conversation_participants(user_id);
    CREATE INDEX IF NOT EXISTS idx_conv_participants_conv ON conversation_participants(conversation_id);
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
    CREATE INDEX IF NOT EXISTS idx_msg_receipts_msg ON message_receipts(message_id);
    CREATE INDEX IF NOT EXISTS idx_msg_receipts_user ON message_receipts(user_id);
  `;
  await execSql(upgrades);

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
