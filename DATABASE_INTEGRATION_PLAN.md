# TalentBridge AI — Database Integration & Current Implementation Plan

> **Current status (documentation snapshot):** The SQLite database is synchronized with the Prisma and SQLAlchemy models (21 application tables). The Express + TypeScript backend and React frontend contain implementation for the platform's core candidate, employer, matching, application, notification, and administration workflows. The project is in the **system-wide verification, testing, documentation, and final preparation stage**. This document describes implemented code areas; it does not claim every feature has passed manual or end-to-end testing.
>
> **Important application rule:** Candidates are allowed to submit an application even when the deterministic eligibility assessment marks them ineligible. Eligibility is displayed separately and does not itself block submission (Option 2).

---

## 1. Existing Technology Stack

| Layer | Technology | Current role |
| :--- | :--- | :--- |
| **Frontend** | React 18 + TypeScript + Vite + Tailwind CSS | Candidate, employer, and administration user interfaces; hash-based SPA routing in `src/App.tsx` |
| **Backend API** | Node.js + Express + TypeScript | Active REST API in `server/` (ES modules / NodeNext) |
| **ORM** | Prisma ORM 6 | Runtime database access through `server/prisma/schema.prisma` |
| **Reference database models** | Python + SQLAlchemy | Reference models and optional fresh-database initializer under `database/backend/database/`; synchronized to the 21-table schema |
| **Validation** | Zod | Environment and request validation |
| **Authentication** | `bcryptjs`, `jsonwebtoken`, cookie parser | Password hashing, JWT-based authentication, cookie handling, and role guards |
| **Security middleware** | Helmet, CORS, `express-rate-limit`, CSRF middleware | Security headers, origin restrictions, request rate limits, and CSRF checks on protected mutations |
| **Database** | SQLite 3 | Existing database at `database/backend/database/talent_bridge_ai.db` |
| **Optional AI integration** | Google Gemini (optional configuration) | Optional CV/match explanation capabilities; deterministic matching and eligibility remain the governing logic |

---

## 2. Database File Location & Engine

- **Database engine:** SQLite 3.
- **Active database:** `database/backend/database/talent_bridge_ai.db` (relative to the project root).
- **Runtime backend:** `server/` is the active Express + Prisma API.
- **Reference/fresh-database path:** `database/backend/database/models/` contains the SQLAlchemy models and `database/backend/database/init_db.py` is available for initializing a new database; it is not a second active API server.
- **Application tables:** 21 application tables, plus SQLite/Prisma internal tables where applicable.
- **Schema synchronization:** The SQLite database, Prisma schema, and SQLAlchemy reference models are intended to describe the same 21 application tables. Back up the active database before applying migrations; do not reset the existing database as part of routine setup.

---

## 3. Database Tables & Relationships (21 Application Tables)

The following is the documented application schema. The Prisma schema and active SQLite database are the runtime sources to check when making future changes.

| # | Table | Primary key | Key relationships |
| :---: | :--- | :--- | :--- |
| 1 | `users` | `user_id` | 1:1 `job_seeker_profiles`; 1:N `organizations`, `notifications`, `audit_events`, `application_status_history` |
| 2 | `job_seeker_profiles` | `profile_id` | Unique FK `user_id` -> `users`; `isDiscoverable` defaults to `false`; 1:1 `cv_documents`; 1:N education, experience, certifications, profile skills/preferences, saved jobs, matches, applications |
| 3 | `cv_documents` | `cv_id` | Unique FK `profile_id` -> `job_seeker_profiles` |
| 4 | `skills` | `skill_id` | Unique `skill_name`; 1:N `profile_skills`, `vacancy_requirements` |
| 5 | `profile_skills` | `profile_skill_id` | Unique (`profile_id`, `skill_id`); FKs to profiles and skills |
| 6 | `education` | `education_id` | FK `profile_id` -> `job_seeker_profiles` |
| 7 | `experience` | `experience_id` | FK `profile_id` -> `job_seeker_profiles` |
| 8 | `certifications` | `certification_id` | FK `profile_id` -> `job_seeker_profiles` |
| 9 | `professional_fields` | `field_id` | Unique `field_name`; status field; 1:N profile preferences and vacancies |
| 10 | `profile_preferred_fields` | `preference_id` | Unique (`profile_id`, `field_id`); FKs to profiles and professional fields |
| 11 | `organizations` | `organization_id` | FK `owner_user_id` -> `users`; status field; 1:N vacancies |
| 12 | `vacancies` | `vacancy_id` | FKs to organizations and professional fields; 1:N requirements, saved jobs, matches, applications |
| 13 | `vacancy_requirements` | `requirement_id` | FK to vacancy and optional FK to skill; 1:N match evidence |
| 14 | `matches` | `match_id` | Unique (`profile_id`, `vacancy_id`); FKs to profiles and vacancies; 1:N evidence and optional application links |
| 15 | `match_evidence` | `evidence_id` | FK to match and optional FK to vacancy requirement |
| 16 | `applications` | `application_id` | Unique (`profile_id`, `vacancy_id`); FKs to profile, vacancy, and optional match; 1:N status history and interviews |
| 17 | `application_status_history` | `history_id` | FKs to applications and the user who changed the status |
| 18 | `interviews` | `interview_id` | Unique (`application_id`, `round_number`); FK to application |
| 19 | `notifications` | `notification_id` | FK `user_id` -> `users` |
| 20 | `audit_events` | `audit_id` | Optional FK `actor_user_id` -> `users`; optional `details` metadata |
| 21 | `saved_jobs` | `saved_job_id` | Unique (`profile_id`, `vacancy_id`); FKs to profiles and vacancies |

---

## 4. Backend Architecture (`server/`)

The backend is organized by routes, controllers, services, validation, and shared middleware/utilities. The current source tree includes:

```text
server/src/
├── config/          # environment validation and Prisma client
├── controllers/     # admin, applications, auth, CV, employer, health,
│                    # jobs, notifications, and profile controllers
├── middleware/      # authentication/role guards, CSRF, error handling,
│                    # rate limiting, and request validation
├── routes/          # admin, applications, auth, CV, employer, health,
│                    # jobs, notifications, professional fields, and profile
├── scripts/         # administrator and professional-field seed scripts
├── services/        # admin, applications, audit, auth, CV, employer,
│                    # Gemini, health, jobs, matching, notifications,
│                    # professional fields, profile, and vacancy seeding
├── types/           # authentication and Express request types
├── utils/           # application errors, JWT, and metadata helpers
├── validators/      # Zod schemas for supported request areas
├── app.ts           # Express middleware and API router setup
└── server.ts        # HTTP server startup and shutdown handling
```

This tree documents the source modules present in the project archive. Presence of a module does not, by itself, prove that every path has been manually tested.

---

## 5. Prisma Configuration

- **Schema:** `server/prisma/schema.prisma`.
- **Provider:** `sqlite`.
- **Datasource:** `DATABASE_URL` is read from validated backend environment configuration.
- **Database URL example:**
  ```env
  DATABASE_URL="file:../../database/backend/database/talent_bridge_ai.db"
  ```
- **Migrations:** Stored under `server/prisma/migrations/`. The archive includes the candidate discoverability and saved-jobs migrations documented in the Phase 1 report below.
- **Safe workflow:** Back up the active SQLite database, inspect `npx prisma migrate status`, apply only intended migrations, regenerate Prisma Client, and run the relevant checks. Do not use destructive reset commands against the project database.

---

## 6. Environment Variable Requirements

The backend validates its environment in `server/src/config/env.ts`. Confirm that the local `.env` values are configured; never commit real secrets.

| Variable | Required | Default / example | Purpose |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | No | `development` | Runtime mode: development, test, or production |
| `PORT` | No | `5000` | API server port |
| `DATABASE_URL` | **Yes** | `file:../../database/backend/database/talent_bridge_ai.db` | SQLite database location |
| `CORS_ORIGIN` | No | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | General API rate-limit window |
| `RATE_LIMIT_MAX` | No | `100` | General API request limit per window |
| `AUTH_LOGIN_RATE_LIMIT_WINDOW_MS` | No | `900000` | Authentication rate-limit window |
| `AUTH_LOGIN_RATE_LIMIT_MAX` | No | `10` | Authentication request limit per window |
| `JWT_SECRET` | **Yes** | Strong random secret (minimum 16 characters) | JWT signing secret |
| `JWT_EXPIRES_IN` | No | `8h` | JWT lifetime |
| `AUTH_COOKIE_NAME` | No | `tb_auth_token` | Authentication cookie name |
| `CSRF_COOKIE_NAME` | No | `tb_csrf_token` | CSRF cookie name |
| `GEMINI_API_KEY` | No | Not set | Optional Gemini integration key |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model identifier |
| `GEMINI_ALLOW_CV_TEXT` | No | `false` | Explicitly enables sending CV text to Gemini when configured |
| `GEMINI_ALLOW_MATCH_EXPLANATIONS` | No | `false` | Explicitly enables Gemini-assisted match explanations when configured |

Frontend configuration:

| Variable | Required | Default / example | Purpose |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | No | `http://localhost:5000/api` | Backend API base URL used by the frontend API client |

---

## 7. Backend API Routes Present in the Source

The API router is mounted at `/api` in `server/src/app.ts`. The following paths and methods are registered in the route files in the supplied project archive. Authentication labels describe the middleware attached in those files; they are not a substitute for runtime testing.

| Method | Path | Access / middleware | Purpose |
| :---: | :--- | :--- | :--- |
| GET | `/api/health` | Public | Server health |
| GET | `/api/health/database` | Public | Database connectivity status |
| GET | `/api/auth/csrf-token` | Public | Obtain CSRF token |
| POST | `/api/auth/register` | Public; register rate limit + validation | Register account |
| POST | `/api/auth/login` | Public; login rate limit + validation | Authenticate user |
| POST | `/api/auth/logout` | Authenticated + CSRF | Log out |
| GET | `/api/auth/me` | Authenticated | Current user/session details |
| PATCH | `/api/auth/password` | Authenticated + CSRF + validation | Change password |
| GET | `/api/auth/access/job-seeker` | Job-seeker role | Verify job-seeker access |
| GET | `/api/auth/access/employer` | Employer role | Verify employer access |
| GET | `/api/auth/access/admin` | Admin role | Verify admin access |
| GET | `/api/profile` | Job-seeker role | Read candidate profile |
| PUT | `/api/profile` | Job-seeker role + CSRF + validation | Update candidate profile |
| PATCH | `/api/profile/discoverability` | Job-seeker role + CSRF + validation | Update discoverability setting |
| DELETE | `/api/profile` | Job-seeker role + CSRF | Delete candidate profile |
| GET | `/api/professional-fields` | Public | List active professional fields |
| GET | `/api/cv` | Job-seeker role | Read CV information |
| GET | `/api/cv/download` | Job-seeker role | Download CV |
| DELETE | `/api/cv` | Job-seeker role + CSRF | Delete CV |
| POST | `/api/cv/upload` | Job-seeker role + CSRF + validation | Upload CV |
| POST | `/api/cv/confirm` | Job-seeker role + CSRF + validation | Confirm CV extraction/details |
| GET | `/api/jobs` | Job-seeker role | List/recommend jobs |
| GET | `/api/jobs/saved` | Job-seeker role | List saved jobs |
| GET | `/api/jobs/:id` | Job-seeker role | Get job details |
| POST | `/api/jobs/:id/save` | Job-seeker role + CSRF | Save/unsave a job |
| GET | `/api/applications` | Job-seeker role | List candidate's applications |
| POST | `/api/applications` | Job-seeker role + CSRF + validation | Submit an application |
| POST | `/api/applications/:id/withdraw` | Job-seeker role + CSRF + validation | Withdraw an application |
| GET | `/api/employer/overview` | Employer role | Employer dashboard overview |
| GET | `/api/employer/organization` | Employer role | Read organization details |
| PUT | `/api/employer/organization` | Employer role + CSRF + validation | Update organization |
| POST | `/api/employer/vacancies/extract` | Employer role + CSRF + validation | Extract vacancy requirements |
| POST | `/api/employer/vacancies` | Employer role + CSRF + validation | Create vacancy |
| PUT | `/api/employer/vacancies/:id` | Employer role + CSRF + validation | Update vacancy |
| PATCH | `/api/employer/vacancies/:id/status` | Employer role + CSRF + validation | Change vacancy status |
| GET | `/api/employer/applications/:id` | Employer role | Read application details |
| PATCH | `/api/employer/applications/:id/status` | Employer role + CSRF + validation | Update application status |
| POST | `/api/employer/applications/:id/interviews` | Employer role + CSRF + validation | Schedule an interview |
| GET | `/api/notifications` | Authenticated | List notifications |
| PATCH | `/api/notifications/:id/read` | Authenticated + CSRF + validation | Mark notification as read |
| POST | `/api/notifications/read-all` | Authenticated + CSRF | Mark all notifications as read |
| GET | `/api/admin/overview` | Admin role | Admin dashboard overview |
| GET | `/api/admin/audit-events` | Admin role + validation | List audit events |
| POST | `/api/admin/users` | Admin role + CSRF + validation | Create user |
| PUT | `/api/admin/users/:id` | Admin role + CSRF + validation | Update user |
| PATCH | `/api/admin/users/:id/status` | Admin role + CSRF + validation | Change user status |
| PATCH | `/api/admin/users/:id/role` | Admin role + CSRF + validation | Change user role |
| PUT | `/api/admin/organizations/:id` | Admin role + CSRF + validation | Update organization |
| PATCH | `/api/admin/organizations/:id/status` | Admin role + CSRF + validation | Change organization status |
| POST | `/api/admin/fields` | Admin role + CSRF + validation | Create professional field |
| PUT | `/api/admin/fields/:id` | Admin role + CSRF + validation | Update professional field |
| PATCH | `/api/admin/fields/:id/status` | Admin role + CSRF + validation | Change professional-field status |

---

## 8. Startup & Local Verification Instructions

### Backend (`server/`)

```bash
cd server
npm install
npm run prisma:generate
npm run typecheck
npm run build
npm start
```

For development with automatic reload: `npm run dev`.

### Frontend (project root)

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
npm run preview
```

Typical local URLs:
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Health endpoint: `http://localhost:5000/api/health`
- Database health endpoint: `http://localhost:5000/api/health/database`

PowerShell note: if script execution blocks `npm`/`npx`, use `npm.cmd`/`npx.cmd` rather than changing the machine execution policy solely for this project.

---

## 9. Frontend Integration Areas

The project README and frontend source identify candidate, employer, and administration interfaces. The backend API includes corresponding route groups. The main integration areas are:

1. **Authentication:** registration, login, session/current-user handling, logout, and role-aware access.
2. **Candidate profile:** profile information and discoverability preferences.
3. **CV management:** upload, extraction confirmation, viewing, downloading, and deletion.
4. **Job discovery:** job listing/details, recommendations/matching information, and saved jobs.
5. **Applications:** application submission, withdrawal, application tracking, and eligibility information.
6. **Employer portal:** organization profile, dashboard overview, vacancy creation/editing/status, applicant details, and application status updates.
7. **Recruitment:** interview scheduling and recruitment workflow.
8. **Notifications:** listing and read-state updates.
9. **Administration:** overview, user/role/status management, organization management, professional-field management, and audit-event viewing.

**Verification note:** The route files establish that these backend API paths are registered. Confirm the corresponding frontend screens and complete user journeys manually before marking each area fully tested. The Option 2 rule must remain intact: ineligible candidates can still submit applications, with eligibility shown separately.

---

## 10. Current Testing Status & Remaining Work

The project archive contains the following test assets:

- `server/tests/application-eligibility.test.mjs` — application eligibility and submission scenarios.
- `server/tests/phase6-readiness.mjs` — database/readiness checks using isolated database fixtures.

The earlier Phase 1 report records successful Prisma validation/client generation, backend typecheck/build, database integrity checks, and readiness checks at that point in time. Those historical results should not be interpreted as proof that every current feature or complete workflow has passed testing.

### Remaining verification checklist

- [ ] Run the full available backend test suite and record exact results.
- [ ] Run backend typecheck and build from the current checkout.
- [ ] Run frontend production build from the current checkout.
- [ ] Test registration, login, logout, session restoration, and role restrictions.
- [ ] Test candidate profile and CV upload/extraction flows.
- [ ] Test job discovery, matching explanations, and saved-job operations.
- [ ] Test eligible and ineligible application submissions, duplicate prevention, closed vacancies, and inactive organizations.
- [ ] Test employer organization/vacancy management, applicant review, status changes, and interview scheduling.
- [ ] Test notifications and admin operations.
- [ ] Perform manual browser testing for loading, empty, success, and error states.
- [ ] Review security configuration, authorization boundaries, CSRF behavior, and production secrets.
- [ ] Verify setup instructions on a clean environment and prepare deployment/demo configuration.
- [ ] Ensure the ER diagram, Data Dictionary, Prisma schema, SQLite database, and SQLAlchemy models agree.

Do not mark a checklist item complete until the relevant command or workflow has actually been run and its result recorded.

---

## 11. Maintenance & Future Changes

- Make schema changes through reviewed, additive Prisma migrations where possible; keep SQLAlchemy reference models synchronized.
- Back up the active SQLite database before schema changes.
- Avoid runtime ad-hoc `CREATE TABLE` statements for application schema management.
- Keep secrets in local environment files or deployment secret configuration; do not commit `.env` files or real API keys.
- Keep deterministic mandatory eligibility and match calculations authoritative. Optional Gemini-generated text must not change eligibility outcomes or application permission.
- Update this plan whenever routes, schema, configuration, or implementation status changes.

---

## 12. Historical Phase 1 Synchronization & Verification Report (2026-12-14)

> This section records the database synchronization work and checks performed on that date. It is a historical record, not a statement that the entire application is currently fully tested.

- **Initial Database Condition:**
  - Single active SQLite database at `database/backend/database/talent_bridge_ai.db` (`266,240` bytes; no `-wal`, `-shm`, or `-journal` sidecars), matching both `server/.env` (`DATABASE_URL="file:../../database/backend/database/talent_bridge_ai.db"`) and `database/backend/database/connection.py`.
  - Pre-existing records: `users` (`1`), `job_seeker_profiles` (`1`), `professional_fields` (`10`), `profile_preferred_fields` (`1`), `audit_events` (`3`), and `0` rows in the remaining tables (including `saved_jobs`).
  - `PRAGMA integrity_check` returned `ok` and `PRAGMA foreign_key_check` returned `0` violations.
- **Problems Discovered:**
  1. `job_seeker_profiles.isDiscoverable` existed in `server/prisma/schema.prisma`, `database/backend/database/models/job_seeker_profile.py`, and `server/prisma/migrations/20261213000000_add_candidate_discoverability/migration.sql`, but was missing from `talent_bridge_ai.db`, and `_prisma_migrations` had not been initialized yet.
  2. `saved_jobs` existed in `talent_bridge_ai.db` (created at runtime by `ensureSavedJobsTable()` in `server/src/services/vacancySeed.service.ts`) without foreign keys or separate indexes, and was missing from `server/prisma/schema.prisma` and `database/backend/database/models/`.
  3. `server/node_modules/.prisma/client/` contained leftover `.tmp` query-engine files and a cached `schema.prisma` lacking `isDiscoverable`.
  4. `server/tests/phase6-readiness.mjs` asserted `20` models/tables, whereas synchronizing `saved_jobs` brings the application model count to `21`.
  5. Note on cross-ORM types across the 20 original tables: `education.start_date` and `education.end_date` are declared as `Date` in SQLAlchemy (`education.py`) vs. `DATETIME` in SQLite and `DateTime?` in `schema.prisma` (compatible in SQLite).
- **Backup Location:**
  - `database/backups/talent_bridge_ai.before-phase1-20261214-212135.db` (SHA-256: `5e00601b16ede7afaea21d56862a1f8211ab6a473807305e5b8d1797cc36c379`; verified `PRAGMA integrity_check` = `ok`, `PRAGMA foreign_key_check` = `0`).
- **Migrations Applied:**
  - `20261213000000_add_candidate_discoverability`: Applied `ALTER TABLE "job_seeker_profiles" ADD COLUMN "isDiscoverable" BOOLEAN NOT NULL DEFAULT false;` and recorded via `npx prisma migrate resolve --applied 20261213000000_add_candidate_discoverability`.
  - `20261214000000_add_saved_jobs`: Created and applied via `npx prisma migrate deploy` to rebuild `saved_jobs` (`0` existing rows) with `NOT NULL` PK, foreign keys to `job_seeker_profiles(profile_id)` and `vacancies(vacancy_id)`, `UNIQUE(profile_id, vacancy_id)`, and indexes `ix_saved_jobs_profile_id` / `ix_saved_jobs_vacancy_id`.
- **Files Modified / Added:**
  - `database/backend/database/models/saved_job.py` (added `SavedJob` SQLAlchemy model)
  - `database/backend/database/models/__init__.py`, `job_seeker_profile.py`, `vacancy.py`, `database/backend/database/init_db.py`
  - `server/prisma/schema.prisma` (added `saved_jobs` model and relations)
  - `server/prisma/migrations/20261214000000_add_saved_jobs/migration.sql` (added migration)
  - `server/src/services/jobs.service.ts` (removed runtime `ensureSavedJobsTable()` calls; switched `saved_jobs` queries to `prisma.saved_jobs`)
  - `server/src/services/vacancySeed.service.ts` (replaced runtime `CREATE TABLE` DDL with deprecated no-op)
  - `server/tests/phase6-readiness.mjs` (updated `20` -> `21` model/table assertions)
  - `DATABASE_INTEGRATION_PLAN.md`, `database/README.md`, `README.md`
- **Prisma Client Generation Result:**
  - `npx prisma validate`, `npm run prisma:generate` (Prisma Client `v6.19.3`), `npm run typecheck`, and `npm run build` all succeeded with exit code `0`.
- **Database Verification Results (Phase 1D):**
  - Verified Prisma connection and `PRAGMA database_list` target (`database/backend/database/talent_bridge_ai.db`).
  - Verified all `21` application tables + `_prisma_migrations` exist (`tablesDetected: 22`).
  - Verified `PRAGMA integrity_check` = `ok` and `PRAGMA foreign_key_check` = `0`.
  - Using safe synthetic test records (cleaned up in `finally` with real user data untouched): verified default values (`isDiscoverable = false`, `created_at`, `organizations.status = 'ACTIVE'`), `isDiscoverable` read/update (`false -> true -> false`), `saved_jobs` Prisma CRUD and `jobs.service.ts` list/toggle operations, primary key generation, unique constraint enforcement (`P2002`), and foreign-key enforcement (`P2003`).
- **Remaining Notes / Potential Problems:**
  - `server/tests/phase6-readiness.mjs` was subsequently updated to exclude `_prisma_migrations` from application table counts and apply the Phase 1 migrations in `--older` mode; both `--older` and `--fresh` checks passed after Phase 1.
  - `database/docs/Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx` has been updated to the full 21-table specification (synchronized with Prisma, SQLite, Option 2 application/eligibility flow, and Phase 6 governance), and `database/docs/DATABASE_DOCUMENTATION.md` provides the updated database architecture and storage/retrieval guide. `database/docs/SE PROJECT ER DIAGRAM.drawio.png` was still the original 20-table visual baseline at the time of this Phase 1 report. The ER diagram has since been updated separately; verify the latest diagram file before submission.
- **Commands Used:**
  - `npx prisma --version`, `npx prisma validate`, `npx prisma migrate status`
  - `npx prisma migrate resolve --applied 20261213000000_add_candidate_discoverability`
  - `npx prisma migrate deploy`
  - `npm run prisma:generate`, `npm run typecheck`, `npm run build`
  - Python `sqlite3` backup/SHA-256/migration rehearsal/schema inspection and Node.js verification script against compiled `server/dist/`

---

## 11. Recommended Next Implementation Phase (Phase 2 — Authentication & RBAC)

After approval, **Phase 2** should implement:
1. `POST /api/auth/register` (Job Seeker and Employer registration with `bcryptjs` password hashing, Zod validation, and automatic creation of `job_seeker_profiles` or `organizations` + `audit_events`).
2. `POST /api/auth/login` (credential verification against `users.password_hash` and JWT issuance via `jsonwebtoken`).
3. `GET /api/auth/me` and `POST /api/auth/logout` with JWT authentication middleware and role-based authorization guards (`job_seeker`, `employer`, `admin`).
4. Connecting `LoginPage.tsx`, `RegistrationPage.tsx`, and `App.tsx` session hydration to the Express auth API.
