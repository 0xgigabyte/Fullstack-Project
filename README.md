# MarketPulse

**MarketPulse is an educational B2B account based marketing and sales intelligence workspace built with the MERN stack.**

MarketPulse helps teams answer a practical question: **which business accounts are showing buying interest, and what should sales or marketing do next?** It brings company accounts, contacts, sales leads, website engagement, deterministic buying intent scores, campaign audiences, and role-specific dashboards into one workspace. The backend owns business rules and authorization; the frontend presents the data and available actions.

> **Project status — verified 2026-12-10:** Authentication, user management, companies, contacts, leads, activity ingestion, intent scoring, and campaigns are implemented. Role-specific dashboards exist, while the full analytics module is partial. Task and Notification schemas exist, but their APIs and workflows do not. The separate demonstration ERP website is not present yet. See [Implemented scope and gaps](#implemented-scope-and-gaps).

## Evaluator quickstart

| What | Where / command |
|---|---|
| React application | **frontend/**, Vite at http://localhost:5173 |
| Express API | **backend/**, default port **5000** |
| API health | **GET /api/health** |
| Database | MongoDB, default database name **marketpulse** |
| API base path | **/api** |
| First administrator | **cd backend; npm run bootstrap:admin** |
| Backend tests | **cd backend; npm test** |
| Frontend checks | **cd frontend; npm test; npm run lint; npm run build** |

## Screenshots

These are browser screenshots of the implemented management UI. To keep them safe to publish and consistent on every clone, the displayed dashboard metrics and records are illustrative mock API responses. They are not database contents, credentials, or a promise that a fresh database is pre-populated.

### Role-aware workspace dashboard

The dashboard presents account, lead, and activity summaries appropriate to the signed-in role.

![MarketPulse dashboard](frontend/public/screenshots/dashboard.png)

### Company account management

Accounts can be searched, filtered, assigned, reviewed by intent score, and archived.

![MarketPulse company accounts](frontend/public/screenshots/companies.png)

### Lead pipeline

Sales teams manage opportunities through the defined lead stages and can review assignment and follow-up context.

![MarketPulse lead pipeline](frontend/public/screenshots/leads.png)

## How the system works

1. An administrator bootstraps the first account, then provisions team members. Each person signs in with a role that determines which workspace views and actions they can use.
2. The team creates company accounts and contacts, then records leads linked to those accounts. Sales managers can assign accounts and leads to representatives.
3. Website engagement can be submitted to the activity API. Accepted events are recorded in an auditable ledger; the backend applies the event weights, prevents duplicate `eventId` processing, and updates the associated company's 0–100 intent score.
4. Sales uses account intent and lead stages to prioritize follow-up. Marketing managers can define campaigns and target audiences; campaign membership is stored as a snapshot, while lead campaign attribution drives campaign metrics.
5. Role-specific dashboards summarize the records a user is authorized to see. MongoDB stores the records, Express services enforce rules, and React presents the resulting workspace.

**Current boundary:** the separate ERP demonstration website that would generate visitor events is not included yet. The activity ingestion API is available, but Tasks and Notifications workflows and the full analytics module are also unfinished. These gaps are listed below so the intended full product can be understood without mistaking planned workflows for working screens.

The repository intentionally contains no shared demo credentials. For a fresh setup, configure private environment files and bootstrap an administrator; that administrator provisions additional users and roles inside the app. Public self-registration always creates a Sales Representative. The current implementation uses deterministic activity rules; AI-generated summaries or recommendations are not implemented.

**Useful code map:** Express routes are in **backend/src/routes/**; business rules in **backend/src/services/**; persistence schemas in **backend/src/models/**; React screens in **frontend/src/pages/**; frontend API clients in **frontend/src/services/**; automated tests in **backend/tests/** and **frontend/src/tests/**.

## Product and user roles

The product addresses a common go-to-market problem: teams have prospect and engagement data in separate places and cannot reliably identify which accounts to prioritize. MarketPulse centralizes account information, records interactions, calculates deterministic buying intent, connects campaigns to resulting leads, and scopes workspace views to the signed-in user.

| Role | Intended access |
|---|---|
| **Admin** | User and role administration, broad CRM access, and application-wide administration. |
| **Sales Manager** | Sales team visibility, managed representatives, account/lead assignment, and sales dashboards. |
| **Sales Representative** | Assigned accounts and leads, related contacts and activity, and permitted sales updates. |
| **Marketing Manager** | Account and campaign workflows with marketing-focused dashboards. |

**Hierarchy and provisioning rules:** new public registrations cannot choose their role and are assigned Sales Representative by the server. Only an Admin can create privileged users or change user roles. A Sales Manager’s user list and assignment scope are limited to the manager’s own team. Sales Representative account and lead visibility is ownership-scoped. These rules are enforced in API middleware and services, not just in the UI.

## Implemented scope and gaps

| Module | Current state | What is verifiably present |
|---|---|---|
| Authentication and users | **Implemented** | Registration, login/logout, profile and password changes, JWT authentication, bcrypt password hashing, first-Admin bootstrap, user administration, and API-enforced RBAC. |
| Companies / accounts | **Implemented** | API and UI for account records, filters, sorting, pagination, assignment, intent views, and archival. |
| Contacts and leads | **Implemented** | Company-linked contacts, lead pipeline, assignment, notes, ownership checks, and archival. |
| Activity and visitor tracking | **Implemented as an ingestion API** | Activity event API, validation, event deduplication, anonymous-event isolation, and reversal ledger. **The standalone Demo ERP site that would produce these events is pending.** |
| Buying intent | **Implemented** | Backend-owned deterministic event weights, capped score, derived intent band, and database-consistent activity/reversal updates. |
| Campaigns | **Implemented** | Campaign CRUD/lifecycle, audience criteria and snapshots, unique membership, ownership checks, lead attribution, and metrics from persisted data. No ad/email delivery is claimed. |
| Analytics dashboard | **Partial** | Role-specific dashboards and campaign metrics are present. The full required analytics module, including task metrics, is not complete. |
| Tasks and notifications | **Partial / pending workflows** | Task and Notification Mongoose schemas and indexes exist. CRUD endpoints, reminders, notification delivery, and Socket.IO behavior are not implemented. |
| Separate Demo ERP website | **Pending** | No **demo-erp-site/** application is included yet. The backend exposes a tracking ingestion contract that a future site can use. |

The required project is an educational implementation of core account-based marketing and go-to-market concepts; it is not a commercial Demandbase replica. Optional AI extensions are outside the currently completed scope.

## Architecture

```mermaid
flowchart LR
  U[Business user] --> SPA[React SPA<br/>Vite :5173]
  SPA -->|HTTPS/JSON, JWT| API[Express REST API<br/>:5000]
  EXT[Future Demo ERP site] -. planned event producer .-> API
  API --> R[Routes and middleware]
  R --> C[Controllers]
  C --> S[Services<br/>business rules]
  S --> M[Mongoose models]
  M --> DB[(MongoDB Atlas<br/>marketpulse)]
```

The backend follows a layered structure: **routes → middleware → controllers → services → models**. Joi validators check request inputs; centralized middleware handles authentication, role checks, database readiness, ObjectId validation, rate limits, and errors. The frontend uses React Router for navigation and a shared Axios client for API calls and JWT handling.

### Data model

Nine Mongoose models are registered and initialized by the database setup command:

| Collection / model | Purpose |
|---|---|
| **User** | Hashed credentials, role, active status, and manager relationship. |
| **Company** | Prospect/customer account, assignment, archival state, and derived intent fields. |
| **Contact** | People associated with a company. |
| **Lead** | Sales opportunity linked to company/contact, owner, stage, and optional campaign attribution. |
| **Activity** | Engagement event or compensating reversal; the append-only scoring/audit ledger. |
| **Campaign** | Campaign configuration, owner, lifecycle, and targeting criteria. |
| **CampaignAccount** | Unique campaign-to-company audience membership snapshot. |
| **Task** | Schema for follow-up work; no task API/workflow is implemented yet. |
| **Notification** | Schema for persistent notifications; no delivery workflow is implemented yet. |

Indexes are declared in the models and created/verified by the additive initializer. See [ER diagram](docs/database/er-diagram.md) and [schema design](docs/database/schema-design.md).

## Business rules and integrity

### Authentication and authorization

- Passwords are stored as bcrypt hashes; user responses omit password hashes.
- JWT authentication protects private API routes. UI route guards complement server-side authorization; they are not the security boundary.
- Public registration rejects client-supplied privileged role fields and provisions the Sales Representative role.
- The one-time Admin bootstrap refuses to create a second Admin. The initial account must change its temporary password before accessing workspace routes.
- Admin-created users support role assignment. Manager-to-representative relationships are validated, and manager list/assignment operations are team-scoped.
- Validation rejects malformed ObjectIds and unrecognized request fields where schemas are strict. Authentication endpoints are rate limited.

### Intent score

Scoring is computed on the backend from accepted activity events; clients cannot submit an arbitrary company score.

| Event | Points |
|---|---:|
| Homepage Visit | +5 |
| Product Page Visit | +10 |
| Pricing Page Visit | +20 |
| Brochure Download | +15 |
| Contact Form Submission | +30 |
| Repeated Website Visits | +10 |

Scores are rounded and clamped from 0 to 100. Intent bands are **Low: 0–39**, **Medium: 40–69**, and **High: 70–100**. A unique eventId makes retries idempotent. Anonymous events remain at zero until associated with a company. Reversals are recorded as compensating ledger entries instead of silently deleting history. Atlas transactions keep activity and account score updates consistent.

### Leads and campaigns

Lead status changes and ownership are validated on the server, and a lead’s contact must belong to its company. Sales Representatives are constrained to their assigned records. Campaign audience membership is unique per campaign/company; campaign targeting records a snapshot, while Lead.campaignId is the attribution source for campaign lead counts. Metrics are derived from stored records. No fabricated impressions, spend, or delivery totals are presented as real campaign performance.

## API overview

All endpoints use the **/api** prefix. Responses follow the standard success/error envelope documented in [API conventions](docs/api/api-conventions.md). Most routes require a bearer JWT; role permissions are defined in route middleware and service ownership checks.

| Resource | Representative routes |
|---|---|
| Health | **GET /api/health** |
| Authentication | **POST /api/auth/register**, **POST /api/auth/login**, **POST /api/auth/logout**, **GET /api/auth/me**, **PUT /api/auth/profile**, **PUT /api/auth/change-password** |
| Users | **GET/POST /api/users**, **GET/PUT/DELETE /api/users/:id** |
| Companies | **GET/POST /api/companies**, **GET/PUT/DELETE /api/companies/:id**, **GET /api/companies/:id/intent**, **PATCH /api/companies/:id/assign** |
| Contacts | **GET/POST /api/contacts**, **GET/PUT/DELETE /api/contacts/:id** |
| Leads | **GET/POST /api/leads**, **GET/PUT/DELETE /api/leads/:id**, **PATCH /api/leads/:id/status**, **PATCH /api/leads/:id/assign**, **POST /api/leads/:id/notes** |
| Activities | **POST /api/activities**, **GET /api/activities**, **GET /api/activities/demo-companies**, **POST /api/activities/:id/reverse** |
| Campaigns | **GET/POST /api/campaigns**, **GET/PUT/DELETE /api/campaigns/:id**, plus campaign lifecycle and audience membership routes |
| Analytics | **GET /api/analytics/dashboard** |

Exact request/response details and permissions are in [API specification](docs/api/api-specification.md). **There are no Task or Notification API routes at this time.**

## Local setup

### Prerequisites

- Node.js **20.19 or newer** and npm.
- MongoDB Atlas credentials and a network access rule for the development machine, or another suitable MongoDB connection.
- Git.

### 1. Install dependencies and create private environment files

Run from the repository root in PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
cd backend
npm install
cd ../frontend
npm install
```

Edit **backend/.env** locally. Set MONGODB_URI, MONGODB_DB_NAME=marketpulse, a long random JWT_SECRET, allowed CORS_ORIGINS, and one-time BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD values. The frontend API origin is controlled by VITE_API_BASE_URL in **frontend/.env** (default: http://localhost:5000/api). Checked-in example files contain placeholders, not working credentials.

Use a connection URI shaped like:

```text
mongodb+srv://<username>:<URL-ENCODED-PASSWORD>@<cluster-host>/marketpulse?retryWrites=true&w=majority
```

URL-encode reserved characters in the database password. Allow the client’s public IP in the Atlas access list. Do not put secrets in source files, Vite variables, screenshots, or commits. Environment files are ignored by Git.

If the URI does not include a database path, the backend uses MONGODB_DB_NAME, which defaults to **marketpulse**.

### 2. Initialize collections and indexes

```powershell
cd backend
npm run db:init
```

This operation is additive: it creates missing collections and declared indexes and verifies the index set. It does not drop data, collections, or indexes and does not create sample users. Server startup initializes the same schema before reporting database readiness.

### 3. Create the first administrator

```powershell
cd backend
npm run bootstrap:admin
```

The script refuses to create a second Admin. Sign in with the bootstrap credentials and change the temporary password when prompted. Remove BOOTSTRAP_ADMIN_PASSWORD from the local environment file after bootstrap. There is no universal admin password in this repository; an existing workspace’s credentials are specific to its owner and should be shared through a password manager.

### 4. Run the applications

Open two terminals from the repository root:

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm run dev
```

Open http://localhost:5173. The API listens on http://localhost:5000 by default. Confirm server and database readiness with **GET /api/health**; a running HTTP server does not by itself prove MongoDB is connected.

## Verification

Run the maintained checks from each app directory:

```powershell
cd backend
npm test
npm run test:db:integration
```

```powershell
cd frontend
npm test
npm run lint
npm run build
```

| Check | Recorded result |
|---|---|
| Backend Jest/Supertest suite | 52 tests passed. |
| Frontend Vitest/React Testing Library suite | 20 tests passed. |
| Frontend ESLint and production build | Passed. |
| In-memory replica-set database integration | 55 assertions passed; covers persistence, indexes, authorization, event idempotency, campaign targeting, and attribution. |
| Isolated Atlas integration check | 22 assertions passed against a generated marketpulse_it_* database; cleanup targets that generated database. |
| Dependency audits | Backend and frontend reported zero known vulnerabilities at the recorded audit. |
| Live local service check | Backend health reported MongoDB connected; frontend route returned HTTP 200. |

These are dated project results, not a guarantee for every machine or future dependency update. The in-memory integration check does not require the developer’s Atlas data. Only run the Atlas integration command with a URI for a test cluster/account: it creates and drops its own generated test database.

## Security and credential handling

- Never commit environment files, connection strings, JWT secrets, bootstrap passwords, or user passwords.
- Rotate any database credential that has been pasted into a chat, screenshot, or other shared location.
- Use a distinct strong JWT secret and a narrowly scoped Atlas network access rule.
- A local **idpass.txt** may contain generated workspace credentials; it is intentionally ignored by Git. Store credentials in a password manager and delete local plaintext copies when no longer needed.
- Public registration cannot create Admin, Sales Manager, or Marketing Manager users. Use the authenticated Admin user-management flow.
- Database endpoints fail with a service-unavailable response when the database is not ready; check health and server logs before diagnosing a login failure as invalid credentials.

## Repository guide

```text
backend/
  src/
    config/       environment, MongoDB connection, registered models
    constants/    roles, lead/company/campaign/activity values
    controllers/  HTTP request/response handling
    middleware/   auth, RBAC, validation, DB readiness, errors
    models/       nine Mongoose schemas
    routes/       /api endpoint definitions
    scripts/      safe DB init, admin bootstrap, integration checks
    services/     business rules and persistence workflows
    validators/   Joi request schemas
  tests/          backend API, service, model, and security coverage
frontend/
  src/
    components/   reusable UI and role-specific dashboards
    context/      authentication state
    pages/        application screens
    routes/       protected and role-aware route guards
    services/     API client and resource functions
    tests/        UI and route tests
docs/
  architecture.md
  decisions.md
  api/
  database/
project.md         canonical scope and current verified implementation status
README.md          evaluator-oriented setup and implementation guide
```

## Further reading

- [Canonical requirements and implementation status](project.md)
- [Architecture and module interactions](docs/architecture.md)
- [Recorded technical and business decisions](docs/decisions.md)
- [REST API specification](docs/api/api-specification.md)
- [API response conventions](docs/api/api-conventions.md)
- [Database schema design](docs/database/schema-design.md)
- [Database ER diagram](docs/database/er-diagram.md)

This README is a guided map, not a substitute for the implementation or tests. Claims marked implemented should be evaluated against corresponding source and automated checks; listed gaps are deliberate and visible so an evaluator can distinguish delivered behavior from planned work.
