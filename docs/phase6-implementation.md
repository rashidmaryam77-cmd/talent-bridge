# Phase 6 implementation

Phase 6 provides the administrator dashboard and management workflows in **UC-20 Manage Platform**, and administrator audit retrieval in **UC-21 View Audit Log**. The SRS defines FR-46 as a basic dashboard showing users, organizations, professional categories and activity. FR-47 requires creating, editing and deactivating the three managed entities. FR-48 requires an administrator-viewable record of important user, AI and application status actions. Both use cases include authentication. See the [requirements matrix](phase6-requirements-traceability.md) for the exact wording and acceptance boundaries.

## Architecture and responsibilities

```mermaid
flowchart LR
    A["React App and administrator route guard"] --> B["AdminDashboard and adminService"]
    B --> C["Express /api/admin routes"]
    C --> D["Authentication, administrator RBAC, CSRF for writes and validation"]
    D --> E["Controllers"]
    E --> F["Admin and audit services"]
    F --> G["Prisma and SQLite"]
    H["Authentication, profile, CV, employer, matching and application services"] --> G
```

| Component | Responsibility |
|---|---|
| [App.tsx](../src/App.tsx), [AdminDashboard.tsx](../src/pages/AdminDashboard.tsx), [adminService.ts](../src/services/adminService.ts), [admin types](../src/types/admin.ts) | Hash route `#/dashboard/admin`, role checks, session state, five navigation sections and API contracts. Loads overview data before displaying counts. Refreshes the view after management mutations. |
| [Express app](../server/src/app.ts), [route registration](../server/src/routes/index.ts), [administrator routes](../server/src/routes/admin.routes.ts) | Mounts the API and applies role and operation middleware. |
| [Administrator controller](../server/src/controllers/admin.controller.ts), [administrator validators](../server/src/validators/admin.validator.ts), [account validators](../server/src/validators/auth.validator.ts) | Validated bodies, identifiers and cursor parameters, and HTTP responses. |
| [Administrator service](../server/src/services/admin.service.ts), [audit service](../server/src/services/audit.service.ts), [account provisioning](../server/src/services/auth.service.ts) | Persisted counts, record management, existing employer provisioning, transactional event writes and administrator audit projection. |
| [Prisma schema](../server/prisma/schema.prisma), [SQLAlchemy models](../database/backend/database/models/), [governance SQL](../database/schema-updates/phase_6_governance_foundation.sql) | Model definitions, fresh initialization and the one-time older database upgrade. |

## Administrator API

These routes are mounted beneath `/api/admin`. Reads require an authenticated active administrator. Mutations additionally require the existing CSRF check.

| HTTP method and path | Operation |
|---|---|
| `GET /api/admin/overview` | Returns persisted user, organization and field records, aggregate counts and up to six recent events. Counts include all records unless the label specifies a status or role. |
| `GET /api/admin/audit-events` | Returns `events` and `nextCursor`. Supports optional `q`, `limit` and `before`. The default page size is 25 and the supported range is 1–50. |
| `POST /api/admin/users` | Creates a supported job seeker or employer. Employer provisioning creates the linked organization. |
| `PUT /api/admin/users/:id` | Updates the account name and email. |
| `PATCH /api/admin/users/:id/status` | Changes the account status. |
| `PATCH /api/admin/users/:id/role` | Existing role-update route. The service prevents an administrator from removing their own administrator role. |
| `PUT /api/admin/organizations/:id` | Updates the organization's editable details. |
| `PATCH /api/admin/organizations/:id/status` | Deactivates an organization using `INACTIVE`. |
| `POST /api/admin/fields` | Creates a professional field. |
| `PUT /api/admin/fields/:id` | Updates field name, description and optional rule text. |
| `PATCH /api/admin/fields/:id/status` | Deactivates a professional field using `INACTIVE`. |

The [authentication middleware](../server/src/middleware/auth.middleware.ts) reads the cookie, verifies the session token, reloads the account and checks status before the role guard. The [CSRF middleware](../server/src/middleware/csrfProtection.ts) checks the request origin and double-submit cookie/header for authenticated writes. Zod validates requests. For administrator reads, a forbidden response triggers the frontend's protected-session cleanup and removes displayed administrator data. [Frontend API client](../src/services/api.ts) · [Administrator client](../src/services/adminService.ts)

## Data and lifecycle

- **FR-46 overview.** Prisma reads `users`, `organizations`, `professional_fields`, `vacancies`, `applications` and `audit_events`. The vacancy count labeled **in open statuses** is a persisted status count. It includes organizations across lifecycle states.
- **FR-47 account and organization management.** `users.status` controls account access. An organization has a required `owner_user_id`. The existing employer provisioning transaction creates the account and its organization together. Organization deactivation updates `organizations.status` and writes one transition event. The employer account and historical records remain accessible under existing authorization.
- **FR-47 organization enforcement.** Employer publish and reopen operations check the organization within the vacancy write transaction. `GET /api/jobs` excludes inactive organizations. A direct vacancy detail request can return evidence already stored for the authorized seeker without recalculating it. Inactive employer overviews omit new candidate recommendations. Application writes enforce availability for new submissions and withdrawn resubmissions. Drafting, closure, withdrawals and authorized recruitment on existing applications remain available. [Employer service](../server/src/services/employer.service.ts) · [Job service](../server/src/services/jobs.service.ts) · [Application service](../server/src/services/applications.service.ts) · [Matching service](../server/src/services/matching.service.ts)
- **FR-25 field configuration.** `GET /api/professional-fields` exposes the active catalog. Registration, profile editing and vacancy entry consume it. The server resolves selected names to field IDs. Profile references already linked to an inactive field can be retained where supported. Field notes are stored in `configured_rules` and the matcher does not evaluate them. [Catalog route](../server/src/routes/professionalFields.routes.ts) · [Catalog service](../server/src/services/professionalFields.service.ts) · [Frontend catalog hook](../src/services/professionalFieldsService.ts)

## Audit consistency and retrieval

Transactional management and recruitment writers record successful mutations with the data change. Application transitions also store actor and timing in `application_status_history`. CV and vacancy extraction and matching calculations use local code. Automated events use `SYSTEM` with the initiating user reference where present. The viewer displays **SYSTEM · initiated by …** and shows supported old and new status values when recorded. It exposes selected audit fields and allowlisted transition details. Raw audit metadata stays in storage.

Retrieval sorts by creation time and audit ID descending. It uses `before` as a cursor to move to older records and the viewer keeps a cursor stack for moving newer. Search uses action, target type, actor type and actor name. See [audit acceptance evidence](phase6-testing.md#step-10-audit-acceptance) for verified writers and transactional boundaries, including the logout cookie behavior on audit failure. [Audit service](../server/src/services/audit.service.ts) · [CV service](../server/src/services/cv.service.ts) · [Profile service](../server/src/services/profile.service.ts)
