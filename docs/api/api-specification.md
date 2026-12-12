# MarketPulse — Complete REST API & Real-Time Specification

> **Status:** Implementation-ready API contract (no Express routes or controllers implemented yet).  
> **Conventions & RBAC Matrix:** [`docs/api/api-conventions.md`](./api-conventions.md)  
> **Schema Reference:** [`docs/database/schema-design.md`](../database/schema-design.md)  
> **Total REST Endpoints:** **56** (across System Health + all 8 mandatory modules + Demo ERP integration) + Socket.IO real-time notification contract.

---

## 0. System Health (1 Endpoint)

### `GET /api/health`
- **Purpose:** Verify API server availability and MongoDB Atlas readiness independently.
- **Auth / Roles:** Public (no JWT).
- **Success (`200 OK` when connected):** `{ "success": true, "data": { "status": "ok", "server": "up", "database": "connected", "databaseName": "marketpulse", "timestamp": "2026-12-09T05:00:00.000Z" } }`
- **Degraded (`503 Service Unavailable` when disconnected):** `{ "success": false, "data": { "status": "degraded", "server": "up", "database": "disconnected", "databaseName": null, "timestamp": "..." }, "error": { "code": "DATABASE_UNAVAILABLE", "message": "..." } }`

---

## 1. Module 1 — Authentication & User Management (11 Endpoints)

### 1.1 `POST /api/auth/register`
- **Purpose:** Self-register a new user account.
- **Auth / Roles:** Public (rate-limited).
- **Request Body:** `{ "name": "string (2..100, req)", "email": "string (email, req)", "password": "string (min 8, req)" }`
- **Validation & Business Rules:**
  - Rejects client-supplied `role`, `isActive`, or `managerId`; assigns `role: "Sales Representative"` by default (`[ASSUMPTION]`, `OQ-02`).
  - Hashes password with `bcrypt` into `passwordHash`; checks unique `email`.
- **Success (`201 Created`):** `{ "success": true, "data": { "token": "<jwt>", "user": { "_id", "name", "email", "role", "managerId": null, "isActive": true, "createdAt" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `409 CONFLICT` (email exists), `429 RATE_LIMIT_EXCEEDED`.

### 1.2 `POST /api/auth/login`
- **Purpose:** Authenticate user and issue JWT.
- **Auth / Roles:** Public (rate-limited).
- **Request Body:** `{ "email": "string (req)", "password": "string (req)" }`
- **Business Rules:** Verifies password via `bcrypt.compare`; rejects inactive users (`isActive: false`); updates `lastLoginAt`.
- **Success (`200 OK`):** `{ "success": true, "data": { "token": "<jwt>", "user": { "_id", "name", "email", "role", "managerId", "isActive", "lastLoginAt" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (invalid credentials or inactive account), `429 RATE_LIMIT_EXCEEDED`.

### 1.3 `POST /api/auth/logout`
- **Purpose:** Acknowledge user logout.
- **Auth / Roles:** Authenticated (`All roles`).
- **Business Rules:** Stateless JWT model (`[ASSUMPTION]`, `OQ-02`); client discards stored JWT and disconnects Socket.IO.
- **Success (`200 OK`):** `{ "success": true, "message": "Logged out successfully", "data": null }`
- **Errors:** `401 UNAUTHORIZED`.

### 1.4 `GET /api/auth/me`
- **Purpose:** Retrieve current authenticated user's profile.
- **Auth / Roles:** Authenticated (`All roles`).
- **Success (`200 OK`):** `{ "success": true, "data": { "_id", "name", "email", "role", "managerId": { "_id", "name", "email" } | null, "isActive", "lastLoginAt", "createdAt", "updatedAt" } }`
- **Errors:** `401 UNAUTHORIZED`.

### 1.5 `PUT /api/auth/profile`
- **Purpose:** Update authenticated user's own profile details.
- **Auth / Roles:** Authenticated (`All roles`).
- **Request Body:** `{ "name": "string (2..100, opt)", "email": "string (email, opt)" }`
- **Business Rules:** Rejects attempts to change `role`, `isActive`, `managerId`, or `passwordHash`. Checks email uniqueness if changed.
- **Success (`200 OK`):** Updated sanitized `user` object.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `409 CONFLICT` (email in use).

### 1.6 `PUT /api/auth/change-password`
- **Purpose:** Change authenticated user's password.
- **Auth / Roles:** Authenticated (`All roles`).
- **Request Body:** `{ "currentPassword": "string (req)", "newPassword": "string (min 8, req)" }`
- **Business Rules:** Verifies `currentPassword` against `passwordHash`, rejects identical `newPassword`, hashes with `bcrypt`.
- **Success (`200 OK`):** `{ "success": true, "message": "Password updated successfully", "data": null }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (wrong `currentPassword`).

### 1.7 `GET /api/users`
- **Purpose:** List users for User Management or rep assignment dropdowns.
- **Auth / Roles:** Authenticated — `Admin` (all users), `Sales Manager` (active `Sales Representative`s; own team by default or `scope=reps`).
- **Query Params:** `page`, `limit`, `search` (`name`/`email`), `role`, `isActive` (`true`/`false`), `managerId` (`ObjectId`).
- **Success (`200 OK`):** Paginated array of sanitized `User` objects (`passwordHash` omitted) + `meta.pagination`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

### 1.8 `POST /api/users`
- **Purpose:** Create a new user account with an explicit role (Admin User Management).
- **Auth / Roles:** Authenticated — `Admin` only.
- **Request Body:** `{ "name": "string (req)", "email": "string (req)", "password": "string (min 8, req)", "role": "enum (req)", "managerId": "ObjectId | null (opt)", "isActive": "boolean (opt, default true)" }`
- **Business Rules:** If `managerId` is set, verifies referenced user exists, is active, and has `role === "Sales Manager"`.
- **Success (`201 Created`):** Sanitized `User` object.
- **Errors:** `400 VALIDATION_ERROR` (invalid `managerId` role), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 CONFLICT` (duplicate email).

### 1.9 `GET /api/users/:id`
- **Purpose:** View single user details.
- **Auth / Roles:** Authenticated — `Admin` (any user), `Sales Manager` (managed `Sales Representative` only).
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** Sanitized `User` object.
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 1.10 `PUT /api/users/:id`
- **Purpose:** Update user name, email, role, manager assignment, or active status.
- **Auth / Roles:** Authenticated — `Admin` only.
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "name"?, "email"?, "role"?, "managerId"?, "isActive"? }`
- **Business Rules:** Prevents Admin from setting `isActive: false` or demoting their own account. Validates `managerId` references an active `Sales Manager`.
- **Success (`200 OK`):** Updated sanitized `User` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (self-lockout or duplicate email).

### 1.11 `DELETE /api/users/:id`
- **Purpose:** Soft-deactivate a user (`isActive: false`) while preserving historical references.
- **Auth / Roles:** Authenticated — `Admin` only.
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Rejects self-deactivation with `409 CONFLICT`.
- **Success (`200 OK`):** `{ "success": true, "message": "User deactivated", "data": { "_id", "isActive": false } }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`.

---

## 2. Module 2 — Company & Account Management (6 Endpoints)

### 2.1 `GET /api/companies`
- **Purpose:** Search, filter, sort, and paginate company accounts.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`, `Marketing Manager` (all non-archived); `Sales Representative` (`assignedTo === req.user._id` only).
- **Query Params:**
  - `page`, `limit`
  - `search`: string (name/industry/location)
  - `industry`: string
  - `location`: string
  - `companySize`: `'Small' | 'Medium' | 'Large'`
  - `status`: `'Prospect' | 'Customer' | 'Inactive'`
  - `intentLevel`: `'Low' | 'Medium' | 'High'`
  - `minEmployeeCount`, `maxEmployeeCount`: integers `>= 1`
  - `assignedTo`: `ObjectId` (`Admin`/`Sales Manager` only)
  - `includeArchived`: `boolean` (`Admin` only; default `false`)
  - `sortBy`: `'intentScore' | 'annualRevenue' | 'createdAt' | 'lastActivityAt' | 'name'` (default `'intentScore'`)
  - `sortOrder`: `'asc' | 'desc'` (default `'desc'`)
- **Success (`200 OK`):** Paginated list of `Company` documents (with `assignedTo` `{ _id, name }`) + `meta.pagination`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### 2.2 `POST /api/companies`
- **Purpose:** Create a new company account.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`, `Marketing Manager`.
- **Request Body:** `{ "name" (req), "website"?, "industry" (req), "location" (req), "employeeCount"?, "annualRevenue"?, "companySize" (req: Small|Medium|Large), "status"? (Prospect|Customer|Inactive, default Prospect), "assignedTo"? }`
- **Validation & Business Rules:**
  - Rejects client-submitted `intentScore`, `intentLevel`, `lastActivityAt`, or `isArchived`; backend initializes `intentScore: 0`, `intentLevel: "Low"`.
  - If `assignedTo` is provided, verifies target user is an active `Sales Representative` (only `Admin`/`Sales Manager` may assign on creation).
- **Success (`201 Created`):** Created `Company` object.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

### 2.3 `GET /api/companies/:id`
- **Purpose:** Retrieve full company details, summary counts, and intent overview for Company Details page.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`, `Marketing Manager`; `Sales Representative` (`company.assignedTo === req.user._id` only).
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Excludes archived companies (`isArchived: true`) unless caller is `Admin` with `includeArchived=true`.
- **Success (`200 OK`):** `{ "success": true, "data": { "company": { ... }, "summary": { "contactsCount", "openLeadsCount", "activitiesCount" } } }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 2.4 `PUT /api/companies/:id`
- **Purpose:** Update company firmographics and CRM `status`.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`.
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "name"?, "website"?, "industry"?, "location"?, "employeeCount"?, "annualRevenue"?, "companySize"?, "status"? }`
- **Business Rules:** Prohibits updating `intentScore`, `intentLevel`, `lastActivityAt`, or `isArchived` directly.
- **Success (`200 OK`):** Updated `Company` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 2.5 `PATCH /api/companies/:id/assign`
- **Purpose:** Assign or unassign a company to a Sales Representative.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`.
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "assignedTo": "ObjectId | null (req)" }`
- **Business Rules:** When non-null, verifies `assignedTo` exists, `isActive === true`, and `role === "Sales Representative"`. (`Sales Manager` can assign only reps in their managed team if `managerId` is set.)
- **Success (`200 OK`):** Updated `Company` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 2.6 `DELETE /api/companies/:id`
- **Purpose:** Soft-archive a company (`isArchived: true`, `archivedAt`, `archivedBy`) without breaking historical references.
- **Auth / Roles:** Authenticated — `Admin` only.
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Also sets `isArchived: true` on non-converted dependent records only if configured, or keeps Contacts/Leads query-filtered via company state; rejects if already archived (`409` or idempotent `200`). Recommended: `409 CONFLICT` if already archived.
- **Success (`200 OK`):** `{ "success": true, "message": "Company archived", "data": { "_id", "isArchived": true, "archivedAt" } }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`.

---

## 3. Module 3 — Contact & Lead Management (13 Endpoints)

### Contacts (5 Endpoints)

#### 3.1 `GET /api/contacts`
- **Purpose:** List and search contacts across companies or for a specific company.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`, `Marketing Manager` (all non-archived); `Sales Representative` (contacts whose `companyId` is assigned to `req.user._id`).
- **Query Params:** `page`, `limit`, `search` (`firstName`, `lastName`, `email`, `designation`), `companyId` (`ObjectId`), `sortBy` (`createdAt`, `firstName`, `lastName`), `sortOrder`.
- **Success (`200 OK`):** Paginated array of `Contact` documents (populated `companyId: { _id, name }`) + `meta.pagination`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

#### 3.2 `POST /api/contacts`
- **Purpose:** Create a new contact linked to a company.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`; `Sales Representative` (only for assigned companies).
- **Request Body:** `{ "companyId" (ObjectId, req), "firstName" (req), "lastName" (req), "email" (req), "phone"?, "designation"? }`
- **Business Rules:** Verifies `companyId` exists and `isArchived === false`; enforces unique `{ companyId, email }`.
- **Success (`201 Created`):** Created `Contact` object.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` (company missing), `409 CONFLICT` (email already exists for this company).

#### 3.3 `GET /api/contacts/:id`
- **Purpose:** View single contact details.
- **Auth / Roles:** Authenticated — same scope as `GET /api/contacts`.
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** `Contact` object.
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 3.4 `PUT /api/contacts/:id`
- **Purpose:** Update contact information.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`; `Sales Representative` (only if contact's company is assigned to them).
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "firstName"?, "lastName"?, "email"?, "phone"?, "designation"? }`
- **Success (`200 OK`):** Updated `Contact` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (duplicate `{ companyId, email }`).

#### 3.5 `DELETE /api/contacts/:id`
- **Purpose:** Soft-archive a contact (`isArchived: true`, `archivedAt`).
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`.
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Rejects with `409 CONFLICT` if non-archived active `Leads` (`status` not in `['Converted', 'Lost']`) reference this `contactId`.
- **Success (`200 OK`):** `{ "success": true, "message": "Contact archived", "data": { "_id", "isArchived": true } }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`.

### Leads (8 Endpoints)

#### 3.6 `GET /api/leads`
- **Purpose:** List, filter, search, and paginate sales leads.
- **Auth / Roles:** Authenticated — `Admin` (all), `Sales Manager` (team leads where `assignedTo` is in managed team or unassigned), `Sales Representative` (`assignedTo === req.user._id` only). `Marketing Manager` receives `403 FORBIDDEN`.
- **Query Params:** `page`, `limit`, `search` (`title`), `status` (`New`..`Lost`), `companyId`, `contactId`, `assignedTo`, `campaignId`, `source`, `sortBy` (`createdAt`, `estimatedValue`, `updatedAt`), `sortOrder`.
- **Success (`200 OK`):** Paginated list of `Lead` documents (populated `companyId`, `contactId`, `assignedTo`, `campaignId`) + `meta.pagination`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

#### 3.7 `POST /api/leads`
- **Purpose:** Create a new sales lead linked to a company and contact.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`; `Sales Representative` (only for assigned company; `assignedTo` forced to `req.user._id`).
- **Request Body:** `{ "companyId" (req), "contactId" (req), "assignedTo"?, "title"?, "status"? (default New), "estimatedValue"? (default 0), "source"? (default Manual), "campaignId"? }`
- **Business Rules:**
  - Verifies `companyId` and `contactId` exist (non-archived) and `contact.companyId === companyId`.
  - If `campaignId` is provided, verifies campaign exists (`isArchived: false`).
  - If `assignedTo` is set (and differs from creator), generates a `LEAD_ASSIGNED` notification (`DB` + Socket.IO).
- **Success (`201 Created`):** Created `Lead` object.
- **Errors:** `400 VALIDATION_ERROR` (contact/company mismatch), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 3.8 `GET /api/leads/:id`
- **Purpose:** Get full lead details including bounded `notes[]` history.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope), `Sales Representative` (`assignedTo === req.user._id`).
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** Populated `Lead` object.
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 3.9 `PUT /api/leads/:id`
- **Purpose:** Update lead fields (`title`, `estimatedValue`, `source`, `campaignId`, `lostReason`, and optionally `status`).
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope), `Sales Representative` (`assignedTo === req.user._id`).
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Rejects `assignedTo` changes by `Sales Representative` (`403 FORBIDDEN`; use `PATCH /api/leads/:id/assign`). If `status` is supplied, invokes the exact same status-transition service as `PATCH /api/leads/:id/status`.
- **Success (`200 OK`):** Updated `Lead` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 3.10 `PATCH /api/leads/:id/status`
- **Purpose:** Update lead stage across the 7 documented stages (`New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`).
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope), `Sales Representative` (`assignedTo === req.user._id`).
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "status": "enum (req)", "lostReason": "string (opt)" }`
- **Business Rules:**
  - When transitioning to `'Converted'`: sets `convertedAt = now`; promotes `Company.status` from `'Prospect'` to `'Customer'` (`[ASSUMPTION]`, `OQ-04`); checks `Campaign.targetLeadGoal` if `lead.campaignId` is set and fires `CAMPAIGN_TARGET_REACHED` if reached.
  - When leaving `'Converted'`: clears `convertedAt = null`.
  - Generates `LEAD_STATUS_CHANGED` notification (`DB` + Socket.IO) when status actually changes.
- **Success (`200 OK`):** Updated `Lead` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 3.11 `PATCH /api/leads/:id/assign`
- **Purpose:** Assign or reassign a lead to a Sales Representative.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope).
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "assignedTo": "ObjectId | null (req)" }`
- **Business Rules:** Validates `assignedTo` is an active `Sales Representative`. Emits `LEAD_ASSIGNED` notification (`DB` + Socket.IO) to the new assignee.
- **Success (`200 OK`):** Updated `Lead` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 3.12 `POST /api/leads/:id/notes`
- **Purpose:** Append a timestamped sales note to `Lead.notes[]`.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope), `Sales Representative` (`assignedTo === req.user._id`).
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "body": "string (1..1000, req)" }`
- **Business Rules:** Sets `authorId = req.user._id`, `createdAt = now`. Rejects with `409 CONFLICT` if `notes.length >= 100` (schema safety cap).
- **Success (`201 Created`):** Updated `Lead` (or newly appended note + `notes` array).
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`.

#### 3.13 `DELETE /api/leads/:id`
- **Purpose:** Soft-archive a lead (`isArchived: true`, `archivedAt`).
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope).
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** `{ "success": true, "message": "Lead archived", "data": { "_id", "isArchived": true } }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

---

## 4. Modules 4 & 5 — Website Activity Tracking & Buying Intent Scoring (6 Endpoints)

### 4.1 `POST /api/activities` (Public Demo ERP Tracking Ingestion)
- **Purpose:** Ingest visitor activities from the separate Demonstration ERP Website, enforce idempotency, handle anonymous vs. company events, and trigger backend intent scoring.
- **Auth / Roles:** Public (scoped to allowed Demo ERP CORS origin; rate-limited; optional `X-Demo-Tracking-Key` header if configured in `.env`).
- **Request Body:**
  ```json
  {
    "eventId": "evt_7f9a2c10_1733638000",
    "companyId": "67550a... | null",
    "visitorId": "vis_abc123",
    "eventType": "Pricing Page Visit",
    "visitedPage": "/pricing",
    "sessionId": "sess_xyz789",
    "occurredAt": "2026-12-08T05:00:00.000Z",
    "metadata": {
      "brochureName": "ERP-Suite-2026.pdf",
      "enquiry": { "firstName": "Asha", "lastName": "Mehta", "email": "asha@acmejewels.com", "phone": "+91-98...", "designation": "COO", "message": "Requesting demo" }
    }
  }
  ```
- **Validation & Security Rules:**
  - At least one of `companyId` or `visitorId` is required (`visitorId` required if `companyId` is `null`).
  - `eventType` must match the 6 documented values (`Homepage Visit`, `Product Page Visit`, `Pricing Page Visit`, `Brochure Download`, `Contact Form Submission`, `Repeated Website Visits`).
  - Server **ignores or rejects** any client-supplied `pointsAwarded`, `intentScore`, `intentLevel`, `entryType`, or `reversesActivityId`.
- **Idempotency & Scoring Behavior:**
  1. Attempt insert with unique `eventId`. If MongoDB throws duplicate key `E11000` (including under concurrent requests), return **`200 OK`**: `{ "success": true, "data": { "activity": existingActivity, "duplicate": true, "scoreUpdated": false } }`.
  2. **Anonymous (`companyId === null`):** Persist with `pointsAwarded: 0`. No company score is modified.
  3. **Company-Associated (`companyId !== null`):** Inside a MongoDB Atlas transaction (`session.withTransaction`):
     - Verify `Company` exists (`isArchived: false`).
     - Determine `pointsAwarded` strictly on backend (`Homepage Visit`: 5, `Product Page Visit`: 10, `Pricing Page Visit`: 20, `Brochure Download`: 15, `Contact Form Submission`: 30, `Repeated Website Visits`: 10; repeated-visit / per-session suppression rules applied cleanly without client trust).
     - Insert `Activity` (`entryType: "Event"`).
     - If `visitorId` is also present, associate any prior unattributed anonymous records (`{ visitorId, companyId: null }`) to `companyId` and credit their documented points.
     - Recalculate `Company.intentScore = Math.min(Math.max(sum(pointsAwarded), 0), 100)`, derive `Company.intentLevel` (`0–39` `Low`, `40–69` `Medium`, `70–100` `High`), and update `Company.lastActivityAt`.
     - If `intentScore` crossed `>= 70` (from `< 70`), generate `HIGH_INTENT_COMPANY` notification(s).
     - If `eventType === "Contact Form Submission"` and `metadata.enquiry` is provided, optionally create/upsert `Contact` and create a `Lead` (`source: "Website Enquiry"`, auto-attributing `campaignId` if the company is targeted by an active `Campaign`).
- **Success (`201 Created` for new event; `200 OK` for duplicate `eventId`):** `{ "success": true, "data": { "activity", "duplicate": false, "scoreUpdated": true, "companyIntent": { "companyId", "intentScore", "intentLevel" } | null } }`
- **Errors:** `400 VALIDATION_ERROR` / `INVALID_ID`, `404 NOT_FOUND` (if `companyId` invalid/archived), `429 RATE_LIMIT_EXCEEDED`.

### 4.2 `GET /api/activities/demo-companies`
- **Purpose:** Provide minimal simulated company selector options for the Demonstration ERP Website (`project.md` §4.4).
- **Auth / Roles:** Public (Demo ERP CORS origin; rate-limited).
- **Success (`200 OK`):** Array of non-archived companies projected strictly to `{ "_id", "name", "industry" }` (never exposes `annualRevenue`, `intentScore`, `contacts`, or `leads`).

### 4.3 `GET /api/activities`
- **Purpose:** Retrieve activity timeline records with filtering and pagination.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`, `Marketing Manager` (all); `Sales Representative` (only activities where `companyId` belongs to companies assigned to `req.user._id`).
- **Query Params:** `page`, `limit`, `companyId`, `visitorId`, `eventType`, `entryType` (`Event` | `Reversal`), `from` (ISO date), `to` (ISO date).
- **Success (`200 OK`):** Paginated `Activity` list sorted `{ occurredAt: -1 }` + `meta.pagination`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### 4.4 `GET /api/companies/:id/intent`
- **Purpose:** Return a company's current buying intent score, classification, and database-aggregated breakdown by `eventType`.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`, `Marketing Manager`; `Sales Representative` (assigned companies only).
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "companyId": "67550a...",
      "intentScore": 80,
      "intentLevel": "High",
      "rawPoints": 80,
      "maxScore": 100,
      "lastActivityAt": "2026-12-08T05:00:00.000Z",
      "breakdown": [
        { "eventType": "Homepage Visit", "eventCount": 1, "netPoints": 5 },
        { "eventType": "Pricing Page Visit", "eventCount": 1, "netPoints": 20 }
      ]
    }
  }
  ```
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 4.5 `POST /api/activities/associate`
- **Purpose:** Manually associate unattributed anonymous activities (`visitorId`, `companyId: null`) with a `Company` and recalculate its intent score.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`, `Sales Representative` (for assigned company only).
- **Request Body:** `{ "visitorId": "string (req)", "companyId": "ObjectId (req)" }`
- **Business Rules:** Runs in a MongoDB transaction; links matching `{ visitorId, companyId: null }` records, assigns activity points, and recalculates `Company.intentScore` + `intentLevel`.
- **Success (`200 OK`):** `{ "success": true, "data": { "associatedCount": 3, "companyIntent": { "companyId", "intentScore", "intentLevel" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 4.6 `POST /api/activities/:id/reverse`
- **Purpose:** Append a compensating `Reversal` entry for an erroneous activity and recalculate company intent score (preserving append-only history).
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager`.
- **Path Params:** `id` (`ObjectId` of original `Event` activity).
- **Request Body:** `{ "reason": "string (3..300, req)" }`
- **Business Rules:** Rejects reversing an anonymous/zero-point event or another `Reversal` (`400`), and prevents double-reversal via unique partial index on `reversesActivityId` (`409 CONFLICT`). Executes inside a MongoDB transaction.
- **Success (`201 Created`):** `{ "success": true, "data": { "reversalActivity": { ... }, "companyIntent": { "companyId", "intentScore", "intentLevel" } } }`
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`.

---

## 5. Module 6 — Marketing Campaign Management (9 Endpoints)

### 5.1 `GET /api/campaigns`
- **Purpose:** List, search, and filter marketing campaigns.
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager`.
- **Query Params:** `page`, `limit`, `search` (`name`), `status` (`Draft` | `Active` | `Completed`), `targetIndustry`, `targetLocation`, `sortBy` (`createdAt` | `startDate` | `name`), `sortOrder`, `includeArchived` (`Admin` only). Marketing Managers see campaigns they created; Admins can see all campaigns.
- **Success (`200 OK`):** Paginated array of `Campaign` objects + `meta.pagination`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

### 5.2 `POST /api/campaigns`
- **Purpose:** Create a new marketing campaign and optionally populate matching target accounts.
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager`.
- **Request Body:** `{ "name" (req), "description"?, "targetIndustry"?, "targetLocation"?, "targetCompanySizes"? ([Small, Medium, Large]), "minimumIntentScore"? (0..100, default 0), "startDate" (ISO, req), "endDate" (ISO >= startDate, req), "targetLeadGoal"? (>=1), "autoPopulateTargets"? (boolean, default true) }`
- **Business Rules:** Initial `status` is `'Draft'`; `createdBy = req.user._id`. If `autoPopulateTargets` is `true`, inserts matching non-archived companies into `CampaignAccounts` (`selectionType: "CriteriaMatch"`).
- **Success (`201 Created`):** `{ "success": true, "data": { "campaign": { ... }, "targetedAccountsCount": 12 } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

### 5.3 `GET /api/campaigns/:id`
- **Purpose:** Retrieve campaign details and real-time aggregated performance metrics (`project.md` §4.6).
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager`.
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Metrics are computed dynamically from `CampaignAccounts`, `Contacts`, and `Leads` (`Lead.campaignId`)—no duplicate counters stored on `CampaignAccounts`.
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "campaign": { ... },
      "performance": {
        "totalTargetedCompanies": 18,
        "totalTargetedContacts": 47,
        "enquiriesCount": 9,
        "convertedLeadsCount": 3,
        "conversionRate": 33.33
      }
    }
  }
  ```
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 5.4 `PUT /api/campaigns/:id`
- **Purpose:** Update campaign details and targeting criteria.
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager` (creator or `Admin`).
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Rejects edits if `status === "Completed"` (`409 INVALID_STATE_TRANSITION`).
- **Success (`200 OK`):** Updated `Campaign` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`.

### 5.5 `PATCH /api/campaigns/:id/status`
- **Purpose:** Transition campaign lifecycle (`Draft` → `Active` → `Completed`).
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager` (creator or `Admin`).
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "status": "Draft | Active | Completed" }`
- **Business Rules:** Allows `Draft → Active` and `Active → Completed` (and `Draft → Completed` if explicitly cancelled/closed); rejects reverting `Completed` (`409 INVALID_STATE_TRANSITION`).
- **Success (`200 OK`):** Updated `Campaign` object.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`.

### 5.6 `GET /api/campaigns/:id/accounts`
- **Purpose:** List companies targeted by a campaign (`CampaignAccounts` joined with `Company` + attributed `Lead` counts).
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager`.
- **Path Params:** `id` (`ObjectId`).
- **Query Params:** `page`, `limit`, `search`.
- **Success (`200 OK`):** Paginated target account rows (`company`, `selectionType`, `intentScoreAtTargeting`, `attributedLeadsCount`, `convertedLeadsCount`) + `meta.pagination`.
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 5.7 `POST /api/campaigns/:id/accounts`
- **Purpose:** Add companies to a campaign either by running criteria match (`mode: "criteria"`) or explicit manual selection (`mode: "manual"`).
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager`.
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "mode": "criteria | manual (req)", "companyIds": ["ObjectId"] }` (`companyIds` required when `mode === "manual"`).
- **Business Rules:** Disallowed when `campaign.status === "Completed"` (`409`). Maps `mode: "criteria"` to `selectionType: "CriteriaMatch"` and `mode: "manual"` to `selectionType: "ManualSelection"`. Skips companies already present via `{ campaignId, companyId }` uniqueness and records `intentScoreAtTargeting`.
- **Success (`200 OK`):** `{ "success": true, "data": { "addedCount": 4, "totalTargetedCompanies": 22 } }`
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`.

### 5.8 `DELETE /api/campaigns/:id/accounts/:companyId`
- **Purpose:** Remove a company from a campaign's target list (`CampaignAccounts`).
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager`.
- **Path Params:** `id` (`ObjectId`), `companyId` (`ObjectId`).
- **Business Rules:** Disallowed when `campaign.status === "Completed"` (`409`).
- **Success (`200 OK`):** `{ "success": true, "message": "Company removed from campaign", "data": null }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`.

### 5.9 `DELETE /api/campaigns/:id`
- **Purpose:** Soft-archive a campaign (`isArchived: true`, `archivedAt`).
- **Auth / Roles:** Authenticated — `Admin`, `Marketing Manager` (creator or `Admin`).
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** `{ "success": true, "message": "Campaign archived", "data": { "_id", "isArchived": true } }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

---

## 6. Module 7 — Analytics Dashboard (1 Endpoint)

### 6.1 `GET /api/analytics/dashboard`
- **Purpose:** Deliver role-specific dashboard telemetry powered by MongoDB aggregations scoped to the authenticated user's role (`project.md` §4.7).
- **Auth / Roles:** Authenticated (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`).
- **Role Scoping & Structure:**
  - `Admin`: `{ role: "Admin", users: { totalUsers, activeUsers, inactiveUsers, mustChangePasswordCount, roleDistribution }, overview: { totalCompanies, highIntentAccounts, totalContacts, totalActivities, totalLeads, openLeads, convertedLeads, conversionRate, revenuePipeline, leadsByStatus }, highIntentCompanies, recentActivities, moduleAvailability }`.
  - `Sales Manager`: `{ role: "Sales Manager", teamSummary, repPerformance, highIntentCompanies, moduleAvailability }`.
  - `Sales Representative`: `{ role: "Sales Representative", personalSummary, assignedCompanies, recentActivities, moduleAvailability }`.
  - `Marketing Manager`: `{ role: "Marketing Manager", intelligence, companiesByIndustry, topEngagedCompanies, recentActivities, moduleAvailability }`.
  - Unimplemented modules (Campaigns, Tasks) return `{ available: false, reason }` rather than fabricated metrics.
- **Errors:** `401 UNAUTHORIZED`, `503 DATABASE_UNAVAILABLE`.

---

## 7. Module 8 — Task Management & Notifications (9 Endpoints + Socket.IO)

### Tasks (6 Endpoints)

#### 7.1 `GET /api/tasks`
- **Purpose:** List tasks with time-derived `effectiveStatus` (`Overdue` when `status !== 'Completed' && dueDate < now`).
- **Auth / Roles:** Authenticated — `Admin` (all), `Sales Manager` (self + managed team), `Sales Representative` & `Marketing Manager` (own tasks only: `assignedTo === req.user._id`).
- **Query Params:** `page`, `limit`, `status` (`Pending` | `In Progress` | `Completed` | `Overdue`), `priority` (`Low` | `Medium` | `High`), `assignedTo`, `companyId`, `leadId`, `sortBy` (`dueDate`, `createdAt`, `priority`), `sortOrder` (default `dueDate` `asc`).
- **Business Rules:** Filtering `status=Overdue` translates to `{ status: { $ne: "Completed" }, dueDate: { $lt: now } }`; filtering `status=Pending` or `In Progress` excludes overdue or exposes persisted `status` cleanly (`effectiveStatus` returned on every item).
- **Success (`200 OK`):** Paginated `Task` list (each item includes persisted `status` + derived `effectiveStatus` + `isOverdue`) + `meta.pagination`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

#### 7.2 `POST /api/tasks`
- **Purpose:** Create a follow-up task.
- **Auth / Roles:** Authenticated (`All roles`). `Sales Representative` and `Marketing Manager` may only assign to themselves (`assignedTo: req.user._id`); `Admin` and `Sales Manager` may assign to team members.
- **Request Body:** `{ "title" (req), "description"?, "assignedTo"? (default req.user._id), "companyId"?, "leadId"?, "dueDate" (ISO, req), "priority"? (Low|Medium|High, default Medium) }`
- **Business Rules:** Validates optional `companyId` and `leadId` exist (and `lead.companyId === companyId` if both provided).
- **Success (`201 Created`):** Created `Task` object with derived `effectiveStatus`.
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 7.3 `GET /api/tasks/:id`
- **Purpose:** View single task details.
- **Auth / Roles:** Authenticated — same ownership/team scope as `GET /api/tasks`.
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** `Task` object with `effectiveStatus`.
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 7.4 `PUT /api/tasks/:id`
- **Purpose:** Update task details (`title`, `description`, `dueDate`, `priority`, `status` in `['Pending', 'In Progress', 'Completed']`, `assignedTo` for `Admin`/`Sales Manager`).
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope), assignee (`Sales Representative` / `Marketing Manager` on own task, excluding `assignedTo` reassignment).
- **Path Params:** `id` (`ObjectId`).
- **Business Rules:** Sets `completedAt = now` when `status === "Completed"` (clears `completedAt = null` if reopened).
- **Success (`200 OK`):** Updated `Task` object with `effectiveStatus`.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 7.5 `PATCH /api/tasks/:id/status`
- **Purpose:** Update task workflow status (`Pending`, `In Progress`, `Completed`).
- **Auth / Roles:** Authenticated — same scope as `PUT /api/tasks/:id`.
- **Path Params:** `id` (`ObjectId`).
- **Request Body:** `{ "status": "Pending | In Progress | Completed" }`
- **Success (`200 OK`):** Updated `Task` object with `effectiveStatus`.
- **Errors:** `400 INVALID_ID` / `VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 7.6 `DELETE /api/tasks/:id`
- **Purpose:** Delete a task.
- **Auth / Roles:** Authenticated — `Admin`, `Sales Manager` (team scope), or `createdBy === req.user._id`.
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** `{ "success": true, "message": "Task deleted", "data": null }`
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### Notifications (3 Endpoints + Socket.IO)

#### 7.7 `GET /api/notifications`
- **Purpose:** Retrieve authenticated user's persisted notifications from MongoDB (supports unread badge count + Notifications page).
- **Auth / Roles:** Authenticated (`All roles`, scoped strictly to `recipientId === req.user._id`).
- **Query Params:** `page`, `limit`, `isRead` (`true` | `false`), `type` (one of the 5 enum triggers).
- **Success (`200 OK`):** `{ "success": true, "data": [...], "meta": { "unreadCount": 4, "pagination": { ... } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

#### 7.8 `PATCH /api/notifications/:id/read`
- **Purpose:** Mark a single notification as read (`isRead: true`, `readAt: now`).
- **Auth / Roles:** Authenticated (`All roles`, must satisfy `notification.recipientId === req.user._id`).
- **Path Params:** `id` (`ObjectId`).
- **Success (`200 OK`):** Updated `Notification` object.
- **Errors:** `400 INVALID_ID`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### 7.9 `PATCH /api/notifications/read-all`
- **Purpose:** Mark all unread notifications for `req.user._id` as read.
- **Auth / Roles:** Authenticated (`All roles`).
- **Success (`200 OK`):** `{ "success": true, "data": { "modifiedCount": 4 } }`
- **Errors:** `401 UNAUTHORIZED`.

### Socket.IO Real-Time Contract
- **Connection & Auth:** Client connects with `auth: { token: "<jwt>" }`. Server verifies JWT in `io.use(...)` middleware, rejects invalid tokens, and joins socket to room `user:<userId>`.
- **Server → Client Event:** `notification:new` emitting the exact persisted `Notification` JSON document (`_id`, `recipientId`, `type`, `title`, `message`, `relatedEntityType`, `relatedEntityId`, `isRead`, `createdAt`).
- **Persistence Guarantee:** Socket.IO never replaces REST persistence; notifications are saved to MongoDB first so offline/reconnecting clients fetch missed alerts via `GET /api/notifications`.

---

## 8. Demonstration ERP Website Integration Contract

The separate Demonstration ERP Website (`demo-erp-site/`) interacts with MarketPulse using only **`GET /api/activities/demo-companies`** and **`POST /api/activities`**, practical for either React+Vite or plain HTML/CSS/JS (`fetch`):

1. **Visitor & Session Tracking (`localStorage` / `sessionStorage`):**
   - Generate and persist `visitorId` in `localStorage` (identifies returning visitor across sessions).
   - Generate `sessionId` in `sessionStorage` (identifies current browser tab session).
   - Optional simulated company identity selector stores `companyId` (selected from `GET /api/activities/demo-companies`) or leaves `companyId: null` for anonymous browsing.
2. **Idempotency (`eventId`):**
   - Each page visit / action constructs a deterministic or unique `eventId` (e.g., `${sessionId}_${eventType}_${visitedPage}` for per-session visit deduplication, or `crypto.randomUUID()` for repeated downloads/form submissions).
3. **Mapped Demo Actions → `POST /api/activities`:**

| Demo Website Action | `eventType` | `visitedPage` | Extra `metadata` |
|---|---|---|---|
| Open Homepage | `"Homepage Visit"` | `"/"` | `{}` |
| Open Product Page | `"Product Page Visit"` | `"/product"` | `{}` |
| Open Pricing Page | `"Pricing Page Visit"` | `"/pricing"` | `{}` |
| Click Brochure Download | `"Brochure Download"` | `"/product"` or `"/pricing"` | `{ "brochureName": "ERP-Brochure.pdf" }` |
| Submit Contact Form | `"Contact Form Submission"` | `"/contact"` | `{ "enquiry": { "firstName", "lastName", "email", "phone", "designation", "message" } }` |
| Return in New Session | `"Repeated Website Visits"` | current path | `{ "previousSessionsDetected": true }` *(also validated/detected server-side)* |

---

## 9. Reusable Error Response Examples

- **Validation Failure (`400 Bad Request`):**
  `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": [{ "field": "endDate", "message": "endDate must be on or after startDate" }] } }`
- **Invalid ObjectId (`400 Bad Request`):**
  `{ "success": false, "error": { "code": "INVALID_ID", "message": "Invalid resource identifier format" } }`
- **Unauthorized (`401 Unauthorized`):**
  `{ "success": false, "error": { "code": "UNAUTHORIZED", "message": "Authentication required or token invalid" } }`
- **Forbidden Role / Ownership (`403 Forbidden`):**
  `{ "success": false, "error": { "code": "FORBIDDEN", "message": "You do not have permission to access or modify this resource" } }`
- **Not Found (`404 Not Found`):**
  `{ "success": false, "error": { "code": "NOT_FOUND", "message": "Requested company was not found" } }`
- **Duplicate Event (`200 OK` Idempotent Response on `POST /api/activities`):**
  `{ "success": true, "data": { "activity": { "_id": "...", "eventId": "evt_123" }, "duplicate": true, "scoreUpdated": false } }`
- **Conflict / Invalid State Transition (`409 Conflict`):**
  `{ "success": false, "error": { "code": "INVALID_STATE_TRANSITION", "message": "Completed campaigns cannot be edited" } }`
- **Rate Limit Exceeded (`429 Too Many Requests`):**
  `{ "success": false, "error": { "code": "RATE_LIMIT_EXCEEDED", "message": "Too many requests; please try again later" } }`
- **Internal Server Error (`500 Internal Server Error`):**
  `{ "success": false, "error": { "code": "INTERNAL_ERROR", "message": "An unexpected error occurred" } }`
