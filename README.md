# EduPulse Analytics — Student Learning & Performance Analytics Platform

A full-stack web application that enables administrators, instructors, and students to manage courses, generate AI-powered MCQ assessments from topics or learning materials, enforce exam integrity (persistent timers, duplicate submission prevention, hidden answer keys), calculate live performance analytics from PostgreSQL records, and deliver personalized learning recommendations.

---

## Submission Details
- **Full Name:** `<Replace with your full name>`
- **Roll Number:** `<Replace with your roll number>`
- **GitHub Repository URL:** `<Replace with public GitHub URL>`
- **Deployed Application URL:** `<Replace with deployed URL>`
- **Demonstration Video Link:** `<Replace with <=15 min narrated video URL>`

---

## Test Login Credentials (All 3 Roles)

| Role | Name | Email | Password | Highlights |
| --- | --- | --- | --- | --- |
| **Admin** | Dr. Kavita Rao | `admin@edupulse.edu` | `Admin@123` | Manage users, courses, enrollments, global analytics & CSV reports |
| **Instructor** | Prof. Arjun Mehta | `arjun.mehta@edupulse.edu` | `Instructor@123` | CS301 & CS305, pending AI review queue, class charts, release results |
| **Instructor** | Dr. Priya Nair | `priya.nair@edupulse.edu` | `Instructor@123` | DS401 (results hidden!) & CS310 |
| **Student** | Rohan Sharma | `rohan.sharma@edupulse.edu` | `Student@123` | Enrolled in CS301/CS305/DS401 (**not** CS310); weak topics (<50%) with live recommendations; unattempted DS401 exam ready for timer test |
| **Student** | Ananya Patel | `ananya.patel@edupulse.edu` | `Student@123` | High performer across all 4 courses |
| **Student** | Vikram Singh | `vikram.singh@edupulse.edu` | `Student@123` | Multiple weak topics for at-risk instructor view |

*(One-click demo login buttons are also provided on the Login page.)*

---

## System Architecture

```mermaid
flowchart LR
  U["Browser (React 18 + Vite + Tailwind + Recharts)"] -->|REST + JWT Bearer| API["Express 5 REST API (TypeScript)"]
  API --> AUTH["JWT Auth & RBAC Middleware"]
  API --> AI["AI Question Service (Gemini / OpenAI / Built-in NLP)"]
  API --> GRADE["Transactional Auto-Grading & Timer Engine"]
  API --> REC["Personalized Recommendation Engine (<50% Topics)"]
  API --> DB[("PostgreSQL (DATABASE_URL or Embedded PGlite WASM)")]
  API --> FS["Uploads Storage (PDF/TXT/MD Text Extraction)"]
```

---

## Modules & Technology Stack

### Technology Stack
| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS v4, React Router v7, Recharts, Lucide React, Axios |
| **Backend** | Node.js (v20+), Express 5, TypeScript, Zod validation, JWT (`jsonwebtoken`), `bcryptjs`, Multer, `pdf-parse`, Helmet, CORS |
| **Database** | **PostgreSQL** (`pg` Pool for production via `DATABASE_URL`; automatic embedded PostgreSQL 16 via `@electric-sql/pglite` when `DATABASE_URL` is blank so evaluators can run locally with zero DB setup) |
| **AI Integration** | Google Gemini API (`gemini-2.0-flash`) / OpenAI API (`gpt-4o-mini`) + **Built-in NLP Concept Extractor & MCQ Generator** fallback (zero API keys required!) |
| **Reporting** | Live SQL aggregations + CSV export (`GET /api/reports/*?format=csv`) + print-friendly report views |
| **Deployment** | Single-server production build (`backend/dist` serves `frontend/dist`) with `render.yaml` Blueprint |

### Application Modules
1. **Authentication & RBAC Module** (`routes/auth.ts`, `middleware/auth.ts`) — JWT login, student self-registration, salted bcrypt hashing, role guards (`ADMIN`, `INSTRUCTOR`, `STUDENT`).
2. **Admin Management Module** (`routes/admin.ts`, `pages/admin/*`) — User CRUD, course CRUD, instructor assignment, student enrollments & unenrollments.
3. **Course & Learning Material Module** (`routes/courses.ts`, `routes/materials.ts`, `services/materialParser.ts`) — Enrollment-gated course access, file uploads (PDF/TXT/MD/CSV/JSON), inline study notes, external links, automatic text extraction for AI generation.
4. **AI Question Generation & Review Queue** (`routes/questions.ts`, `services/aiService.ts`, `pages/instructor/AIQuestionStudioPage.tsx`) — Topic-based and material-based MCQ generation. Saves every generated item as `PENDING_REVIEW`. Supports edit, approve, reject, and bulk approve.
5. **Assessment Management Module** (`routes/assessments.ts`) — Configurable duration, passing marks (%), publication gating (blocks publishing if any linked AI question is unapproved), and results release toggle.
6. **Online MCQ Assessment Engine** (`routes/attempts.ts`, `pages/student/TakeAssessmentPage.tsx`) — Authoritative server-side timer (`started_at`, `expires_at`) synced on load/refresh, auto-save answers, question palette, auto-submission on timeout, and DB-level duplicate prevention (`UNIQUE(assessment_id, student_id)` + atomic transactional update).
7. **Auto-Grading & Result Privacy Module** (`services/gradingService.ts`, `pages/student/AssessmentResultPage.tsx`) — Transactional grading, pass/fail calculation, topic-wise breakdowns, and strict concealment of correct answers/explanations until `results_released = true`.
8. **Analytics & Personalized Recommendations** (`services/analyticsService.ts`, `services/recommendationService.ts`) — 100% live PostgreSQL aggregations for Admin, Instructor, and Student dashboards; automatic recommendations whenever a student scores **< 50%** in any topic, linking directly to matching course materials.
9. **Search, Filtering & Reporting** (`routes/reports.ts`, `pages/shared/ReportsPage.tsx`) — Search/filter across users, courses, materials, questions, assessments, and 1-click CSV export.
10. **Fictional Demonstration Data Seeder** (`backend/src/db/seed.ts`) — Idempotent seed with 9 users, 4 courses, 10 learning materials, 25 questions (approved + pending AI), 4 assessments, and 14 completed graded attempts.

---

## Local Installation & Execution

### Prerequisites
- Node.js 20+ and npm
- *(Optional)* External PostgreSQL 14+ instance (if omitted, embedded PostgreSQL via PGlite initializes automatically in `backend/data/pgdata`)

### Steps
```bash
# 1. Clone the repository
git clone <your-repo-url>
cd Student_Learning_and_Performance_Analytics_Platform

# 2. Install all dependencies (root, backend, frontend)
npm run install:all

# 3. Configure environment variables (optional for zero-config local run)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 4. Run database migrations & seed demo data
# (Also runs automatically on server startup when AUTO_SEED=true)
npm run db:migrate
npm run db:seed

# 5. Start backend (http://localhost:5000) and frontend (http://localhost:5173)
npm run dev
```

### Production Build & Single-Server Start
```bash
npm run build
npm run start
```
The compiled Express server serves both `/api/*` endpoints and the production React bundle (`frontend/dist`) on `http://localhost:5000`.

---

## Requirement & Business Rule Completion Checklist

- [x] User authentication & RBAC (Admin, Instructor, Student)
- [x] Course & learning material management (file upload, notes, external links)
- [x] AI-generated MCQ questions from topics, difficulty levels, or learning materials
- [x] Instructor review, editing, approval/rejection of AI-generated questions
- [x] Online MCQ assessments with configurable duration & passing marks
- [x] Automatic grading & result generation
- [x] Student, Instructor & Admin dashboards with Recharts topic-wise analytics
- [x] Personalized learning recommendations for topics scoring below 50%
- [x] Search, filtering & CSV reporting
- [x] **Business Rule:** Students can access only their enrolled courses (enforced server-side)
- [x] **Business Rule:** Assessment timers continue accurately after page refresh (server `expires_at` sync)
- [x] **Business Rule:** Duplicate assessment submissions prevented (DB `UNIQUE` constraint + transactional `FOR UPDATE` guard returning HTTP `409`)
- [x] **Business Rule:** Correct answers hidden until results are released (stripped from API payloads during attempt AND on result screen when `results_released = false`)
- [x] **Business Rule:** AI-generated questions must be approved by instructor before publishing (enforced on attach and publish endpoints)
- [x] **Business Rule:** Performance statistics calculated strictly from actual PostgreSQL records
- [x] **Business Rule:** Students scoring below 50% in a topic receive relevant learning recommendations linked to course materials
- [x] Works without evaluators providing personal API keys or paid subscriptions

---

## AI Usage Declaration
- **Development Assistance:** AI coding assistance was used to scaffold project structure, TypeScript routes, React UI components, and documentation; all business rules, database constraints, and flows were reviewed, compiled, and tested end-to-end.
- **Runtime AI Integration:** The platform uses Google Gemini (`GEMINI_API_KEY`) or OpenAI (`OPENAI_API_KEY`) when configured. When no external key is supplied, the built-in deterministic NLP concept-extraction engine parses uploaded material sentences/definitions and generates contextual MCQs locally so evaluators never need paid API keys.

---

## Assumptions & Known Limitations
- **Single attempt per student per assessment:** Enforced by `UNIQUE(assessment_id, student_id)` to guarantee duplicate submission prevention.
- **Embedded PostgreSQL mode:** When `DATABASE_URL` is empty, PGlite runs PostgreSQL 16 in WASM persisted to `backend/data/pgdata`. For multi-instance cloud hosting, set `DATABASE_URL` to a managed PostgreSQL instance (Render Postgres, Neon, or Supabase).
- **Local file uploads:** Uploaded learning materials are stored on local disk (`backend/uploads/`) alongside extracted text stored in PostgreSQL. On ephemeral free cloud hosts, binary files reset on container restart (extracted `content_text` remains preserved in PostgreSQL).
- **Built-in NLP fallback:** While genuinely grounded in uploaded material text and CS/DBMS/ML/Web concept banks, it is rule-based rather than a large language model; connecting `GEMINI_API_KEY` unlocks open-domain LLM question generation.
- **Self-registration role:** Public registration creates `STUDENT` accounts only; `INSTRUCTOR` and `ADMIN` accounts are provisioned by administrators.

---

## Deployment Guide (Render Blueprint)
1. Push the repository to GitHub (keep private during development; switch to public before submission).
2. In Render, select **New → Blueprint** and connect the GitHub repository (`render.yaml` provisions PostgreSQL + Web Service automatically).
3. Optionally add `GEMINI_API_KEY` in Render Environment Variables (not required — built-in NLP generator works out of the box).
4. Once deployed, verify `/api/health`, login with all three demo credentials, and record your narrated walkthrough video (<=15 minutes).
