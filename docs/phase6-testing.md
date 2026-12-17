# Phase 6 testing and acceptance

This record consolidates executed tests from Steps 7 and 9–11B. **Step 12 rechecked the evidence, commands, links and file preservation. It did not rerun application tests or builds.** All mutations in the recorded acceptance runs used synthetic SQLite fixtures. SQLite targets were verified before mutations, and browser fixtures used loopback-only servers.

## Functional, security and database evidence

| Test source | Executed verification and result |
|---|---|
| **Step 7, API and SQLite** | Passed all 11 overview counts against a populated fixture, with a minimal fixture for empty results. Verified management of users, linked organizations and fields, validation and authorization, persisted audit attribution and older pages. Verified SQLite integrity, foreign keys and working database hash. |
| **Step 7, in-app browser** | Passed administrator login and logout, overview and five-section navigation, create/edit/deactivate for all three managed entities, invalid input feedback and audit retrieval. Verified guest redirect, seeker and employer route denial and inactive sign-in rejection. Verified an empty field catalog in registration and a failed refresh retaining last loaded counts. |
| **Step 9, API and SQLite** | Passed active publication/reopening and inactive rejection of publication, reopening, new applications and resubmissions. Verified recommendation filtering in both directions and access to stored match evidence without recomputation. Inactive employers could sign in, save drafts, close a vacancy and continue allowed actions on received applications. Existing records were preserved, deactivation recorded a single event, and rejected mutations added no success records. |
| **Step 9, in-app browser** | Verified blocked publication and reopening with a clear message, draft saving and closure, zero new candidate recommendations, exclusion from seeker recommendations and visibility of the previous application. An administrator deactivated a synthetic organization and viewed the audit event. The overview retained the correct count of vacancies **in open statuses**. |
| **Step 10, API and browser** | Verified guest denial with `401`, seeker and employer denial with `403`, and denial for inactive administrators, including a previously issued session. With the viewer open, another administrator deactivated the session owner. Both protected reads returned `403`, and Refresh removed visible protected data and redirected to sign-in. Audit output excluded passwords, hashes, session and CSRF values, raw CV text, private profile text and unrestricted metadata. |
| **Step 11, upgraded SQLite and API** | The older-schema fixture preserved rows and relationships through the governance SQL update. The five additions appeared, and a repeated application on the disposable fixture stopped and rolled back. Prisma Client generation, administrator bootstrap, health, overview, all three management paths, audit retrieval, reconnect, validation and CSRF passed. |
| **Step 11, in-app browser** | A first-load `503` showed a retry state without zero-valued counters. Refresh recovered when the endpoint returned. A rapid double-click during a **2.2-second** delayed create produced **one POST, one field and one audit event**. Profile and vacancy forms showed the empty catalog. After configuration, Education, Technology and Business were selectable in registration, profile and vacancy forms, respectively. An inactive Engineering reference stayed readable as **Engineering (saved)** in the existing profile. These browser interactions checked selection, while API tests checked persistence. |
| **Step 11B, fresh SQLAlchemy and API** | Python 3.12.16, SQLAlchemy 2.1.9 and typing_extensions 4.16.0 initialized 20 empty tables. SQLite 3.53.1 enforced defaults, lifecycle checks, uniqueness and foreign keys. Indexes, optional field rules and audit details were present. Prisma schema diff reported no differences. Bootstrap twice produced one administrator and one `ADMIN_SEEDED` event. The fresh smoke test passed overview, management, the five-category catalog, publication denial for inactive organizations, persisted audit retrieval after reconnect, role checks and CSRF. The upgraded-fixture regression passed again. |
| **Steps 7, 9, 10 and 11, compilation** | Frontend application, Vite configuration and backend TypeScript checks and both builds passed in recorded runs. Step 11 frontend build retained a Vite chunk-size warning at **677.56 kB minified**. Step 11B changed only the test script and ran Node syntax verification. |

The catalog API smoke test configured Healthcare, Education, Engineering, Technology and Business through administrator management. It exercised registration, profile and vacancy writes using configured names, and verified preservation of an existing inactive field reference. No names were inserted into the working database. [Readiness assertions](../server/tests/phase6-readiness.mjs)

## Step 7 local performance

**20 repeated browser loads** from reload to persisted administrator counts rendered, including session restoration, requests and rendering. **20 of 20 (100%)** completed within three seconds. The synthetic fixture had 20 users, 3 organizations, 5 fields, 12 vacancies, 8 applications and 121 audit events. The Windows loopback run used a production Vite preview.

| Measurement | Minimum | Median | p95 | Maximum |
|---|---:|---:|---:|---:|
| Browser administrator dashboard | 315 ms | 389.5 ms | 493 ms | 542 ms |
| Separate authenticated overview HTTP and JSON timing | 23.35 ms | 30.59 ms | 44.20 ms | 54.86 ms |

This verifies the local administrator case of NFR-2. Formal acceptance requires at least 95% of dashboard and main workflow loads within three seconds across 20 repetitions on the agreed setup. The test environment and other main workflows still need team acceptance.

## Step 10 audit acceptance

The run exercised real originating endpoints against synthetic data, checked the SQLite rows and administrator API, and then inspected the same fixture in the browser. The browser verified **38 rendered combinations** of event, actor, target or transition, and traversed **190 audit records**. **130 same-timestamp fixtures** tested stable ordering and pagination. The API traversal matched **188 IDs** before two additional browser-phase logins. Search and both page directions passed. A screenshot of the synthetic CV extraction row was captured during that run.

| Event coverage | Examples observed |
|---|---|
| Authentication and accounts | `USER_REGISTERED`, `USER_LOGGED_IN`, `USER_PASSWORD_CHANGED` and `USER_LOGGED_OUT` |
| Profile, CV and vacancy | `JOB_SEEKER_PROFILE_UPDATED`, `CV_UPLOADED_AND_EXTRACTED`, `CV_DATA_CONFIRMED`, `ORGANIZATION_REGISTERED`, `ORGANIZATION_UPDATED`, `VACANCY_PUBLISHED`, `VACANCY_DRAFT_SAVED` and vacancy status events |
| Automated local operations | `CV_EXTRACTION_COMPLETED`, `VACANCY_REQUIREMENTS_EXTRACTED` and `MATCH_COMPUTED`. Verified `SYSTEM` actor and initiating user. Reading stored evidence produced no new execution event. |
| Recruitment | `APPLICATION_SUBMITTED`, `APPLICATION_WITHDRAWN`, `APPLICATION_STATUS_UPDATED` and `INTERVIEW_SCHEDULED`. The browser displayed **Shortlisted → Interview Scheduled**. Old and new statuses, actor and target matched application history. |
| Administrator mutations | User, linked organization and field creation, editing and deactivation. Repeated organization or field deactivation produced no duplicate lifecycle event. |

Eight forced audit-write failure tests verified transaction rollback for administrator field editing, employer registration, profile editing, CV confirmation, matching, application submission, employer status update and interview scheduling. The ninth test verified logout failure behavior. The API returned `500` and still cleared the authentication cookie. No success audit event was persisted for any rejected operation. External LLM execution, unsupported recruitment statuses and concurrency stress were not executed. [Audit writer and projection](../server/src/services/audit.service.ts) · [Logout controller](../server/src/controllers/auth.controller.ts)

## Reproducible readiness tests

Use the installed dependencies and Node **22.13 or newer** for `node:sqlite`. Run `npm run build` from `server/`. For browser mode, also build the frontend from the repository root with `npm run build`. These tests use the existing [readiness harness](../server/tests/phase6-readiness.mjs).

From `server/`, select the applicable invocation.

```sh
node tests/phase6-readiness.mjs
node tests/phase6-readiness.mjs "--older=<path-to-pre-governance-database>"
node tests/phase6-readiness.mjs "--fresh=<path-to-empty-initialized-database>"
```

- The default uses the single matching pre-governance backup in `database/backups/`. Use `--older` to specify an older source if needed. The harness reads only its schema, creates disposable fixtures and applies the migration to them.
- `--fresh` requires a closed, empty, already initialized SQLAlchemy database. The harness checks the governance schema and makes an exact copy for the smoke test. Use either `--fresh` or `--older`. The selected source and working database stay unchanged.
- The smoke test verifies Prisma's actual database target, bootstrap idempotence, health, all three management workflows, catalog integrations, lifecycle enforcement, audit retrieval and reconnect persistence. Expect `PASS` lines and exit code `0`. A Prisma unique-key diagnostic can appear during the intentional duplicate-field rejection case.
- For manual browser probes, add `--serve` to the applicable invocation, set a process-local `PHASE6_QA_PASSWORD`, and use only the synthetic fixture accounts defined in the script. Keep ports `4173` and `5000` free. Use `http://localhost:4173` when the loopback fixture reports ready. The fixture begins with the overview unavailable. Enter `recover` before a normal workflow, or use it to verify Refresh recovery. The `configure` command creates the five fields and prepares an existing inactive profile reference.
- For the delayed submission probe, enter `delay`, then rapidly submit **Synthetic Rapid Submission** through the field form and enter `verify` after the UI reports success. Enter `stop` to shut down the browser fixture. Check that the process exited and reported integrity, foreign keys and unchanged hashes. The harness disconnects Prisma and stops its servers. Synthetic files remain in its uniquely named OS temporary directory and can be discarded after the checks.

## Remaining manual acceptance

### NFR-1 first-time user study

The SRS requires at least **four of five first-time users** to sign in, open the correct dashboard and reach the main profile or vacancy task **within five minutes without help**. The acceptance method is to test five users and record completion and time.

1. Recruit five people who have not used the application. Use synthetic seeker and employer accounts in an isolated environment. Give each participant the sign-in entry point, assigned role and written destination task.
2. Start timing at the sign-in task. A seeker reaches the main profile task and an employer reaches the main vacancy task. Record elapsed time and whether assistance was needed. Include attempts that time out or require help.
3. Pass each unaided completion within five minutes. Pass the requirement only if at least four participants pass. This study is **not executed**.

| Participant ID | Assigned role | Task | Completion time | Assistance required | Pass or fail |
|---|---|---|---|---|---|
| | | | | | |
| | | | | | |
| | | | | | |
| | | | | | |
| | | | | | |

### NFR-13 desktop browser matrix

The SRS proposes the **latest two desktop versions of Chrome, Edge and Firefox**, subject to client confirmation. Confirm the target and environment. On each version, use an isolated fixture and record sign-in, the role-appropriate dashboard, a main profile or vacancy flow, administrator management and audit viewing, and unauthorized route handling. Record the exact version, operating system and failing steps.

| Browser | Target slot | Exact version and OS | Workflows run | Result or observed issue |
|---|---|---|---|---|
| Chrome | Latest | | | Not executed |
| Chrome | Previous | | | Not executed |
| Edge | Latest | | | Not executed |
| Edge | Previous | | | Not executed |
| Firefox | Latest | | | Not executed |
| Firefox | Previous | | | Not executed |

Separate evidence exists for the ChatGPT in-app browser on Windows build 26200. Step 11 found desktop Chrome `157.0.8103.79` and Edge `158.0.4370.61` installed, but their application workflows could not be exercised through the available desktop controls. No accessible Firefox installation was found.

### NFR-17 development process

The SRS requires Git, peer-reviewed pull requests and an agreed sprint definition of done covering implementation, testing, review and documentation. The current workflow uses manual local backups. Git and pull-request criteria are unmet. Implementation, test and documentation evidence exists, while sprint records and peer review remain unverified. The team and instructor need to approve and record any deviation from the SRS process requirement.
