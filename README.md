# TalentBridge AI — Autonomous AI Talent & Opportunity Matching Platform

A two-sided employment platform that connects job seekers with organizations using structured CV and job-description extraction, rule-based mandatory eligibility checking, explainable two-way matching, and a human-controlled recruitment pipeline.

## Project Structure

| Directory | Purpose |
|---|---|
| `src/` | React 18 + TypeScript + Vite + Tailwind CSS frontend (`JobSeekerDashboard`, `EmployerDashboard`, `AdminDashboard`, CV upload, profile, vacancy authoring, job discovery) |
| `server/` | **Active runtime backend:** Node.js + Express + TypeScript + Prisma REST API (`auth`, `profile`, `cv`, `jobs`, `applications`, `employer`, `notifications`, `professional-fields`, `admin`, `health`) |
| `database/` | Active SQLite database (`backend/database/talent_bridge_ai.db`), safety backups (`backups/`), legacy/reference SQLAlchemy models (21 tables) + optional fresh initializer (`backend/database/init_db.py`), and database docs |
| `docs/` | User guides (`user-guide.md`, `admin-user-guide.md`) and Phase 6 implementation/testing documentation |

## Prerequisites

- **Node.js 22.13+** and **npm** (required by the Express + Prisma backend and `node:sqlite` readiness tests)
- **Python 3.12+** (only needed if initializing a brand-new SQLite database from scratch using the legacy/reference SQLAlchemy script `database/backend/database/init_db.py`; see [database/README.md](database/README.md))

## Local Setup

### 1. Database Preparation & Safety Notes

- **Active SQLite database:** `database/backend/database/talent_bridge_ai.db` (resolved relative to `server/prisma/schema.prisma`).
- **Tables:** The schema contains **21 application tables** (`20` core tables plus `saved_jobs`). Tools like DB Browser for SQLite will show **23 tables** because SQLite also stores `sqlite_sequence` and Prisma's `_prisma_migrations` table.
- **Backups:** Safety backups are stored in `database/backups/` (including the pre-Phase-1 backup `database/backups/talent_bridge_ai.before-phase1-20261214-212135.db`).
- **Safety rules:**
  - Always back up `database/backend/database/talent_bridge_ai.db` before running schema migrations.
  - Never delete or reset the active database (do not run `prisma migrate reset` or `prisma db push --force-reset`).
  - Close DB Browser for SQLite (or open the database read-only) before starting the backend or running Prisma migrations so the file is not locked.

### 2. Backend Setup (`server/`)

> **Windows PowerShell tip:** If PowerShell execution policy blocks `npm` or `npx` `.ps1` scripts, run `npm.cmd` and `npx.cmd` instead.

1. Navigate to `server/` and install dependencies:
   ```sh
   cd server
   npm install
   ```
2. Copy `server/.env.example` to `server/.env` and configure a strong `JWT_SECRET` (minimum 16 characters) and `DATABASE_URL`:
   ```env
   DATABASE_URL="file:../../database/backend/database/talent_bridge_ai.db"
   JWT_SECRET="replace-with-a-strong-random-secret"
   ```
3. Validate the Prisma schema, check/apply pending migrations on the existing database, generate Prisma Client, and build the TypeScript server:
   ```sh
   npx prisma validate
   npx prisma migrate status
   npx prisma migrate deploy
   npm run prisma:generate
   npm run build
   ```
   *(If you initialized a brand-new database from Python SQLAlchemy instead of using the existing database, follow Path A in [database/README.md](database/README.md) to mark existing migrations as applied before running `npm run prisma:generate`.)*
4. *(Optional seeds)* Seed default professional fields or an administrator account (set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your environment or `server/.env` for `seed:admin`):
   ```sh
   npm run seed:professional-fields
   npm run seed:admin
   ```
5. Start the API server (runs on `http://localhost:5000` by default):
   ```sh
   npm start
   ```
   Verify health at `GET http://localhost:5000/api/health` and `GET http://localhost:5000/api/health/database`.

### 3. Frontend Setup (project root)

1. From the repository root, install dependencies and optionally copy `.env.example` to `.env`:
   ```sh
   npm install
   ```
2. Start the Vite development server (runs on `http://localhost:5173`):
   ```sh
   npm run dev
   ```
   Or build for production:
   ```sh
   npm run build
   npm run preview
   ```

### 4. Verification & Readiness Tests

After building both the frontend (`npm run build` in root) and backend (`npm run build` in `server/`), run the isolated readiness test suite from `server/` using an explicit `--older=<path>` (pre-governance 20-table backup) or `--fresh=<path>` (empty 21-table initialized database) fixture:

```sh
cd server
node tests/phase6-readiness.mjs "--older=<path-to-pre-governance-database>"
node tests/phase6-readiness.mjs "--fresh=<path-to-empty-21-table-database>"
```

Running `node tests/phase6-readiness.mjs` with no flags expects a `database/backups/talent_bridge_ai.before-phase-6*.db` file, which is not included in the repository by default. The harness tests against isolated temporary copies, excludes `_prisma_migrations` when counting the **21** application tables, and leaves the active database untouched.

## Documentation

- **User Guide (Job Seekers & Employers):** [docs/user-guide.md](docs/user-guide.md)
- **Administrator User Guide:** [docs/admin-user-guide.md](docs/admin-user-guide.md)
- **Database Setup, Migrations & Recovery:** [database/README.md](database/README.md)
- **21-Table Data Dictionary:** [database/docs/Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx](database/docs/Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx)
- **Database Architecture & Design Guide:** [database/docs/DATABASE_DOCUMENTATION.md](database/docs/DATABASE_DOCUMENTATION.md)
- **Database Integration Notes:** [DATABASE_INTEGRATION_PLAN.md](DATABASE_INTEGRATION_PLAN.md)
