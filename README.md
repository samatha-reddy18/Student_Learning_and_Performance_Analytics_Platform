# EduPulse Analytics — Student Learning & Performance Analytics Platform

A full-stack web application for managing courses, generating AI-powered MCQ assessments, enforcing exam integrity, tracking student performance, and delivering personalized learning recommendations — built for three distinct roles: **Admin**, **Instructor**, and **Student**.

🌐 **Live Application:** [student-learning-and-performance-an.vercel.app](https://student-learning-and-performance-an.vercel.app)

---

## Table of Contents

1. [Demo Credentials](#demo-credentials)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [System Architecture](#system-architecture)
5. [Core Features](#core-features)
6. [API Endpoints](#api-endpoints)
7. [Database Design](#database-design)
8. [AI Integration](#ai-integration)
9. [Deployment](#deployment)
10. [Local Setup](#local-setup)
11. [Environment Variables](#environment-variables)

---

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@edupulse.edu` | `Admin@123` |
| **Instructor (CSE)** | `arjun@edupulse.edu` | `Instructor@123` |
| **Instructor (ML)** | `geeta@edupulse.edu` | `Instructor@123` |
| **Student** | `deepak@edupulse.edu` | `Student@123` |

> One-click demo login buttons are available on the login page.

---

## Technology Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| React | 18.3 | UI framework |
| TypeScript | 5.7 | Static typing |
| Vite | 6.0 | Build tool and dev server |
| Tailwind CSS | 4.0 | Utility-first styling |
| React Router | 7.1 | Client-side routing |
| Axios | 1.7 | HTTP client with JWT interceptors |
| Socket.IO Client | Latest | Real-time messaging |
| Recharts | 2.15 | Analytics charts and graphs |
| Lucide React | 0.468 | Icon library |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| Node.js | 20+ | JavaScript runtime |
| Express | 5.0 | REST API framework |
| TypeScript | 5.7 | Static typing |
| Socket.IO | Latest | Real-time WebSocket server |
| PostgreSQL (`pg`) | 8.13 | Production database driver |
| PGlite | 0.2 | Embedded PostgreSQL for local dev (zero setup) |
| JSON Web Token | 9.0 | Authentication tokens |
| bcryptjs | 2.4 | Password hashing |
| Multer | 1.4 | File upload handling |
| Zod | 3.24 | Request validation |
| Nodemailer | Latest | SMTP email sending |
| Resend | Latest | Email API provider |
| Helmet | 8.0 | HTTP security headers |
| pdf-parse | 1.1 | Extract text from PDF uploads |

### Database
| Technology | Purpose |
|---|---|
| PostgreSQL 16 | Primary relational database |
| Render Managed PostgreSQL | Production hosting |
| PGlite (embedded) | Automatic local fallback when no DATABASE_URL |

### AI & Services
| Service | Purpose |
|---|---|
| Google Gemini API (`gemini-2.0-flash`) | Primary AI MCQ generation |
| Built-in NLP Generator | Zero-API-key fallback (always works) |

### DevOps & Deployment
| Tool | Purpose |
|---|---|
| Vercel | Frontend hosting with auto-deploy from GitHub |
| Render | Backend hosting + managed PostgreSQL |
| GitHub | Source control and CI/CD trigger |
| render.yaml | Infrastructure as Code for Render Blueprint |

---

## Project Structure

```
Student_Learning_and_Performance_Analytics_Platform/
│
├── frontend/                          # React + Vite frontend
│   ├── public/
│   │   └── education-hero.svg         # Login page illustration
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts              # Axios instance with JWT interceptor
│   │   ├── components/
│   │   │   ├── Layout.tsx             # Sidebar, navbar, notifications
│   │   │   ├── ui/                    # Reusable UI components (Badge, Modal, etc.)
│   │   │   ├── ErrorBoundary.tsx
│   │   │   └── QuestionText.tsx
│   │   ├── context/
│   │   │   ├── AuthContext.tsx        # JWT auth state, login/logout
│   │   │   ├── SocketContext.tsx      # Socket.IO connection + chat unread count
│   │   │   └── ToastContext.tsx       # Toast notification system
│   │   ├── hooks/
│   │   │   └── usePasswordValidation.ts  # Reusable password validation
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   │   ├── AdminDashboard.tsx
│   │   │   │   ├── AdminProfilePage.tsx
│   │   │   │   ├── AdminAnalyticsPage.tsx
│   │   │   │   ├── AdminReportsPage.tsx
│   │   │   │   ├── AdminMaterialsPage.tsx
│   │   │   │   ├── AdminInstructorActivitiesPage.tsx
│   │   │   │   ├── AssessmentMonitoringPage.tsx
│   │   │   │   ├── CourseAssignmentPage.tsx
│   │   │   │   ├── InstructorManagementPage.tsx
│   │   │   │   ├── ManageCoursesPage.tsx
│   │   │   │   ├── ManageEnrollmentsPage.tsx
│   │   │   │   └── StudentManagementPage.tsx
│   │   │   ├── auth/
│   │   │   │   ├── LoginPage.tsx
│   │   │   │   ├── RegisterPage.tsx
│   │   │   │   ├── ForgotPasswordPage.tsx
│   │   │   │   ├── ResetPasswordPage.tsx
│   │   │   │   ├── ChangePasswordPage.tsx
│   │   │   │   └── VerifyEmailPage.tsx
│   │   │   ├── chat/
│   │   │   │   └── ChatPage.tsx       # WhatsApp-style real-time messaging
│   │   │   ├── instructor/
│   │   │   │   ├── InstructorDashboard.tsx
│   │   │   │   ├── InstructorProfilePage.tsx
│   │   │   │   ├── InstructorCoursesPage.tsx
│   │   │   │   ├── AIQuestionStudioPage.tsx
│   │   │   │   ├── AssessmentDetailPage.tsx
│   │   │   │   ├── AssessmentsPage.tsx
│   │   │   │   ├── MaterialsPage.tsx
│   │   │   │   ├── QuestionBankPage.tsx
│   │   │   │   ├── StudentPerformancePage.tsx
│   │   │   │   └── TopicManagementPage.tsx
│   │   │   ├── shared/
│   │   │   │   └── ReportsPage.tsx
│   │   │   └── student/
│   │   │       ├── StudentDashboard.tsx
│   │   │       ├── StudentProfilePage.tsx
│   │   │       ├── AcademicProgressPage.tsx
│   │   │       ├── AssessmentResultPage.tsx
│   │   │       ├── CourseDetailPage.tsx
│   │   │       ├── RecommendationsPage.tsx
│   │   │       ├── StudentAssessmentsPage.tsx
│   │   │       ├── StudentMaterialsPage.tsx
│   │   │       └── TakeAssessmentPage.tsx
│   │   ├── types/
│   │   │   └── index.ts               # All TypeScript interfaces
│   │   ├── App.tsx                    # Routes + ProtectedRoute + role guards
│   │   └── main.tsx
│   ├── vercel.json                    # Vercel SPA rewrite config
│   ├── vite.config.ts
│   └── package.json
│
├── backend/                           # Node.js + Express backend
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.ts                  # PostgreSQL pool + PGlite fallback
│   │   │   └── env.ts                 # Environment variable loader
│   │   ├── db/
│   │   │   ├── schema.sql             # Full database schema (CREATE TABLE IF NOT EXISTS)
│   │   │   ├── migrate.ts             # Idempotent migration runner
│   │   │   ├── seed.ts                # Demo data seeder
│   │   │   ├── courseData.ts          # Course seed data
│   │   │   └── materialFileGen.ts     # Material file generator for seed
│   │   ├── middleware/
│   │   │   ├── auth.ts                # JWT authenticate + requireRole + canAccessCourse
│   │   │   ├── errorHandler.ts        # Global error handler + asyncHandler wrapper
│   │   │   ├── upload.ts              # Multer config for learning materials
│   │   │   └── uploadChat.ts          # Multer config for chat attachments
│   │   ├── routes/
│   │   │   ├── admin.ts               # User CRUD, course assignment, enrollments
│   │   │   ├── analytics.ts           # Dashboard data, student performance
│   │   │   ├── assessments.ts         # Assessment CRUD, publish, release results
│   │   │   ├── attempts.ts            # Start, answer, submit, timer persistence
│   │   │   ├── auth.ts                # Login, register, forgot/reset password
│   │   │   ├── chat.ts                # Messaging REST API
│   │   │   ├── courses.ts             # Course listing, enrollment requests
│   │   │   ├── materials.ts           # Upload, serve, delete learning materials
│   │   │   ├── notifications.ts       # Notification list, mark read
│   │   │   ├── questions.ts           # Question CRUD, AI generation, approve/reject
│   │   │   ├── reports.ts             # CSV export, report data
│   │   │   └── topics.ts              # Topic CRUD, ordering
│   │   ├── services/
│   │   │   ├── aiService.ts           # Gemini → OpenAI → Built-in NLP fallback chain
│   │   │   ├── analyticsService.ts    # SQL aggregations for all dashboards
│   │   │   ├── emailService.ts        # Gmail SMTP + Resend for password reset / verification
│   │   │   ├── multiStyleBank.ts      # Built-in question bank (500+ curated MCQs)
│   │   │   ├── notificationService.ts # createNotification, notifyAdmins, notifyEnrolledStudents
│   │   │   └── materialParser.ts      # PDF/text extraction for AI context
│   │   ├── socket/
│   │   │   └── chatSocket.ts          # Socket.IO server, JWT auth, rooms, typing events
│   │   ├── utils/
│   │   │   └── jwt.ts                 # signToken, verifyToken
│   │   ├── app.ts                     # Express app setup, middleware, route mounting
│   │   └── server.ts                  # HTTP server + Socket.IO init + DB startup
│   ├── tsconfig.json
│   └── package.json
│
├── render.yaml                        # Render Blueprint (web service + PostgreSQL)
├── package.json                       # Root scripts (dev, build, install:all)
└── README.md
```

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT BROWSER                           │
│                                                                 │
│  React 18 + TypeScript + Vite + Tailwind CSS                   │
│  ┌──────────┐  ┌─────────────┐  ┌─────────────────────────┐   │
│  │  Admin   │  │  Instructor │  │        Student          │   │
│  │  Pages   │  │    Pages    │  │         Pages           │   │
│  └──────────┘  └─────────────┘  └─────────────────────────┘   │
│        │              │                    │                    │
│        └──────────────┼────────────────────┘                   │
│                       │                                         │
│          Axios (REST) + Socket.IO (WebSocket)                  │
└───────────────────────┼─────────────────────────────────────────┘
                        │ HTTPS
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                   BACKEND — Render (Node.js)                    │
│                                                                 │
│  Express 5 + TypeScript + Socket.IO                            │
│  ┌────────────┐  ┌──────────────┐  ┌────────────────────────┐  │
│  │  JWT Auth  │  │  REST Routes │  │  Socket.IO Chat Server │  │
│  │  Middleware│  │  12 routers  │  │  Rooms + Typing Events │  │
│  └────────────┘  └──────────────┘  └────────────────────────┘  │
│        │                │                                       │
│  ┌─────▼──────────────────────────┐  ┌─────────────────────┐  │
│  │       Business Logic           │  │    AI Service       │  │
│  │  Timer Engine  Auto-Grading    │  │  Gemini API         │  │
│  │  Recommendations  Enrollment   │  │  → Built-in NLP     │  │
│  └────────────────────────────────┘  └─────────────────────┘  │
│                 │                              │                │
└─────────────────┼──────────────────────────────┼───────────────┘
                  │                              │
                  ▼                              ▼
┌─────────────────────────────┐    ┌─────────────────────────────┐
│  PostgreSQL — Render DB     │    │   Google Gemini API         │
│  18 tables, FK constraints  │    │   gemini-2.0-flash          │
│  Indexes on hot queries     │    │   Free tier — 1500 req/day  │
└─────────────────────────────┘    └─────────────────────────────┘
```

---

## Core Features

### Authentication & Security
- JWT-based authentication with 7-day token expiry
- bcrypt password hashing (10 salt rounds)
- Role-based access control — Admin, Instructor, Student
- Forgot password with email reset link (Gmail SMTP + Resend)
- Inline password validation on all change-password forms
- Server-side role verification on every protected route

### Admin Module
- Create and manage student and instructor accounts
- Course creation, editing, and assignment to instructors
- Enrollment request approval and rejection workflow
- Platform-wide analytics and performance monitoring
- Assessment monitoring across all courses
- CSV report export for students, instructors, and assessments
- Real-time notifications when students register or request enrollment

### Instructor Module
- Access only assigned courses (strict backend enforcement)
- Topic and module group management with ordering
- Learning material uploads — PDF, DOC, PPT, IMAGE, VIDEO, LINK, NOTES
- AI Question Studio with three-tier generation (Gemini → OpenAI → NLP)
- Question review queue — approve or reject with notes
- Assessment creation with configurable timer, passing marks, and publication
- Results release control — students cannot see correct answers until released
- Student performance analytics with topic-wise breakdown
- Real-time notifications for new enrollments

### Student Module
- Browse and request enrollment in available courses
- Access only approved enrolled courses
- Topic-by-topic learning progress tracking
- Persistent-timer MCQ assessments (server-side timer survives page refresh)
- Auto-submission when timer expires
- Results with per-question breakdown (shown only after instructor releases)
- Academic progress page with topic-wise score analysis
- Automatic personalized recommendations for topics scoring below 50%
- Learning Recommendations linking directly to relevant materials

### Messaging System
- WhatsApp-style real-time chat using Socket.IO
- Role-based communication permissions:
  - Students → assigned instructors + Admin only
  - Instructors → enrolled students + Admin only
  - Admin → everyone
- Message types: Text, Image, Document (PDF/DOC/PPT/XLS/TXT), Voice recording
- Message reply, delete, typing indicators, online status
- Right-click on conversation to delete chat
- Unread message badge in sidebar

---

## API Endpoints

### Authentication — `/api/auth`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Student self-registration |
| POST | `/login` | Login for all roles |
| GET | `/me` | Get current user profile |
| PUT | `/profile` | Update profile fields |
| PUT | `/password` | Change password (authenticated) |
| POST | `/forgot-password` | Request password reset email |
| POST | `/reset-password` | Reset password with token |
| GET | `/verify-email` | Verify email address |

### Admin — `/api/admin`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/users` | List users with filters |
| POST | `/users` | Create user (any role) |
| PUT | `/users/:id` | Update user |
| DELETE | `/users/:id` | Delete user |
| GET | `/assignments` | List course assignments |
| POST | `/assignments` | Assign instructor to course |
| DELETE | `/assignments/:courseId` | Remove assignment |
| GET | `/enrollment-requests` | List all enrollment requests |
| POST | `/enrollment-requests/:id/approve` | Approve enrollment |
| POST | `/enrollment-requests/:id/reject` | Reject with reason |

### Courses — `/api/courses`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | List courses (role-filtered) |
| POST | `/:id/request-enrollment` | Student requests enrollment |

### Assessments — `/api/assessments`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | List assessments |
| POST | `/` | Create assessment |
| GET | `/:id` | Get assessment details |
| PUT | `/:id` | Update assessment |
| POST | `/:id/publish` | Publish to students |
| POST | `/:id/release-results` | Release results to students |

### Attempts — `/api/attempts`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/start` | Start attempt, record `expires_at` |
| PUT | `/:id/answers` | Save individual answer |
| POST | `/:id/submit` | Submit and trigger auto-grading |
| GET | `/:id` | Get attempt with remaining time |

### Questions — `/api/questions`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | List questions |
| POST | `/generate` | Generate questions via AI |
| PUT | `/:id/approve` | Approve question |
| PUT | `/:id/reject` | Reject with note |
| POST | `/bulk-approve` | Approve multiple at once |

### Chat — `/api/chat`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/contacts` | List contacts I can message |
| GET | `/conversations` | List my conversations |
| POST | `/conversations` | Start or get conversation |
| GET | `/conversations/:id/messages` | Load message history |
| POST | `/conversations/:id/messages` | Send text message |
| POST | `/conversations/:id/upload` | Send file/image/voice |
| DELETE | `/messages/:id` | Delete a message |
| DELETE | `/conversations/:id` | Delete conversation (for me) |
| GET | `/unread` | Total unread count |

---

## Database Design

### Tables (18 total)

| Table | Description |
|---|---|
| `users` | All roles in one table — `role` column distinguishes Admin/Instructor/Student |
| `courses` | Course catalog — `instructor_id` foreign key controls access |
| `enrollments` | Student ↔ Course junction — `status`: PENDING / APPROVED / REJECTED |
| `topics` | Hierarchical course topics with `module_group` and `topic_order` |
| `learning_materials` | Files, links, notes, and text content per topic |
| `questions` | MCQ questions with `status`: PENDING_REVIEW / APPROVED / REJECTED |
| `assessments` | Timed assessments with `passing_marks_pct`, `start_date`, `end_date` |
| `assessment_questions` | Assessment ↔ Question junction with per-question marks |
| `assessment_attempts` | Per-student attempt with `expires_at` for persistent timer |
| `attempt_answers` | Individual answer per question per attempt |
| `recommendations` | Auto-generated topic recommendations when score < 50% |
| `topic_completions` | Student progress per topic — NOT_STARTED / IN_PROGRESS / COMPLETED |
| `material_views` | Tracks which materials each student has viewed |
| `notifications` | System notifications per user with `is_read` flag |
| `instructor_activities` | Audit log of instructor actions |
| `conversations` | Chat conversation metadata |
| `conversation_participants` | User ↔ Conversation membership with `last_read_at` |
| `messages` | Chat messages — TEXT / IMAGE / DOCUMENT / VOICE |
| `message_receipts` | Delivery and read receipt per message per user |
| `password_reset_tokens` | Time-limited tokens for password reset flow |
| `email_verification_tokens` | Time-limited tokens for email verification |

### Key Relationships
```
users ──< enrollments >── courses ──< topics ──< learning_materials
                                            └──< assessments ──< assessment_questions >── questions
                                                        └──< assessment_attempts ──< attempt_answers
users ──< recommendations
users ──< notifications
users ──< conversation_participants >── conversations ──< messages ──< message_receipts
```

---

## AI Integration

The AI service (`backend/src/services/aiService.ts`) uses a two-tier fallback chain:

```
1. Google Gemini API (gemini-2.0-flash)
        ↓ fails or no key
2. Built-in NLP Generator (always works, zero API keys)
```

### Generation Workflow
1. Instructor selects course, topic, difficulty, count, and question style (Theory / Coding / Problem Solving / Mixed)
2. Frontend POSTs to `POST /api/questions/generate`
3. Backend extracts text from the selected learning material (PDF parsed via `pdf-parse`)
4. Material content + topic + difficulty + count sent to Gemini API as a structured prompt
5. Gemini returns JSON array of MCQ objects
6. Backend validates, deduplicates, and saves each question with `status = PENDING_REVIEW`
7. Instructor reviews in Question Bank — approves or rejects with optional note
8. Only `APPROVED` questions can be added to published assessments

### Built-in NLP Bank
`backend/src/services/multiStyleBank.ts` contains 500+ hand-crafted questions across:
- Java Programming (Theory, Coding, Problem Solving)
- Web Development (HTML, CSS, JavaScript)
- Machine Learning (Theory, Math, Applied)
- Data Science (Statistics, Analytics, SQL)

---

## Deployment

### Frontend — Vercel
- Repository: `samatha-reddy18/Student_Learning_and_Performance_Analytics_Platform`
- Root directory: `frontend`
- Build command: `npm run build`
- Output: `dist`
- Environment variable: `VITE_API_URL=https://edupulse-analytics-api.onrender.com/api`
- Auto-deploys on every push to `main`

### Backend — Render
- Defined in `render.yaml` (Render Blueprint)
- Root directory: `backend`
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Health check: `/api/health`
- Node version: 20+

### render.yaml Summary
```yaml
services:
  - type: web
    name: edupulse-analytics-api
    env: node
    rootDir: backend
    buildCommand: npm install && npm run build
    startCommand: npm start

databases:
  - name: edupulse-postgres
    plan: free
    databaseName: edupulse
```

---

## Local Setup

### Prerequisites
- Node.js 20+
- npm 9+
- PostgreSQL 14+ *(optional — embedded PGlite runs automatically without it)*

### Steps

```bash
# 1. Clone
git clone https://github.com/samatha-reddy18/Student_Learning_and_Performance_Analytics_Platform.git
cd Student_Learning_and_Performance_Analytics_Platform

# 2. Install all dependencies
npm run install:all

# 3. Configure backend environment
cp backend/.env.example backend/.env
# Edit backend/.env — set DATABASE_URL if using external PostgreSQL
# Leave DATABASE_URL empty to use embedded PGlite automatically

# 4. Configure frontend environment
cp frontend/.env.example frontend/.env
# Leave VITE_API_URL empty for local dev (uses Vite proxy to localhost:5000)

# 5. Start both servers (runs concurrently)
npm run dev
# Backend:  http://localhost:5000
# Frontend: http://localhost:5173
```

### Production Build
```bash
npm run build
npm start
# Serves both API and frontend at http://localhost:5000
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (default: 5000) |
| `NODE_ENV` | No | `development` or `production` |
| `JWT_SECRET` | **Yes** | Secret key for signing JWT tokens |
| `JWT_EXPIRES_IN` | No | Token expiry (default: `7d`) |
| `DATABASE_URL` | No | PostgreSQL connection string — uses embedded PGlite if empty |
| `AUTO_SEED` | No | Seed demo data on startup (default: `true`) |
| `GEMINI_API_KEY` | No | Google Gemini API key for AI question generation |
| `SMTP_USER` | No | Gmail address for sending emails |
| `SMTP_PASS` | No | Gmail App Password (16-char) |
| `RESEND_API_KEY` | No | Resend.com API key for email delivery |
| `APP_URL` | No | Frontend URL for email reset links |
| `FRONTEND_URL` | No | Allowed CORS origin |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | No | Backend API URL — empty in dev (uses Vite proxy) |

---

## Business Rules

| Rule | Implementation |
|---|---|
| **Persistent assessment timer** | `expires_at` stored in DB at start — backend recalculates remaining time on every request, browser clock is never trusted |
| **Duplicate submission prevention** | `UNIQUE(assessment_id, student_id)` DB constraint + atomic transaction |
| **Answer key hidden until released** | `results_released = false` → correct answers and explanations omitted from API response |
| **AI question review gate** | Assessments with any `PENDING_REVIEW` question cannot be published |
| **Role-based content access** | Instructor sees only assigned course content; Student sees only approved enrolled course content — enforced server-side |
| **Automatic recommendations** | After grading, any topic with score < 50% triggers an upsert into `recommendations` with matching material links |
| **Enrollment workflow** | Student requests → Admin approves/rejects → Instructor and Student both notified |
| **Chat permissions** | Student ↔ enrolled instructor only; Student ↔ Admin always allowed; Instructor ↔ Admin always allowed; Student ↔ Student blocked |

---

## Author

**Daggula Samatha Reddy** — DIGIT IT Internship Technical Assignment  
Platform: EduPulse Analytics  
GitHub: [samatha-reddy18/Student_Learning_and_Performance_Analytics_Platform](https://github.com/samatha-reddy18/Student_Learning_and_Performance_Analytics_Platform)
