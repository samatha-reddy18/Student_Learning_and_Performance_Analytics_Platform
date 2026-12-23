export type UserRole = 'ADMIN' | 'INSTRUCTOR' | 'STUDENT';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type OptionKey = 'A' | 'B' | 'C' | 'D';
export type QuestionStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  department?: string;
  roll_number?: string | null;
  is_active: boolean;
  created_at?: string;
  enrolled_courses_count?: number;
  teaching_courses_count?: number;
}

export interface Course {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  instructor_id: number | null;
  instructor_name?: string;
  instructor_email?: string;
  is_active: boolean;
  student_count: number;
  material_count: number;
  assessment_count: number;
  pending_questions?: number;
  created_at?: string;
}

export interface LearningMaterial {
  id: number;
  course_id: number;
  course_code?: string;
  course_title?: string;
  title: string;
  topic: string;
  description: string;
  material_type: 'PDF' | 'TEXT' | 'LINK' | 'NOTES';
  file_name?: string | null;
  external_url?: string | null;
  content_text?: string;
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
  duration_minutes: number;
  passing_marks_pct: number;
  total_marks: number;
  is_published: boolean;
  results_released: boolean;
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
  enrolled_at: string;
}
