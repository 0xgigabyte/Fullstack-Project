# MarketPulse — System Architecture

> **Reference:** This document describes the agreed high-level architecture and module boundaries derived from [`project.md`](../project.md) and [`docs/decisions.md`](./decisions.md). Unapproved stack choices and unresolved business rules remain explicitly marked as `[RECOMMENDATION]` or `[OPEN]` until decided.

---

## 1. High-Level System Architecture

MarketPulse follows a **MERN (MongoDB, Express.js, React.js, Node.js)** architecture composed of three distinct runtime surfaces backed by **MongoDB Atlas**:

```text
+-----------------------------------+       REST API (JSON + JWT)       +----------------------------------------+
|  MarketPulse Management Frontend  | <-------------------------------> |  MarketPulse Backend API & Real-Time   |
|  (React.js SPA)                   | <===== Socket.IO (JWT Auth) ====> |  (Node.js + Express.js + Socket.IO)    |
+-----------------------------------+                                   |  - Auth & RBAC Middleware              |
                                                                        |  - Validation & Error Handling         |
+-----------------------------------+     Public Activity Tracking      |  - Controllers & Business Services     |
|  Demonstration ERP Website        | --------------------------------> |  - Mongoose ODM                        |
|  (Separate Web Application)       |     (Events + Company/Visitor ID) +----------------------------------------+
+-----------------------------------+                                                       |
                                                                                            v
                                                                        +----------------------------------------+
                                                                        |  MongoDB Atlas                         |
                                                                        |  (9 Documented Collections)            |
                                                                        +----------------------------------------+
```

---

## 2. Component Responsibilities

### 2.1 MarketPulse Backend (`backend/` — Active, Modules 1–6 + Role Dashboard Analytics)
Acts as the single source of truth and enforcement layer for the platform:
- **Configuration (`config/`):** Database connection to MongoDB Atlas, environment validation, and Socket.IO setup.
- **Models (`models/`):** Mongoose schemas, validation constraints, timestamps, and indexes for the 9 documented collections (`Users`, `Companies`, `Contacts`, `Leads`, `Activities`, `Campaigns`, `CampaignAccounts`, `Tasks`, `Notifications`).
- **Routes (`routes/`):** REST endpoint definitions mapped to middleware and controllers; contains no business logic.
- **Middleware (`middleware/`):** JWT authentication, role-based authorization (RBAC), request payload/query validation, MongoDB `ObjectId` validation, and centralized error handling.
- **Controllers (`controllers/`):** Parse HTTP input, invoke service methods, and return standardized JSON responses with appropriate HTTP status codes.
- **Services (`services/`):** Encapsulate core domain logic—including **buying intent score calculation**, **duplicate activity prevention**, campaign targeting/metrics, task/notification triggers, and MongoDB aggregation pipelines for analytics.

### 2.2 MarketPulse Management Frontend (`frontend/` — Active, Modules 1–6 + Role Dashboards)
A role-aware React.js single-page application for internal business users (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`):
- **Pages & Layouts (`pages/`, `layouts/`):** Implements the documented screens (Login, Register, Dashboard, Companies, Company Details with activity timeline, Contacts, Leads, Campaigns, Campaign Details, Tasks, Notifications, User Management, Profile).
- **Routing (`routes/`):** Client-side route protection and role-gated navigation (for UX only; never treated as security enforcement).
- **API & Real-Time Services (`services/`, `context/`, `hooks/`):** Communicates with backend REST APIs, handles loading/error/validation states, and subscribes to Socket.IO notifications.

### 2.3 Demonstration ERP Website (`demo-erp-site/` — Pending)
A **separate user-facing web application** representing a fictional ERP software vendor:
- Provides Homepage, Product, Pricing, About, Contact, and Brochure Download pages.
- Simulates visitor/company association (via simulated identities or a demonstration form—commercial IP enrichment is not required).
- Emits visitor interaction events (`Homepage Visit`, `Product Page Visit`, `Pricing Page Visit`, `Brochure Download`, `Contact Form Submission`, `Repeated Website Visits`) to the MarketPulse backend.

### 2.4 MongoDB Atlas (Configured)
Cloud-hosted MongoDB persistence layer storing all 9 collections with normalized `ObjectId` references, schema constraints, and query/aggregation indexes.

---

## 3. Inter-Application Communication

1. **Frontend ↔ Backend (REST over HTTP/HTTPS):**
   - JSON request/response payloads over `/api/*` endpoints.
   - Protected routes carry a JWT Bearer token in the `Authorization` header.
   - Backend enforces strict CORS rules permitting only configured origins (the Management Frontend and Demonstration ERP Website).
2. **Frontend ↔ Backend (Socket.IO):**
   - Persistent bidirectional channel attached to the backend Node HTTP server.
   - Client authenticates during the Socket.IO handshake using its JWT and joins user-scoped rooms (e.g., `user:<userId>`) so real-time notifications are delivered only to authorized recipients after MongoDB persistence.
3. **Demo ERP Website → Backend (REST Event Ingestion):**
   - Public-facing pages send structured activity events (company/visitor ID, event type, visited page, timestamp, session identifier, metadata) to the backend tracking endpoint.
   - Backend validates payloads, deduplicates events, runs the intent scoring service, updates the company's score, and triggers notifications if a high-intent threshold is crossed.
   - `[OPEN]` Exact anti-abuse/authentication mechanism for the public demo tracking endpoint (e.g., scoped tracking endpoint + CORS + demo key) is tracked in [`docs/decisions.md`](./decisions.md).

---

## 4. Authentication & Authorization Boundaries

- **Authentication (`[REQUIRED]`):** Passwords are hashed using `bcrypt` and never stored or returned in plaintext. Login issues a signed JWT verified on every protected backend request.
- **Authorization (`[REQUIRED]`):** Role-based access control across `Admin`, `Sales Manager`, `Sales Representative`, and `Marketing Manager` is **enforced strictly on the backend**:
  - Route-level middleware verifies valid JWT and allowed roles.
  - Service/controller-level checks enforce record-level ownership or scope where applicable (e.g., Sales Representatives accessing assigned companies/leads).
  - Frontend route guards hide unauthorized navigation items and redirect unauthenticated users, but never serve as a security boundary.
- **Public vs. Private Surface Boundary:**
  - Auth endpoints (`/api/auth/login`, `/api/auth/register` per pending policy) and the demo ERP activity ingestion endpoint are separated from authenticated internal management APIs.

---

## 5. Module-by-Module Full-Stack Development Approach

Per confirmed project workflow (`[AGREED]`):
1. **Design First:** Finalize open architectural/business decisions and complete the database schema + ER diagram (`docs/database/`) before full backend implementation.
2. **Vertical Module Delivery:** Each mandatory module is built across **backend + frontend**, integrated end to end, verified through automated/manual tests, and reviewed before starting the next module:
   - Module 1: Authentication & User Management (RBAC foundation) — **Implemented**
   - Module 2: Company & Account Management — **Implemented**
   - Module 3: Contact & Lead Management — **Implemented**
   - Modules 4 & 5: Activity Tracking (`POST /api/activities` with `eventId` idempotency) and Deterministic Buying Intent Scoring Engine — **Implemented** (separate `demo-erp-site/` pending)
   - Module 7 (Core): Role-Specific Dashboards (`GET /api/analytics/dashboard` via MongoDB aggregations) — **Implemented** (Campaigns & Tasks sections report pending until Modules 6 and 8)
   - Module 6: Marketing Campaign Management — **Implemented** (campaign records, snapshot audiences, lead attribution, and computed campaign metrics)
   - Module 8: Task Management & Real-Time Notifications (Socket.IO) — **Pending**
3. **Quality Gate:** No module is considered complete until API contracts, backend authorization, UI states (loading/errors/validation), and verification evidence are reviewed.
