# MarketPulse — Architectural & Business Decisions Log

> **Purpose:** Tracks confirmed project decisions (`[AGREED]` / `[REQUIRED]`), verified implementation choices (`[VERIFIED]`), database/API working defaults (`[RECOMMENDATION]` / `[ASSUMPTION]`), and remaining open items (`[OPEN]`).
>
> **Rule:** Never alter requirements in [`project.md`](../project.md) silently. Cross-reference `project.md` §14 (`OQ-01`–`OQ-12`).

---

## 1. Confirmed & Implemented Decisions

| ID | Decision | Status | Details & Rationale |
|---|---|---|---|
| **CD-01** | Product & Domain Scope | `[REQUIRED]` / `[AGREED]` | MarketPulse — AI-Powered B2B Sales & Marketing Intelligence Platform (8 mandatory modules + separate Demo ERP website). |
| **CD-02** | Primary Technology Stack | `[REQUIRED]` / `[AGREED]` | MERN stack: MongoDB, Express.js, React.js (JavaScript), Node.js, plus JWT, `bcrypt`, Mongoose, React Router, and Socket.IO. |
| **CD-03** | Database Hosting | `[AGREED]` | **MongoDB Atlas** (configured by user; supports multi-document ACID transactions). Credentials remain out of Git (`.env` only). |
| **CD-04** | Development Workflow | `[AGREED]` | **Module-by-module full-stack delivery:** build backend and frontend for each module, integrate, test, and review before proceeding to the next module. |
| **CD-05** | Demo ERP Website Separation | `[REQUIRED]` / `[AGREED]` | The demonstration ERP website is built as a **separate application** sending tracked activity events to the MarketPulse backend. |
| **CD-06** | Repository Baseline (`OQ-01`) | `[VERIFIED]` / `[AGREED]` | Greenfield workspace initialized from `project.md` with Git initialized at the repository root. |
| **CD-07** | Intent Classification Labels | `[AGREED]` | Stored `Company.intentLevel` enum values are **`Low`**, **`Medium`**, **`High`** (thresholds `0–39`, `40–69`, `70–100`, max `100`). |

---

## 2. Implemented Foundation & Module 1 Decisions (TASK 04)

| ID | Ref | Topic | Implemented Choice | Status | Details & Rationale |
|---|---|---|---|---|---|
| **IMPL-01** | `OQ-10` | Frontend Styling & Design System | **Tailwind CSS v3** (`Space Grotesk` + `IBM Plex Sans`, warm off-white `#F7F6F2`, charcoal `#1C1917`, deep teal `#0F625B`) | `[VERIFIED]` | Refined in TASK 05 to an editorial B2B SaaS palette replacing `Inter`/indigo defaults with restrained 1px hairline borders and asymmetric layouts. |
| **IMPL-02** | `OQ-11` | Frontend HTTP Client | **Axios** | `[VERIFIED]` | Centralized `apiClient` in `frontend/src/services/apiClient.js` with JWT request interceptor and 401 session-clear handler. |
| **IMPL-03** | — | Frontend Build & Tooling | **Vite + React 18 + ESLint** | `[VERIFIED]` | Fast local HMR and production bundling (`npm run build`), plus `lucide-react` for UI icons. |
| **IMPL-04** | — | Validation, Security & Hashing | **Joi + `bcryptjs` + Helmet + `express-rate-limit`** | `[VERIFIED]` | Strict schema validation (`unknown(false)`), pure-JS bcrypt hashing (`SALT_ROUNDS = 10`), security headers, CORS allowlist, and rate limiting on `/api/auth/login` & `/api/auth/register`. |
| **IMPL-05** | `OQ-02` | Public Registration & Token Strategy | Default `Sales Representative` role; stateless `24h` JWT | `[VERIFIED]` / `[ASSUMPTION]` | `POST /api/auth/register` rejects client-supplied `role`/`isActive`/`managerId` (`400`) and forces `Sales Representative`. `POST /api/auth/logout` uses client-side JWT discard per 9-collection baseline. |
| **IMPL-06** | `OQ-02` | First-Admin Bootstrap & First-Login Rotation | Env-driven one-time CLI (`npm run bootstrap:admin`) + `User.mustChangePassword` guard | `[VERIFIED]` | `bootstrapAdmin.js` creates the first `Admin` with `mustChangePassword: true`; `authMiddleware` blocks workspace routes (`403 PASSWORD_CHANGE_REQUIRED`) until `/api/auth/change-password` sets an 8–128 character password with uppercase and lowercase letters, a number, and a non-whitespace symbol. |
| **IMPL-07** | — | Automated Testing Stack | **Jest + Supertest** (backend) & **Vitest + RTL** (frontend) | `[VERIFIED]` | Covers auth flows, RBAC/ownership checks, validation errors, bootstrap refusal, and protected route/UI tests. |
| **IMPL-08** | — | Environment Configuration | Per-app `.env.example` (`backend/.env.example`, `frontend/.env.example`) | `[VERIFIED]` | Separates backend secrets (`MONGODB_URI`, `JWT_SECRET`, `BOOTSTRAP_ADMIN_*`) from public Vite `VITE_*` variables. |
| **IMPL-09** | — | Graceful DB Readiness & Default DB Name | `MONGODB_DB_NAME` fallback (`marketpulse`) + `503 DATABASE_UNAVAILABLE` | `[VERIFIED]` | `connectDB` defaults `dbName` to `marketpulse` when URI path is empty; `/api/health` distinguishes `server: "up"` from `database: "connected" \| "disconnected"`, and `requireDatabase` middleware fails fast with `503`. |
| **IMPL-10** | `OQ-03`, `OQ-06` | Activity Ingestion, Intent Engine & Role Dashboards | Append-only `Activity` ledger + Atlas transactions + 4 role-scoped dashboards | `[VERIFIED]` | Implemented deterministic scoring (`+5/+10/+20/+15/+30/+10`, max 100, `Low`/`Medium`/`High`), unique `eventId` idempotency, anonymous isolation, reversals, and distinct dashboards for `Admin`, `Sales Manager`, `Sales Representative`, and `Marketing Manager`. |
| **IMPL-11** | `OQ-05` | Campaign Management & Safe DB Initialization | Campaign CRUD, campaign audience snapshots, canonical lead attribution, dynamic metrics; additive `npm run db:init` | `[VERIFIED]` | Campaign APIs/UI and all documented Mongoose schemas are implemented. The initializer calls `createIndexes` without dropping data/indexes, validates the declared index set, and runs before backend readiness. All nine Atlas collections initialized successfully; both an isolated ephemeral replica-set run and an isolated generated Atlas database run passed. |
| **IMPL-12** | — | MongoDB Driver Security | Mongoose 9.13.4 with MongoDB Node.js driver 7.9.1 | `[VERIFIED]` | Upgraded from Mongoose 8 to the maintained major that supports a patched driver line, addressing the critical SRV redirection advisory; MongoDB 9 migration changes were applied to validation hooks and `findByIdAndUpdate`. Runtime requires Node.js 20.19 or newer. |
| **IMPL-13** | — | Frontend Dependency Security | React Router 7.18.7; Vitest 5.1.2 | `[VERIFIED]` | Applied patched React Router and Vitest releases; retained declarative routing APIs. Both frontend tests and the production build pass, and the full frontend dependency audit reports zero vulnerabilities. |
| **IMPL-14** | — | Backend Toolchain Dependency Security | `glob` 14.0.6 and `minimatch` 11.0.12 overrides | `[VERIFIED]` | Patched the Jest and nodemon transitive toolchain advisories without changing application code. Backend tests pass and the full backend dependency audit reports zero vulnerabilities. |

---

## 3. Database & REST API Architecture Decisions (TASK 02 & TASK 03)

| ID | Ref | Topic | Chosen Design | Status | Rationale |
|---|---|---|---|---|---|
| **DB-01** | `OQ-03` | Event Idempotency | Required `Activity.eventId` with non-sparse unique index `{ eventId: 1 }` | `[RECOMMENDATION]` | Enforces database-level idempotency under concurrent requests (`POST /api/activities` catches `E11000` and returns `200` with `duplicate: true`). |
| **DB-02** | `OQ-03` | Anonymous Activity Isolation | `companyId: null` + required `visitorId`, `pointsAwarded: 0` | `[RECOMMENDATION]` | Anonymous traffic never modifies any company's score until associated. |
| **DB-03** | `OQ-03` | Append-Only Activity Ledger | `entryType` (`Event`/`Reversal`), `reversesActivityId`, Atlas transaction + `$sum` recalculation | `[RECOMMENDATION]` | Preserves audit trail without silent deletes; ACID transaction keeps `Activity` and `Company.intentScore` consistent. |
| **DB-04** | `OQ-09` | Relationship Status vs. Archival | `Company.status` separated from `isArchived` (`Boolean`) + `archivedAt` + `archivedBy` | `[RECOMMENDATION]` | Protects historical analytics/references while hiding archived accounts by default. |
| **DB-05** | `OQ-05` | Campaign Attribution Single Source | `CampaignAccounts` = targeting snapshot only; `Lead.campaignId` = canonical attribution source | `[RECOMMENDATION]` | Avoids duplicate counters on `CampaignAccount`. |
| **DB-06** | `OQ-07` | Time-Derived Task Overdue | Persisted `Task.status` (`Pending`/`In Progress`/`Completed`); `Overdue` derived dynamically | `[RECOMMENDATION]` | Avoids brittle status-mutation cron jobs while supporting all 4 UI/API statuses. |
| **DB-07** | `OQ-04` | Lead Notes & Follow-ups | Embedded `Lead.notes[]` (100-entry safety cap) + follow-ups in `Tasks` (`Task.leadId`) | `[RECOMMENDATION]` | Stays within the 9-collection baseline and eliminates redundant follow-up date fields. |
| **API-01** | — | Base Path & Envelopes | `/api` prefix; uniform `{ success, data, meta }` and `{ success, error: { code, message, details } }` | `[VERIFIED]` | Implemented in `backend/src/utils/apiResponse.js` and `errorMiddleware.js`. |
| **API-02** | — | Public Demo ERP Tracking | `POST /api/activities` + minimal `GET /api/activities/demo-companies` (`_id`, `name`, `industry`) | `[RECOMMENDATION]` | Enables simulated company selection without exposing internal CRM data. |
| **API-03** | `OQ-06` | Role-Scoped Dashboard API | Single `GET /api/analytics/dashboard` returning role-filtered KPIs + 6 charts | `[RECOMMENDATION]` | Minimizes dashboard HTTP round-trips while enforcing backend role boundaries. |

---

## 4. Remaining Pending Stack & Open Business Questions

- **`AD-03` (`OQ-12` Chart Library):** **Recharts** recommended over Chart.js (pending Module 7 Analytics Dashboard implementation).
- **`AD-06` (Demo ERP Website Stack):** Separate **React + Vite** app (`demo-erp-site/`) recommended over static HTML/JS (pending Modules 4 & 5 implementation).
- **Business-Rule Working Assumptions (`OQ-03`–`OQ-09`):** Recorded in [`docs/database/schema-design.md`](./database/schema-design.md) §5 (`annualRevenue` in USD, repeated-visit per `sessionId`, lead conversion promoting `Prospect` → `Customer`, `24h` task reminder window, `targetLeadGoal` on `Campaign`) — adjust prior to implementing the respective modules if product rules differ.
