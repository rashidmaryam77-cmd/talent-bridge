# TalentBridge AI — Database Architecture & Documentation

## 1. Database Overview

TalentBridge AI uses a relational **SQLite 3** database (`database/backend/database/talent_bridge_ai.db`) containing **21 application tables** (plus two internal tables visible in SQLite tools: `sqlite_sequence` and `_prisma_migrations`).

- **Active Runtime ORM & Backend:** Node.js + Express + TypeScript + **Prisma ORM** (`server/prisma/schema.prisma`), configured via `DATABASE_URL` in `server/.env`.
- **Migrations:** Tracked in `server/prisma/migrations/` (`20261213000000_add_candidate_discoverability` and `20261214000000_add_saved_jobs`), alongside Phase 6 governance columns (`organizations.status`, `professional_fields.status`, `audit_events.details`).
- **Reference / Fresh-Init ORM:** Python SQLAlchemy models in `database/backend/database/models/` (`init_db.py`) are synchronized to the same 21 tables for fresh database creation (`database/backend/main.py` is unused).
- **21-Table Data Dictionary:** See [Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx](Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx) for the full column-by-column specification.
- **ER Diagram Note:** [SE PROJECT ER DIAGRAM.drawio.png](SE%20PROJECT%20ER%20DIAGRAM.drawio.png) illustrates the original 20-table baseline prior to adding `saved_jobs`, `job_seeker_profiles.isDiscoverable`, and Phase 6 governance columns (`organizations.status`, `professional_fields.status`, `audit_events.details`).

---

## 2. Database Architecture by Functional Area

### 2.1 User and Role Management (`users`)
- All accounts—Job Seekers (`JOB_SEEKER`), Employers (`EMPLOYER`), and Administrators (`ADMIN`)—are stored in `users`.
- Authentication verifies bcrypt password hashes (`users.password_hash`) and checks `users.status` (`ACTIVE` or `INACTIVE`). Inactive accounts cannot sign in or access protected routes.
- Role-specific entities link to `users` via `job_seeker_profiles.user_id` (1 : 0..1) and `organizations.owner_user_id` (1 : N). Administrators do not have a separate profile table.

### 2.2 Job Seeker Profiles (`job_seeker_profiles`, `cv_documents`, `skills`, `profile_skills`, `education`, `experience`, `certifications`, `profile_preferred_fields`)
- Each job seeker has at most one `job_seeker_profiles` row (`UNIQUE(user_id)`), including `isDiscoverable` (`BOOLEAN NOT NULL DEFAULT false`) controlling visibility in employer candidate discovery.
- Extended profile fields (phone, headline, current job title, years of experience, employment status, and job preferences) are serialized in `job_seeker_profiles.professional_summary` alongside `location` and `preferred_job_type`.
- `cv_documents` stores metadata, file path, extraction status, and serialized extracted review data (`extracted_text`) for the candidate's latest uploaded PDF/DOCX (`UNIQUE(profile_id)`).
- Structured qualifications live in `education`, `experience`, and `certifications` (each `N : 1` with `job_seeker_profiles`).
- Skills and preferred professional fields use many-to-many junction tables:
  - `profile_skills` connects `job_seeker_profiles` and `skills` (`UNIQUE(profile_id, skill_id)`).
  - `profile_preferred_fields` connects `job_seeker_profiles` and `professional_fields` (`UNIQUE(profile_id, field_id)`).

### 2.3 Employer and Organization Management (`organizations`)
- Each employer organization is stored in `organizations` with `owner_user_id -> users.user_id`.
- Structured organization details (departments, accreditation, primary recruiter, contact email, summary) are stored as JSON in `organizations.description`.
- `organizations.status` enforces `'ACTIVE'` or `'INACTIVE'` (`CHECK (status IN ('ACTIVE', 'INACTIVE'))`, default `'ACTIVE'`). Deactivating an organization blocks publishing/reopening vacancies, excludes its vacancies from seeker job feeds, omits new candidate recommendations, and rejects new applications (`409 Conflict`), while preserving historical vacancies and applications.

### 2.4 Job Vacancies, Requirements, and Bookmarks (`vacancies`, `vacancy_requirements`, `professional_fields`, `saved_jobs`)
- `vacancies` links each job to `organizations` (`organization_id`) and `professional_fields` (`field_id`), with lifecycle `status` (`DRAFT`, `PUBLISHED`, `OPEN`, `ACTIVE`, `CLOSING_SOON`, `CLOSED`).
- Extended vacancy metadata (salary range, work model, experience level, department, openings, application deadline, responsibilities) is serialized in `vacancies.description`.
- `vacancy_requirements` stores each mandatory and preferred criterion (`requirement_type` such as `MANDATORY_SKILL`, `PREFERRED_SKILL`, `MANDATORY_EDUCATION`, `MANDATORY_EXPERIENCE`, `MANDATORY_CERTIFICATION`) with an optional `skill_id -> skills.skill_id`.
- `saved_jobs` stores job seeker bookmarks (`UNIQUE(profile_id, vacancy_id)`).

### 2.5 Deterministic Matching and Eligibility (`matches`, `match_evidence`)
- `matches` stores one latest deterministic evaluation per candidate-vacancy pair (`UNIQUE(profile_id, vacancy_id)`):
  - `eligibility_status`: `'Strong Fit'`, `'Eligible'`, `'Partial Fit'`, or `'Not Eligible'`.
  - `match_score`: `35`–`98` when eligible; `0` when `'Not Eligible'`.
- `match_evidence` stores criterion-level evaluation rows (`evidence_type`: `'MATCHED'`, `'MISSING'`, or `'UNCERTAIN'`), `evidence_text`, `source_reference`, and optional `requirement_id -> vacancy_requirements.requirement_id`.
- **AI Responsibility:** Deterministic rule logic in `server/src/services/matching.service.ts` is the sole authority for `eligibility_status`, `isEligible`, `match_score`, and `match_evidence`. Optional Gemini match explanations (when enabled) are strictly descriptive and never modify eligibility or scores.

### 2.6 Applications, Option 2 Submission, Status History, and Interviews (`applications`, `application_status_history`, `interviews`)
- **Option 2 Business Rule:** Eligibility checking and application permission are separate. Both eligible and ineligible candidates can submit applications to open vacancies at active organizations.
- **Data Flow (`applications -> matches -> match_evidence -> vacancy_requirements`):**
  1. On submission (`POST /api/applications`), `submitSeekerApplication` validates vacancy openness, active organization status, and duplicate application rules (`UNIQUE(profile_id, vacancy_id)`—withdrawn applications may be resubmitted).
  2. Inside a database transaction, `computeAndPersistMatch` computes and persists `matches` and `match_evidence`, then creates/updates `applications` with `match_id` pointing to that `matches` row.
  3. On retrieval (`GET /api/applications`, `GET /api/employer/overview`, `GET /api/employer/applications/:id`), the backend joins `applications -> matches -> match_evidence -> vacancy_requirements -> skills` and reconstructs `eligibilityStatus`, `isEligible`, `matchScore`, `failedMandatoryRequirements` (filtered strictly to mandatory criteria where `status !== 'matched'`), and `criteriaBreakdown` (`matched`, `missing`, `uncertain`, `partial`).
  4. No duplicate eligibility columns were added to `applications`.
- `application_status_history` records every transition (`old_status`, `new_status`, `changed_by_user_id`, `changed_at`).
- `interviews` stores scheduled interview rounds (`UNIQUE(application_id, round_number)`), meeting links, notes, and provider tracking (`meeting_provider`, `meeting_external_id`, `meeting_creation_status`).

### 2.7 Notifications (`notifications`)
- `notifications` stores user-targeted notifications across platform events:
  - `APPLICATION_SUBMITTED` (notifies the employer owner when a candidate applies, including match percentage and eligibility label)
  - `APPLICATION_STATUS_UPDATED` (notifies the job seeker when an employer updates application status)
  - `INTERVIEW_SCHEDULED` (notifies the job seeker when an interview round is scheduled)
  - `CV_PARSED` (mapped for seeker CV completion events)
- Tracks `delivery_status` (`PENDING`, `SENT`, `FAILED`), `sent_at`, `is_read` (`0`/`1`), and `created_at`.

### 2.8 Admin Governance and Audit Logging (`users`, `organizations`, `professional_fields`, `audit_events`)
- Admin functionality has **no separate admin table**; administrators are `users` rows with `role = 'ADMIN'`.
- Admins manage user accounts/roles/statuses (`users`), organizations (`organizations`, including `ACTIVE`/`INACTIVE` status), and professional categories (`professional_fields`, including `configured_rules` and `ACTIVE`/`INACTIVE` status), and read aggregate counts across `vacancies` and `applications`.
- `audit_events` captures `USER` and `SYSTEM` actions (`actor_user_id`, `action`, `target_type`, `target_id`, optional JSON `details`, `created_at`), indexed by `(created_at, audit_id)` and `(target_type, target_id, created_at, audit_id)` for cursor-paginated audit log retrieval.

---

## 3. Keys, Constraints, Indexes, and Integrity

- **Primary Keys:** Every table uses an integer surrogate primary key (`INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT`).
- **Foreign Keys:** Enforced in SQLite (`PRAGMA foreign_keys = ON` in checks/migrations) with `ON DELETE NO ACTION ON UPDATE NO ACTION`.
- **Unique Constraints:**
  - Single-column: `users.email`, `job_seeker_profiles.user_id`, `cv_documents.profile_id`, `skills.skill_name`, `professional_fields.field_name`.
  - Composite: `profile_skills(profile_id, skill_id)`, `profile_preferred_fields(profile_id, field_id)`, `saved_jobs(profile_id, vacancy_id)`, `matches(profile_id, vacancy_id)`, `applications(profile_id, vacancy_id)`, `interviews(application_id, round_number)`.
- **Check Constraints:** `organizations.status IN ('ACTIVE', 'INACTIVE')` and `professional_fields.status IN ('ACTIVE', 'INACTIVE')`.
- **Indexes:** Non-unique indexes exist on all frequently queried foreign keys plus `ix_audit_events_created_at_audit_id` and `ix_audit_events_target_created_at_audit_id` for cursor pagination.
- **Transactional Integrity:** Multi-table writes (account provisioning, CV confirmation, vacancy replacement, match + application submission, status transitions, interview scheduling) execute inside `prisma.$transaction(...)` so partial failures roll back atomically.

---

## 4. Data Storage & Retrieval Notes

- **Active Database Location:** `database/backend/database/talent_bridge_ai.db`
- **Backup & Verification:** Backups are stored in `database/backups/`. Integrity checks (`PRAGMA integrity_check`, `PRAGMA foreign_key_check`) and SHA-256 verification are enforced by `server/tests/phase6-readiness.mjs` and `server/tests/application-eligibility.test.mjs`, both of which operate exclusively on isolated temporary copies in the OS temp directory without mutating the working database.
- **Replacing Vacancy Requirements:** When an employer edits a vacancy's requirements (`replaceVacancyRequirements` in `server/src/services/employer.service.ts`), stale `match_evidence` and `matches` rows for that vacancy are cleaned up and `applications.match_id` is safely set to `NULL` so existing application records remain intact.
