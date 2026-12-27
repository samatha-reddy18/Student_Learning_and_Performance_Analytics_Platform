export type UserRole = 'ADMIN' | 'INSTRUCTOR' | 'STUDENT';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type OptionKey = 'A' | 'B' | 'C' | 'D';
export type QuestionStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
export type MaterialType = 'PDF' | 'DOC' | 'PPT' | 'IMAGE' | 'VIDEO' | 'LINK' | 'NOTES' | 'PRACTICE' | 'TEXT';
export type TopicStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type EnrollmentStatus = 'NOT_ENROLLED' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  department?: string;
  roll_number?: string | null;
  phone?: string | null;
  qualification?: string | null;
  avatar_url?: string | null;
  is_active: boolean;
  created_at?: string;
  enrolled_courses_count?: number;
  enrolled_course_codes?: string | null;
  avg_score?: number;
  teaching_courses_count?: number;
  assigned_course_titles?: string | null;
}

export interface Course {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  duration?: string;
  thumbnail_url?: string | null;
  instructor_id: number | null;
  instructor_name?: string;
  instructor_email?: string;
  is_active: boolean;
  student_count: number;
  topic_count?: number;
  completed_topics?: number;
  progress_pct?: number;
  material_count: number;
  assessment_count: number;
  pending_questions?: number;
  created_at?: string;
}

export interface Topic {
  id: number;
  course_id: number;
  course_code?: string;
  course_title?: string;
  module_group: string;
  title: string;
  description: string;
  topic_order: number;
  is_published: boolean;
  completion_status?: TopicStatus;
  is_completed?: boolean;
  viewed_materials_count?: number;
  total_materials_count?: number;
  material_count?: number;
  question_count?: number;
  created_at?: string;
}

export interface LearningMaterial {
  id: number;
  course_id: number;
  topic_id?: number | null;
  topic_module_group?: string | null;
  course_code?: string;
  course_title?: string;
  title: string;
  topic: string;
  concept?: string;
  description: string;
  material_type: MaterialType;
  file_name?: string | null;
  mime_type?: string | null;
  external_url?: string | null;
  content_text?: string;
  is_published?: boolean;
  is_viewed?: boolean;
  uploaded_by_name?: string;
  created_at: string;
}

export interface Question {
  id: number;
  course_id: number;
  course_code?: string;
  course_title?: string;
  material_id?: number | null;
  material_title?: string | null;
  topic: string;
  difficulty: Difficulty;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation: string;
  marks: number;
  assigned_marks?: number;
  is_ai_generated: boolean;
  ai_provider: string;
  status: QuestionStatus;
  review_note?: string;
  created_by_name?: string;
  approved_by_name?: string;
  created_at?: string;
}

export interface Assessment {
  id: number;
  course_id: number;
  course_code?: string;
  course_title?: string;
  title: string;
  description: string;
  topics_json?: string;
  duration_minutes: number;
  passing_marks_pct: number;
  passing_marks?: number;
  total_marks: number;
  is_published: boolean;
  results_released: boolean;
  start_date?: string | null;
  end_date?: string | null;
  due_date?: string | null;
  question_count?: number;
  submission_count?: number;
  avg_score?: number;
  attempt_id?: number | null;
  attempt_status?: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED' | null;
  expires_at?: string | null;
  score_obtained?: number | null;
  percentage?: number | null;
  passed?: boolean | null;
  submitted_at?: string | null;
  created_at?: string;
}

export interface Recommendation {
  id: number;
  course_id: number;
  course_code: string;
  course_title: string;
  topic: string;
  score_pct: number;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  message: string;
  is_resolved: boolean;
  material_id?: number | null;
  material_title?: string | null;
  material_type?: string | null;
  external_url?: string | null;
  recommended_materials?: Array<{
    id: number;
    title: string;
    material_type: string;
    external_url?: string | null;
    topic: string;
  }>;
  practice_questions?: Array<{
    id: number;
    topic: string;
    difficulty: Difficulty;
    question_text: string;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    correct_option: OptionKey;
    explanation: string;
  }>;
  updated_at: string;
}

export interface Enrollment {
  id: number;
  course_id: number;
  student_id: number;
  course_code: string;
  course_title: string;
  student_name: string;
  student_email: string;
  roll_number?: string;
  department?: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejection_reason?: string | null;
  enrolled_at: string;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}

// ── Chat / Messaging ──────────────────────────────────────────
export type MessageType = 'TEXT' | 'IMAGE' | 'DOCUMENT' | 'VOICE';

export interface ChatUser {
  id: number;
  full_name: string;
  role: UserRole;
  avatar_url?: string | null;
  department?: string;
  qualification?: string;
  roll_number?: string | null;
  is_online?: boolean;
}

export interface ReplyPreview {
  id: number;
  text?: string | null;
  sender_name?: string;
}

export interface ChatMessage {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender_name: string;
  sender_avatar?: string | null;
  sender_role: UserRole;
  message_type: MessageType;
  message_text?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  attachment_type?: string | null;
  attachment_size?: number | null;
  reply_to?: ReplyPreview | null;
  is_deleted: boolean;
  is_mine: boolean;
  created_at: string;
}

export interface Conversation {
  conversation_id: number;
  conversation_type: 'DIRECT' | 'SUPPORT';
  updated_at: string;
  other_user: ChatUser;
  last_message?: {
    text?: string | null;
    type: MessageType;
    attachment_name?: string | null;
    created_at: string;
    is_mine: boolean;
  } | null;
  unread_count: number;
}
