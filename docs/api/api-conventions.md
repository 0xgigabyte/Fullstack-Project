# MarketPulse — REST API Conventions & Security Standards

> **Status:** Implementation-ready contract (no Express routes or controllers implemented yet).  
> **Companion Specification:** [`docs/api/api-specification.md`](./api-specification.md)  
> **Schema Reference:** [`docs/database/schema-design.md`](../database/schema-design.md)

---

## 1. Base Path & Versioning

- **Base Path:** `/api` (e.g., `/api/auth/login`, `/api/companies`, `/api/analytics/dashboard`), matching the reference endpoints in [`project.md`](../../project.md) §7 (`[RECOMMENDATION]`, avoiding redundant `/api/v1` indirection for an educational MERN codebase while leaving room for future versioned prefixes if ever needed).
- **Content-Type:** `application/json; charset=utf-8` for all request and response bodies.
- **CORS Policy:** Strict allowlist configured via environment variables permitting only the MarketPulse Frontend origin and Demonstration ERP Website origin.

---

## 2. HTTP Methods & Resource Naming

- Plural nouns for collection resources (`/users`, `/companies`, `/contacts`, `/leads`, `/activities`, `/campaigns`, `/tasks`, `/notifications`).
- Standard method semantics:
  - `GET`: Safe, read-only retrieval (never mutates state).
  - `POST`: Resource creation, action commands (`/login`, `/logout`, `/notes`, `/associate`, `/reverse`), or event ingestion.
  - `PUT`: Updating primary editable resource fields.
  - `PATCH`: Targeted state transitions or partial sub-operations (`/status`, `/assign`, `/read`, `/read-all`).
  - `DELETE`: Soft archival (`isArchived: true` / `isActive: false`) on core CRM entities (`Users`, `Companies`, `Contacts`, `Leads`, `Campaigns`), association removal (`CampaignAccounts`), or task deletion. `Activities` and `Notifications` have no `DELETE` endpoint.

---

## 3. Authentication & Token Handling

- **JWT Bearer Auth:** Protected endpoints require `Authorization: Bearer <jwt>` (`[REQUIRED]`).
- **Token Claims (`[RECOMMENDATION]`):** `{ sub: userId, role }` signed with `JWT_SECRET`, default expiration `24h` (`[ASSUMPTION]`, `OQ-02`).
- **Middleware Behavior:**
  1. Verifies JWT signature and expiration.
  2. Queries `User` by `sub` (excluding `passwordHash`) and confirms `user.isActive === true`.
  3. Attaches `req.user` (`{ _id, name, email, role, managerId, isActive }`) to the request; rejects missing/invalid/expired/inactive tokens with `401 UNAUTHORIZED`.
- **Sensitive Field Protection (`[REQUIRED]`):** `passwordHash` (`select: false`) and internal server metadata are never serialized in any response.

---

## 4. Backend Role-Based Authorization (RBAC) & Ownership Matrix

Authorization is **enforced on every protected backend route** (`[REQUIRED]`). Frontend route guards are UX-only.

| Resource / Domain | `Admin` | `Sales Manager` | `Sales Representative` | `Marketing Manager` |
|---|---|---|---|---|
| **Users (`/api/users`)** | Full CRUD + soft-deactivate | Read team / Sales Reps (`GET`) | Denied (`403`) | Denied (`403`) |
| **Companies (`/api/companies`)** | Full CRUD + assign + archive + `includeArchived` | Read/create/update all non-archived + assign reps | Read **only assigned** (`assignedTo === user._id`) | Read non-archived (for campaign targeting) |
| **Contacts (`/api/contacts`)** | Full CRUD + archive | Full CRUD + archive | CRUD **only for assigned companies** (no delete/archive) | Read non-archived |
| **Leads (`/api/leads`)** | Full CRUD + status + assign + notes + archive | Team-scoped CRUD + status + assign + notes + archive | Read/create/update/status/notes **only for assigned** (`assignedTo === user._id` or assigned company on create); cannot reassign | Denied (`403`) *(sees campaign aggregates via Campaigns/Analytics)* |
| **Activities (`/api/activities`)** | Read all + associate + reverse | Read all + associate + reverse | Read **only for assigned companies** + associate | Read all (engagement visibility) |
| **Demo Tracking (`POST /api/activities`)** | Public (Demo ERP origin, payload validated & rate-limited; no JWT required) | ← | ← | ← |
| **Campaigns (`/api/campaigns`)** | Full CRUD + status + target accounts + archive | Denied (`403`) | Denied (`403`) | Full CRUD + status + target accounts + archive |
| **Analytics (`/api/analytics/dashboard`)** | Full org-wide KPIs & 6 charts | Sales & team-scoped KPIs/charts | Personal assigned KPIs/charts only | Marketing, company & campaign KPIs/charts only |
| **Tasks (`/api/tasks`)** | Full CRUD (all users) | CRUD for self & managed team | CRUD **only own tasks** (`assignedTo === user._id` or `createdBy === user._id`) | CRUD **only own tasks** (`assignedTo === user._id`) |
| **Notifications (`/api/notifications`)** | Own notifications (`recipientId === user._id`) | Own notifications | Own notifications | Own notifications |

**Sales Manager Team Resolution:** When a `Sales Manager` accesses team-scoped resources (`Leads`, `Tasks`), the service queries `User.find({ managerId: req.user._id, isActive: true })` to resolve managed `Sales Representative` IDs (plus unassigned leads where applicable for assignment workflows).

---

## 5. Standard Request & Response Envelopes

### 5.1 Success Response
```json
{
  "success": true,
  "message": "Optional human-readable confirmation",
  "data": {},
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 42,
      "totalPages": 3,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
}
```
- Single-resource endpoints omit `meta`.
- List endpoints always return an array in `data` (e.g., `data: []` when empty) and `meta.pagination`.

### 5.2 Standard Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error summary",
    "details": [
      { "field": "email", "message": "Must be a valid email address" }
    ]
  }
}
```
- `details` is included for field-level validation failures (`400` / `422`) and omitted otherwise.
- Stack traces, database URIs, secret names, and internal Mongoose internals are **never** returned in responses.

---

## 6. Pagination, Filtering, Sorting & Search

- **Pagination Query Params:**
  - `page`: positive integer, default `1`.
  - `limit`: integer `1–100`, default `20` (prevents unbounded result sets).
- **Sorting Query Params:**
  - `sortBy`: allowlisted field name per endpoint (invalid fields rejected with `400 VALIDATION_ERROR`).
  - `sortOrder`: `'asc' | 'desc'`, default `'desc'`.
- **Search (`search`):** Trimmed query string; escaped before regex matching or routed through MongoDB `$text` / case-insensitive indexed patterns to prevent ReDoS attacks.
- **Archival Default:** All list/get/search endpoints on soft-archivable collections (`companies`, `contacts`, `leads`, `campaigns`) filter `{ isArchived: false }` unless an `Admin` explicitly supplies `includeArchived=true` on supported list routes.

---

## 7. Validation, ObjectId & Error Status Codes

| HTTP Status | Error Code | When Used |
|---|---|---|
| `200 OK` | — | Successful `GET`, `PUT`, `PATCH`, `DELETE`, `login`, `logout`, or idempotent duplicate `POST /api/activities` |
| `201 Created` | — | New resource created (`register`, `POST` entities, new `Activity` recorded) |
| `400 Bad Request` | `VALIDATION_ERROR`, `INVALID_ID` | Joi schema failure, malformed JSON, invalid MongoDB `ObjectId` param (`mongoose.isValidObjectId`), or invalid sort/filter param |
| `401 Unauthorized` | `UNAUTHORIZED` | Missing, expired, malformed JWT, inactive user, or invalid login/current password |
| `403 Forbidden` | `FORBIDDEN` | Valid JWT, but role lacks permission or user does not own/manage the target record |
| `404 Not Found` | `NOT_FOUND` | Resource does not exist or is archived (when archived records are excluded) |
| `409 Conflict` | `CONFLICT`, `INVALID_STATE_TRANSITION` | Duplicate email (`users`/`contacts`), company already in campaign, double reversal, archiving contact with active leads, or disallowed status transition |
| `429 Too Many Requests` | `RATE_LIMIT_EXCEEDED` | Auth or public demo tracking rate threshold exceeded |
| `500 Internal Server Error` | `INTERNAL_ERROR` | Unexpected unhandled server/database failure (sanitized message only) |

---

## 8. Date/Time, Idempotency & Rate Limiting

- **Timestamps & Timezones:** All request/response timestamps use **ISO-8601 UTC** strings (`YYYY-MM-DDTHH:mm:ss.sssZ`). Aggregation endpoints (`Monthly lead generation`) accept an optional IANA `timezone` query param (default `'UTC'`) passed to MongoDB `$dateTrunc` / `$dateToString`.
- **Idempotency (`POST /api/activities`):** Clients provide a unique `eventId` (min 8 chars). MongoDB enforces uniqueness via `{ eventId: 1 }` (`unique: true`). Duplicate submissions catch `E11000` and return **`200 OK`** with `{ activity, duplicate: true, scoreUpdated: false }` so client retries are safe and never double-score.
- **Rate Limiting (`[RECOMMENDATION]`):**
  - `/api/auth/login` & `/api/auth/register`: e.g., 20 requests / 15 min per IP.
  - `/api/activities` (public tracking): e.g., 120 requests / min per IP to protect against demo-page loops or abuse.
