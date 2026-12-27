import { query } from '../config/db';

export async function createNotification(input: {
  userId: number;
  type: string;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  await query(
    `INSERT INTO notifications (user_id, type, title, message, link)
     VALUES ($1, $2, $3, $4, $5)`,
    [input.userId, input.type, input.title, input.message, input.link || null]
  );
}

export async function notifyAdmins(input: {
  type: string;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  const admins = await query<{ id: number }>(
    `SELECT id FROM users WHERE role = 'ADMIN' AND is_active = TRUE`
  );
  for (const a of admins.rows) {
    await createNotification({ ...input, userId: Number(a.id) });
  }
}

export async function notifyEnrolledStudents(
  courseId: number,
  input: {
    type: string;
    title: string;
    message: string;
    link?: string;
  }
): Promise<void> {
  const students = await query<{ student_id: number }>(
    `SELECT student_id FROM enrollments WHERE course_id = $1 AND status = 'APPROVED'`,
    [courseId]
  );
  for (const s of students.rows) {
    await createNotification({ ...input, userId: Number(s.student_id) });
  }
}

export async function logInstructorActivity(input: {
  instructorId: number;
  courseId?: number | null;
  topicName?: string;
  conceptName?: string;
  activityType: string;
  description: string;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO instructor_activities
         (instructor_id, course_id, topic_name, concept_name, activity_type, description)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        input.instructorId,
        input.courseId ?? null,
        input.topicName || '',
        input.conceptName || '',
        input.activityType,
        input.description,
      ]
    );
  } catch (err) {
    console.warn('[ActivityLog] Failed to record activity:', err);
  }
}
