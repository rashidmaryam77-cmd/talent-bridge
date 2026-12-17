# Phase 6 handover

**Administration and Governance is complete for the agreed functional scope.** FR-46 and FR-47 are implemented and verified. FR-48 and NFR-9 are verified for currently supported user, system and recruitment event paths. Steps 11 and 11B verified both the existing-database upgrade and clean-install database path. Formal usability, desktop browser compatibility and the project development-process decision remain open.

## Handover inventory

| Area | Included |
|---|---|
| Setup and operation | [Root README](../README.md), [database setup and recovery](../database/README.md), [administrator user guide](admin-user-guide.md) |
| Requirements and evidence | [Implementation and API map](phase6-implementation.md), [requirements traceability](phase6-requirements-traceability.md), [acceptance evidence and manual procedures](phase6-testing.md) |
| Key frontend files | [App.tsx](../src/App.tsx), [AdminDashboard.tsx](../src/pages/AdminDashboard.tsx), [adminService.ts](../src/services/adminService.ts), [admin types](../src/types/admin.ts), [professionalFieldsService.ts](../src/services/professionalFieldsService.ts), [RegistrationPage.tsx](../src/pages/RegistrationPage.tsx), [ProfilePage.tsx](../src/pages/ProfilePage.tsx), [CreateVacancyPage.tsx](../src/pages/CreateVacancyPage.tsx) |
| Key backend files | [Administrator routes](../server/src/routes/admin.routes.ts), [controller](../server/src/controllers/admin.controller.ts), [validation](../server/src/validators/admin.validator.ts), [admin service](../server/src/services/admin.service.ts), [audit service](../server/src/services/audit.service.ts), [professional field catalog](../server/src/services/professionalFields.service.ts) and [bootstrap](../server/src/scripts/seedAdmin.ts) |
| Shared backend files to review during integration | [Auth](../server/src/services/auth.service.ts), [profile](../server/src/services/profile.service.ts), [CV](../server/src/services/cv.service.ts), [employer](../server/src/services/employer.service.ts), [jobs](../server/src/services/jobs.service.ts), [matching](../server/src/services/matching.service.ts), [applications](../server/src/services/applications.service.ts), [vacancy demo bootstrap](../server/src/services/vacancySeed.service.ts) |
| Database foundation | [Prisma schema](../server/prisma/schema.prisma), [SQLAlchemy models](../database/backend/database/models/), [initializer](../database/backend/database/init_db.py), [governance SQL update](../database/schema-updates/phase_6_governance_foundation.sql) |
| Reusable test | [phase6-readiness.mjs](../server/tests/phase6-readiness.mjs) with existing-schema and `--fresh` smoke paths |

## Transfer using manual backups

- Before transferring changes, each person should keep a uniquely named local backup of their own project. If a database is included in a private local backup, stop its writers first and verify the backup separately. For shared handover use a fresh schema and synthetic records.
- Compare the source and destination copies. Review shared files with their module owners and integrate changes individually. In particular, preserve both teams' edits in `App.tsx`, the shared service modules, database models and route registration.
- Transfer source, lockfiles, environment **examples**, database definitions and the test guide. Keep real environment files, local databases, backups, uploads and credentials private.
- Initialize or upgrade a disposable database using the appropriate path in the [database guide](../database/README.md). Generate Prisma Client and bootstrap the authorized test administrator through the existing environment-based command.
- Re-run TypeScript, builds and the [readiness test](phase6-testing.md#reproducible-readiness-tests) on the integrated copy. Confirm denial for inactive organizations and unauthorized roles, retained access to historical recruitment data, and event attribution through the audit viewer.
- Record the integrated version, what the team reviewed, what it executed and what remains unverified. Seek team and instructor approval for any departure from NFR-17. The current manual backups do not satisfy its Git or peer-reviewed pull request criteria.

## External module dependencies

| Open issue | SRS reference and responsible module | Phase 6 impact and follow-up evidence |
|---|---|---|
| Mandatory eligibility does not gate recommendations. | FR-19–21, FR-26, BR-1 and BR-8. **Matching**. [Matcher](../server/src/services/matching.service.ts) | Existing matching audit events pass. Reverify eligible and ineligible evidence and emitted events when the producer changes. |
| Matching evidence quality and uncertainty | FR-28–31, BR-3. **Matching and explanations**. [Matcher](../server/src/services/matching.service.ts) | Verify corrected evidence separately from the audit event. Recheck audit payload privacy if underlying event metadata changes. |
| Candidate recommendation scope and fallback scores | FR-24, NFR-6 and BR-5. **Employer and Matching**. [Employer overview](../server/src/services/employer.service.ts) | The inactive-organization gate is verified. Per-vacancy scoping, no-open-vacancy fallback and candidate visibility need producer checks. Reverify matching events and absence of unexpected writes. |
| Field-specific knowledge layer | FR-27, with FR-25 configuration already verified. **Matching and knowledge layer**. [Field service](../server/src/services/admin.service.ts) · [Matcher](../server/src/services/matching.service.ts) | Stored field notes have no executable rule contract. Confirm the agreed rule source and audit any implemented automated path when available. |
| Sparse vacancy request can return `500` and publication readiness needs validation. | FR-17 and NFR-12. **Employer**. [Vacancy validator](../server/src/validators/employer.validator.ts) · [Vacancy service](../server/src/services/employer.service.ts) | This is separate from organization lifecycle enforcement. Verify rejected operations create no success audit event, then rerun publish/reopen regressions. |
| Recruitment transition enforcement and missing Hired and Rejected statuses | FR-34, FR-36–39, BR-2. **Recruitment and Applications**. [Recruitment validator](../server/src/validators/employer.validator.ts) · [Audit transition projection](../server/src/services/audit.service.ts) | Verify actor, history, rollback and viewer transition display when the producer supports those SRS stages. |
| Interview scheduling precondition | FR-44 and BR-2. **Recruitment**. [Employer service](../server/src/services/employer.service.ts) | Step 10 verified events for the existing path. Reverify scheduling from a valid shortlist and denial without an interview or success event otherwise. |
| External AI execution and service failure | FR-8, FR-15, FR-43 and NFR-9 as applicable. **AI and extraction owners**. [CV service](../server/src/services/cv.service.ts) · [Employer extraction](../server/src/services/employer.service.ts) | Local operations were exercised. Verify real external execution, attribution and failure behavior only when such a producer exists and is in scope. |
| Unsupported CV extraction fallback | FR-10, FR-30 and BR-3. **CV extraction**. [CV service](../server/src/services/cv.service.ts) | Audit coverage currently records the operation, while extraction accuracy remains a producer concern. Verify missing-data behavior and rerun synthetic extraction/audit tests after changes. |
| Release-wide demo credential handling | NFR-5. **Authentication, demo-data and release owners**. [Login UI](../src/pages/LoginPage.tsx) · [Vacancy seed](../server/src/services/vacancySeed.service.ts) | Administrator bootstrap and audit response checks passed. Review source, demo data and release configuration before claiming project-wide secret-handling compliance. |
| Private CV and profile access beyond Audit Logs | NFR-6, BR-4 and BR-5. **Security, Employer and Profile**. [CV routes](../server/src/routes/cv.routes.ts) · [Employer recommendations](../server/src/services/employer.service.ts) | Audit privacy passed for the tested surface. Verify resource-level access across other roles and confirm any new event projection excludes private metadata. |

## Remaining acceptance

- **QA and client:** Execute the [five-participant usability study](phase6-testing.md#nfr-1-first-time-user-study), agree on the NFR-2 environment for other main workflows and confirm and execute the [desktop browser matrix](phase6-testing.md#nfr-13-desktop-browser-matrix).
- **Documentation owners:** Combine this administrator guide with the job seeker and employer main-task guides, verify the walkthrough and record week-16 delivery for NFR-16.
- **Team and instructor:** Review the NFR-17 process deviation and confirm required review and sprint evidence. Complete wider project acceptance with the responsible module owners.
