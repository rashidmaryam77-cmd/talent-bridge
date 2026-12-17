# TalentBridge AI Database Setup & Maintenance

## Overview (Active Prisma Backend vs. Legacy/Reference SQLAlchemy)

- **Active runtime database & ORM:** The Node.js + Express backend in `server/` uses **Prisma** ([schema.prisma](../server/prisma/schema.prisma) and [migrations/](../server/prisma/migrations/)) at runtime against the SQLite database at:
  `database/backend/database/talent_bridge_ai.db`
- **Connection setting:** `server/.env` configures `DATABASE_URL="file:../../database/backend/database/talent_bridge_ai.db"` (Prisma resolves `file:` URLs relative to `server/prisma/schema.prisma`).
- **Legacy/reference SQLAlchemy models:** The Python models in `database/backend/database/models/` (`database/backend/main.py` is empty and unused) are kept synchronized with Prisma as the reference ORM schema and optional fresh-database initializer ([init_db.py](backend/database/init_db.py)).
- **Backups:** Safety backups live in `database/backups/` (for example, `database/backups/talent_bridge_ai.before-phase1-20261214-212135.db`). Never open or modify a backup file as the live database.

### Safety Rules Before Any Database Work

1. Stop the Express API and any other writers, and close DB Browser for SQLite (or keep it read-only) so the `.db` file is not locked.
2. Check `database/backend/database/` for SQLite `-wal`, `-shm`, or `-journal` sidecars; resolve open transactions before copying.
3. Make a uniquely named backup in `database/backups/`, verify matching SHA-256 hashes, and run `PRAGMA integrity_check;` and `PRAGMA foreign_key_check;` on the backup read-only.
4. Never delete, recreate, or reset the active database (`prisma migrate reset` or `prisma db push --force-reset`).

---

## The 21 Application Tables (Why DB Browser Shows 23)

The TalentBridge AI database contains **21 application tables**:

1. `users` — Registered user accounts (`JOB_SEEKER`, `EMPLOYER`, `ADMIN`)
2. `job_seeker_profiles` — Candidate profiles (includes `isDiscoverable`, `BOOLEAN NOT NULL DEFAULT false`, stored as `0`/`1` in SQLite; controlled via `PATCH /api/profile/discoverability` to opt into employer candidate discovery)
3. `cv_documents` — Latest uploaded CV metadata and extraction status
4. `skills` — Reusable skill catalog
5. `profile_skills` — Candidate-to-skill associations
6. `education` — Candidate education history
7. `experience` — Candidate work history
8. `certifications` — Candidate certifications
9. `professional_fields` — Admin-managed domain/field catalog and rules
10. `profile_preferred_fields` — Candidate preferred professional fields
11. `organizations` — Employer organizations
12. `vacancies` — Job listings posted by organizations
13. `vacancy_requirements` — Mandatory and preferred vacancy criteria
14. `saved_jobs` — Job seeker vacancy bookmarks (`SavedJob` model: `saved_job_id` `INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT`, FKs `profile_id -> job_seeker_profiles(profile_id)` and `vacancy_id -> vacancies(vacancy_id)`, `UNIQUE(profile_id, vacancy_id)`, `created_at` default `CURRENT_TIMESTAMP`, indexes `ix_saved_jobs_profile_id` and `ix_saved_jobs_vacancy_id`)
15. `matches` — Computed eligibility and match scores per `(profile_id, vacancy_id)`
16. `match_evidence` — Criterion-level explainability evidence per match
17. `applications` — Candidate applications to vacancies
18. `application_status_history` — Audit trail of application status transitions
19. `interviews` — Scheduled interview rounds per application
20. `notifications` — Platform notification records (application submissions, status updates, interviews, and CV parsing)
21. `audit_events` — Accountability log for user and system actions

### Related Database Documentation

- **21-Table Data Dictionary:** [docs/Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx](docs/Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx)
- **Database Architecture & Design Guide:** [docs/DATABASE_DOCUMENTATION.md](docs/DATABASE_DOCUMENTATION.md)
- **Baseline ER Diagram (20-table original baseline):** [docs/SE PROJECT ER DIAGRAM.drawio.png](docs/SE%20PROJECT%20ER%20DIAGRAM.drawio.png)
- **Option 2 Application & Matching Link:** Applications from both eligible and ineligible candidates link via `applications.match_id -> matches.match_id -> match_evidence.match_id -> vacancy_requirements.requirement_id` so deterministic eligibility, match scores, and missing/uncertain mandatory requirements are preserved without extra migrations.

When inspecting `talent_bridge_ai.db` in DB Browser for SQLite, you will see **23 tables** total. The extra 2 tables are internal and excluded from application table counts:
- `sqlite_sequence` — SQLite's internal `AUTOINCREMENT` counter table.
- `_prisma_migrations` — Prisma's internal migration tracking table.

---

## Prisma Setup & Migrations (Existing Database)

> **Windows PowerShell tip:** If `.ps1` script execution is disabled on your system, use `npx.cmd` and `npm.cmd` in PowerShell.

For an **existing** database (such as the project's `talent_bridge_ai.db`), manage schema updates from `server/` using Prisma's standard cross-platform commands (no `sqlite3` CLI needed):

```sh
cd server
npx prisma validate
npx prisma migrate status
npx prisma migrate deploy
npm run prisma:generate
```

Tracked migrations in `server/prisma/migrations/`:

1. **`20261213000000_add_candidate_discoverability`**
   - Adds `job_seeker_profiles.isDiscoverable` (`BOOLEAN NOT NULL DEFAULT false`). Existing candidates remain undiscoverable (`0`) without altering their profile data.
2. **`20261214000000_add_saved_jobs`**
   - Aligns `saved_jobs` with the `SavedJob` SQLAlchemy model ([saved_job.py](backend/database/models/saved_job.py)) and Prisma `saved_jobs` model ([schema.prisma](../server/prisma/schema.prisma)), enforcing primary key `saved_job_id`, foreign keys to `job_seeker_profiles(profile_id)` and `vacancies(vacancy_id)`, `UNIQUE(profile_id, vacancy_id)`, `created_at` default `CURRENT_TIMESTAMP`, and indexes `ix_saved_jobs_profile_id` and `ix_saved_jobs_vacancy_id`.
   - Runtime table creation (`ensureSavedJobsTable()` in `server/src/services/vacancySeed.service.ts`) is deprecated; `server/src/services/jobs.service.ts` queries `prisma.saved_jobs` directly.

---

## Path A — Brand-New Database via SQLAlchemy (`init_db.py`)

Use Path A only when creating a **brand-new empty database** from the Python SQLAlchemy models:

1. In a clean working copy (excluding existing `.db` files and backups), start in `database/` so your current directory contains the `backend/` package.
2. Create and activate a Python 3.12 virtual environment and install the required pins from [requirements.txt](requirements.txt):

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install --index-url https://pypi.org/simple SQLAlchemy==2.1.9 typing_extensions==4.16.0
   python -m pip check
   ```

3. Verify the target file path (expected `backend/database/talent_bridge_ai.db` under that directory) and confirm no database file exists there yet:

   ```sh
   python -B -E -c "from backend.database.connection import DATABASE_PATH; print(DATABASE_PATH.resolve())"
   ```

4. Run the initializer to create all **21 empty tables** (including `isDiscoverable`, `saved_jobs` with foreign keys/indexes, and the Phase 6 governance columns/indexes):

   ```sh
   python -B -E -m backend.database.init_db
   ```

5. Point `DATABASE_URL` in `server/.env` to the new SQLite file (resolved relative to `server/prisma/`). Because `init_db.py` already created `isDiscoverable` and `saved_jobs`, **do not** run `npx prisma migrate deploy` (re-running `ALTER TABLE ... ADD COLUMN "isDiscoverable"` would fail with `duplicate column name`). Instead, mark both existing migrations as applied in Prisma's history, validate, and generate the client:

   ```sh
   cd server
   npx prisma migrate resolve --applied 20261213000000_add_candidate_discoverability
   npx prisma migrate resolve --applied 20261214000000_add_saved_jobs
   npx prisma validate
   npm run prisma:generate
   ```

   If you are preparing an empty fixture for `node tests/phase6-readiness.mjs "--fresh=<path>"`, keep the source database empty and do not run `seed:admin` or `migrate resolve` on that source copy (the `--fresh` test checks an unseeded 21-table SQLAlchemy output).

---

## Restore a Verified Backup

1. Stop the Express API and close all SQLite clients (including DB Browser for SQLite).
2. Preserve any suspect or failed `.db` file separately for inspection.
3. Verify the backup's SHA-256 hash and run `PRAGMA integrity_check;` and `PRAGMA foreign_key_check;` on the backup read-only.
4. Copy the verified backup over `database/backend/database/talent_bridge_ai.db` while keeping the original backup file in `database/backups/` intact.
5. Re-run `PRAGMA integrity_check;` and `PRAGMA foreign_key_check;` on the restored file, then run `npx prisma migrate status` and `npm run prisma:generate` from `server/`.

---

## Historical Archive — Pre-Governance Phase 6 SQL Upgrade (Path B)

> [!WARNING]
> **Do NOT run `phase_6_governance_foundation.sql` on the current database.**
> The active database (`talent_bridge_ai.db`) and current SQLAlchemy models already include all five Phase 6 governance additions. The SQL file is **not idempotent** and will fail with `duplicate column name` if executed again. Keep this section only for historical reference or when inspecting an old pre-Phase-6 backup.

The legacy script [phase_6_governance_foundation.sql](schema-updates/phase_6_governance_foundation.sql) was a one-time upgrade for older 20-table pre-governance databases (verified historically in [phase6-testing.md](../docs/phase6-testing.md), Steps 11–11B) that lacked all five of the following entries:

```sql
PRAGMA table_info('organizations');        -- check for: status
PRAGMA table_info('professional_fields');  -- check for: status
PRAGMA table_info('audit_events');         -- check for: details
PRAGMA index_list('audit_events');         -- check for: ix_audit_events_created_at_audit_id, ix_audit_events_target_created_at_audit_id
```

1. Back up the pre-governance database first and verify all five additions above are **absent**. If all five are present, stop—it is already upgraded.
2. Rehearse on a disposable copy first, then apply the script in a single transaction against the verified target:
   ```sh
   sqlite3 -bail "<verified-target.db>" ".read schema-updates/phase_6_governance_foundation.sql"
   ```
3. Verify `PRAGMA integrity_check;` returns `ok` and `PRAGMA foreign_key_check;` returns zero rows, then run the Prisma migrations (`npx prisma migrate deploy` and `npm run prisma:generate` from `server/`) to bring that older database up to the 21-table schema.
