# MarketPulse — MongoDB Database Schema Design

> **Status:** The nine documented Mongoose models are implemented. `npm run db:init` additively creates collections and declared indexes; it never drops existing data or indexes.  
> **Primary Reference:** [`project.md`](../../project.md) (§4, §6.3, §14) and [`docs/decisions.md`](../decisions.md).  
> **Label Legend:** `[REQUIRED]` mandated by `project.md` (or explicit user instruction); `[AGREED]` approved by user; `[RECOMMENDATION]` proposed design choice; `[ASSUMPTION]` working assumption requiring product confirmation only if business semantics change; `[OPEN]` unresolved question.

---

## 1. Overview & Naming Conventions

- **Database Engine:** MongoDB Atlas (`[AGREED]`, `CD-03`) accessed via Mongoose ODM (`[REQUIRED]`).
- **Collection Scope:** Exactly the **nine documented collections** (`[REQUIRED]`, `project.md` §6.3). No extra collections are introduced.
- **Naming Conventions (`[RECOMMENDATION]`):**
  - MongoDB collection names are lowercase (`users`, `companies`, `contacts`, `leads`, `activities`, `campaigns`, `campaignaccounts`, `tasks`, `notifications`); Mongoose model names are singular `PascalCase` (`User`, `Company`, `Contact`, `Lead`, `Activity`, `Campaign`, `CampaignAccount`, `Task`, `Notification`).
  - Fields use `camelCase`. Foreign keys use `<entity>Id` or semantic `<role>` names (`companyId`, `assignedTo`, `createdBy`, `recipientId`) of BSON type `ObjectId`.
  - All nine collections enable Mongoose `timestamps: true` (`createdAt`, `updatedAt`).
  - **Reference vs. Embedding Rule:** Independently queried or unbounded child records (`Contacts`, `Leads`, `Activities`, `CampaignAccounts`, `Tasks`, `Notifications`) are stored in top-level collections via `ObjectId` references. Embedding is used only for small, bounded, strictly owned structures (`Lead.notes[]`, `Campaign.targetCompanySizes[]`, `Activity.metadata`).

---

## 2. Collection Specifications

### 2.1 `users` (Model: `User`)

**Purpose:** Stores MarketPulse user accounts, `bcrypt` password hashes, RBAC roles, Sales Manager team hierarchy, and account activation state.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `name` | `String` | Yes | — | `trim`, `minlength: 2`, `maxlength: 100` | — | — | `[ASSUMPTION]` Display name |
| `email` | `String` | Yes | — | `trim`, `lowercase`, valid email regex, unique | — | — | `[REQUIRED]` Login identifier |
| `passwordHash` | `String` | Yes | — | `select: false`; never returned in API responses | — | — | `[REQUIRED]` `bcrypt` hash only; never plaintext |
| `role` | `String` | Yes | `'Sales Representative'` | Must match one of 4 documented roles | `Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager` | — | `[REQUIRED]` Backend-enforced RBAC; public registration restricted to default role (`[ASSUMPTION]` `OQ-02`) |
| `managerId` | `ObjectId` | No | `null` | Valid `ObjectId`; service validates referenced user is `Sales Manager` (used for `Sales Representative`) | — | `User` | `[RECOMMENDATION]` Supports Sales Manager team visibility (`project.md` §4.3) |
| `createdBy` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `User` | `[RECOMMENDATION]` Records the Admin who provisioned an account; bootstrap Admin has no creator. |
| `isActive` | `Boolean` | Yes | `true` | Boolean | — | — | `[RECOMMENDATION]` Soft deactivation preserves `assignedTo`/`createdBy` history |
| `mustChangePassword` | `Boolean` | Yes | `false` | Boolean; set `true` for one-time Admin bootstrap until rotated via `/api/auth/change-password` | — | — | `[VERIFIED]` Enforces mandatory first-login password change |
| `lastLoginAt` | `Date` | No | `null` | Valid `Date` | — | — | `[RECOMMENDATION]` Audit timestamp |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Lifecycle & Business Rules:**
- `[REQUIRED]` Passwords are hashed with `bcrypt` before persistence and excluded from all API projections.
- Inactive users (`isActive: false`) are blocked from authenticating while preserving historical ownership references on `Companies`, `Leads`, `Tasks`, and `Campaigns`.

---

### 2.2 `companies` (Model: `Company`)

**Purpose:** Represents B2B prospect/customer accounts, firmographic attributes, Sales Rep assignment, CRM relationship status, archival state, and backend-computed buying intent score.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `name` | `String` | Yes | — | `trim`, `minlength: 2`, `maxlength: 150` | — | — | `[REQUIRED]` Company Name |
| `website` | `String` | No | `null` | `trim`, valid `http`/`https` URL when provided | — | — | `[REQUIRED]` Website |
| `industry` | `String` | Yes | — | `trim`, `minlength: 2`, `maxlength: 100` | — | — | `[REQUIRED]` Industry (filtering & targeting) |
| `location` | `String` | Yes | — | `trim`, `minlength: 2`, `maxlength: 120` | — | — | `[REQUIRED]` City or country |
| `employeeCount` | `Number` | No | `null` | Integer `>= 1` | — | — | `[REQUIRED]` Approximate employee count |
| `annualRevenue` | `Number` | No | `null` | Number `>= 0` | — | — | `[REQUIRED]` Estimated annual revenue; stored in base currency (`[ASSUMPTION]` USD, `OQ-09`) |
| `companySize` | `String` | Yes | — | Required enum | `Small`, `Medium`, `Large` | — | `[REQUIRED]` `project.md` §4.2 |
| `status` | `String` | Yes | `'Prospect'` | Business relationship status | `Prospect`, `Customer`, `Inactive` | — | `[REQUIRED]` `project.md` §4.2 |
| `intentScore` | `Number` | Yes | `0` | Number `0` to `100` (updated only by backend scoring service) | — | — | `[REQUIRED]` Materialized for indexed sorting/filtering |
| `intentLevel` | `String` | Yes | `'Low'` | Derived on backend (`0–39` `Low`, `40–69` `Medium`, `70–100` `High`) | `Low`, `Medium`, `High` | — | `[REQUIRED]` Explicit TASK 02 label decision |
| `lastActivityAt` | `Date` | No | `null` | Valid `Date` (updated from associated `Activity.occurredAt`) | — | — | `[RECOMMENDATION]` Supports recent engagement visibility |
| `assignedTo` | `ObjectId` | No | `null` | Valid `ObjectId` (`Sales Representative`) | — | `User` | `[RECOMMENDATION]` Supports Sales Rep "assigned companies" access (`project.md` §2.4) |
| `createdBy` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `User` | `[RECOMMENDATION]` Audit trail |
| `isArchived` | `Boolean` | Yes | `false` | Boolean | — | — | `[RECOMMENDATION]` Soft-deletion flag (distinct from `status`) |
| `archivedAt` | `Date` | No | `null` | Valid `Date` | — | — | `[RECOMMENDATION]` Timestamp when archived |
| `archivedBy` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `User` | `[RECOMMENDATION]` User who archived record |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[REQUIRED]` Record creation date (§4.2) |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Business Rules & Archival Semantics:**
- **`status` vs. `isArchived`:**
  - `status` (`Prospect`, `Customer`, `Inactive`) models the **business relationship** (e.g., an inactive customer account remains searchable in CRM and included in historical analytics).
  - `isArchived` (`true`/`false`) models **soft deletion**. Normal list, search, contact/lead creation, and campaign targeting queries filter `{ isArchived: false }` by default so deleted/erroneous records stay hidden without breaking historical `ObjectId` references in `Leads`, `Activities`, `CampaignAccounts`, and `Tasks`.
- **Score Breakdown Strategy:** `intentScore` and `intentLevel` are materialized on `Company` specifically so `GET /api/companies` can sort and filter by intent score via index. Detailed per-activity-type breakdown is computed dynamically via MongoDB `$group` aggregation on `activities` when viewing Company Details, avoiding redundant breakdown counters that could drift.

---

### 2.3 `contacts` (Model: `Contact`)

**Purpose:** Stores stakeholder contacts associated with a `Company` (multiple contacts per company).

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `companyId` | `ObjectId` | Yes | — | Valid `ObjectId` referencing non-archived `Company` | — | `Company` | `[REQUIRED]` Associated Company ID (§4.3) |
| `firstName` | `String` | Yes | — | `trim`, `minlength: 1`, `maxlength: 80` | — | — | `[REQUIRED]` First name |
| `lastName` | `String` | Yes | — | `trim`, `minlength: 1`, `maxlength: 80` | — | — | `[REQUIRED]` Last name |
| `email` | `String` | Yes | — | `trim`, `lowercase`, valid email regex | — | — | `[REQUIRED]` Unique per `companyId` (`{ companyId, email }`) |
| `phone` | `String` | No | `null` | `trim`, `maxlength: 30` | — | — | `[REQUIRED]` Phone |
| `designation` | `String` | No | `null` | `trim`, `maxlength: 120` | — | — | `[REQUIRED]` Designation / job title |
| `createdBy` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `User` | `[RECOMMENDATION]` Audit trail |
| `isArchived` | `Boolean` | Yes | `false` | Boolean | — | — | `[RECOMMENDATION]` Soft-deletion preserving linked `Leads` |
| `archivedAt` | `Date` | No | `null` | Valid `Date` | — | — | `[RECOMMENDATION]` |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[REQUIRED]` Creation timestamp (§4.3) |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Business Rules:**
- Multiple contacts can belong to one `Company`. Email uniqueness is scoped to `{ companyId, email }` so a person cannot be duplicated within the same account.

---

### 2.4 `leads` (Model: `Lead`)

**Purpose:** Tracks sales opportunities linked to a `Company` and `Contact`, pipeline stage progression, Sales Representative assignment, campaign attribution, notes, and conversion metrics.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `companyId` | `ObjectId` | Yes | — | Valid `ObjectId` | — | `Company` | `[REQUIRED]` Associated company |
| `contactId` | `ObjectId` | Yes | — | Valid `ObjectId`; service verifies `contact.companyId === lead.companyId` | — | `Contact` | `[REQUIRED]` Associated contact (§4.3) |
| `assignedTo` | `ObjectId` | No | `null` | Valid `ObjectId` (`Sales Representative`) | — | `User` | `[REQUIRED]` Assigned sales representative |
| `title` | `String` | No | `null` | `trim`, `maxlength: 150` | — | — | `[RECOMMENDATION]` Distinguishes multiple deals for the same company |
| `status` | `String` | Yes | `'New'` | Required enum | `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost` | — | `[REQUIRED]` Exact 7 documented stages (§4.3) |
| `estimatedValue` | `Number` | Yes | `0` | Number `>= 0` | — | — | `[ASSUMPTION]` Required for Analytics `Revenue Pipeline` (§4.7) |
| `source` | `String` | Yes | `'Manual'` | Lead origin classification | `Manual`, `Website Enquiry`, `Campaign`, `Referral` | — | `[RECOMMENDATION]` Supports enquiry & attribution clarity |
| `campaignId` | `ObjectId` | No | `null` | Valid `ObjectId` referencing `Campaign` | — | `Campaign` | `[RECOMMENDATION]` Single canonical source of truth for campaign enquiry & conversion attribution |
| `notes` | `Array<Object>` | No | `[]` | Subdocument array: `{ body: String (req, trim, max 1000), authorId: ObjectId (ref User, req), createdAt: Date (default now) }`; safety cap `100` entries | — | `User` (`authorId`) | `[RECOMMENDATION]` Embedded because `project.md` fixes 9 collections; 100-entry technical guard prevents 16 MB BSON growth |
| `convertedAt` | `Date` | No | `null` | Set by backend when `status` transitions to `'Converted'` (cleared if reverted) | — | — | `[RECOMMENDATION]` Supports conversion tracking |
| `lostReason` | `String` | No | `null` | `trim`, `maxlength: 300` | — | — | `[RECOMMENDATION]` Optional closure reason |
| `createdBy` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `User` | `[RECOMMENDATION]` Audit trail |
| `isArchived` | `Boolean` | Yes | `false` | Boolean | — | — | `[RECOMMENDATION]` Soft-deletion flag |
| `archivedAt` | `Date` | No | `null` | Valid `Date` | — | — | `[RECOMMENDATION]` |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Business Rules:**
- Follow-up scheduling is stored in `Tasks` (`Task.leadId` + `Task.dueDate`) rather than duplicating a `nextFollowUpAt` date field on `Lead`.
- Multiple leads per company/contact are permitted (e.g., separate product deals or distinct campaigns).
- `[ASSUMPTION]` (`OQ-04`) Reassignment of `assignedTo` is restricted to `Admin` and `Sales Manager`; converting a lead promotes `Company.status` from `'Prospect'` to `'Customer'` if not already `'Customer'`.

---

### 2.5 `activities` (Model: `Activity`)

**Purpose:** Append-only ledger of visitor interactions from the demonstration ERP website (plus compensating reversal entries) driving company timelines, idempotency, and backend buying intent scoring.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `eventId` | `String` | Yes | — | `trim`, `minlength: 8`, `maxlength: 128`, **globally unique** | — | — | `[REQUIRED]` Enforces database-level idempotency under concurrent submissions |
| `entryType` | `String` | Yes | `'Event'` | Distinguishes normal events from audit-safe reversals | `Event`, `Reversal` | — | `[RECOMMENDATION]` Supports append-only correction without deleting history |
| `reversesActivityId` | `ObjectId` | No | `null` | Required if `entryType === 'Reversal'`; must be `null` for `'Event'`; unique partial index prevents double reversal | — | `Activity` | `[RECOMMENDATION]` Links reversal entry to original `Activity` |
| `reversalReason` | `String` | No | `null` | `trim`, `maxlength: 300`; required when `entryType === 'Reversal'` | — | — | `[RECOMMENDATION]` Audit reason for correction |
| `companyId` | `ObjectId` | Conditional | `null` | Valid `ObjectId` or `null` (anonymous visitor). At least one of `companyId` or `visitorId` is required | — | `Company` | `[REQUIRED]` Anonymous events keep `companyId: null` |
| `visitorId` | `String` | Conditional | `null` | `trim`, `maxlength: 120`; required when `companyId` is `null` | — | — | `[REQUIRED]` Simulated visitor ID for anonymous tracking & later association |
| `eventType` | `String` | Yes | — | Required enum | `Homepage Visit`, `Product Page Visit`, `Pricing Page Visit`, `Brochure Download`, `Contact Form Submission`, `Repeated Website Visits` | — | `[REQUIRED]` Exact 6 documented activity types (§4.4) |
| `visitedPage` | `String` | Yes | — | `trim`, `maxlength: 300` | — | — | `[REQUIRED]` Visited page path/URL |
| `sessionId` | `String` | Yes | — | `trim`, `maxlength: 120` | — | — | `[REQUIRED]` Session identifier |
| `occurredAt` | `Date` | Yes | `now` | Valid `Date` | — | — | `[REQUIRED]` Event timestamp |
| `pointsAwarded` | `Number` | Yes | `0` | Integer `-30` to `+30` (set strictly on backend; `0` when `companyId === null` or suppressed; negative only on `'Reversal'`) | — | — | `[REQUIRED]` Preserves points per event for score breakdown & net recalculation |
| `metadata` | `Mixed` | No | `{}` | Bounded JSON object (`brochureName`, `formSummary`, `referrer`, etc.) | — | — | `[REQUIRED]` Additional event metadata (§4.4) |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Activity Integrity, Anonymous Isolation & Scoring Consistency:**
1. **Idempotency Under Concurrency:** `eventId` is required and backed by a **unique index (`{ eventId: 1 }`)**. Repeated or concurrent identical submissions fail on MongoDB's unique constraint (`E11000`), which the service catches and handles as an idempotent no-op—never awarding points twice.
2. **Documented Weights & Thresholds (`[REQUIRED]`):**
   - `Homepage Visit`: `+5`, `Product Page Visit`: `+10`, `Pricing Page Visit`: `+20`, `Brochure Download`: `+15`, `Contact Form Submission`: `+30`, `Repeated Website Visits`: `+10`.
   - Normalized score = `Math.min(Math.max(sum(pointsAwarded), 0), 100)`.
   - Classification (`intentLevel`): `0–39` → `'Low'`, `40–69` → `'Medium'`, `70–100` → `'High'`.
3. **Anonymous vs. Company-Associated Activities:**
   - When `companyId` is `null`, the activity is stored with `visitorId` and `pointsAwarded: 0`. Anonymous activities **never** alter any company's score.
   - If an anonymous `visitorId` is later identified (e.g., submits a Contact Form selecting/matching a company), the backend links unattributed records (`{ visitorId, companyId: null }`) to `companyId`, assigns their documented `pointsAwarded`, and recalculates the company score in a single transaction.
4. **Append-Only Ledger & Reversals:** Normal operations never `DELETE` or mutate historical `Activity` documents. To correct an invalid event, an authorized service appends a compensating `Activity` (`entryType: 'Reversal'`, `reversesActivityId: orig._id`, `pointsAwarded: -orig.pointsAwarded`, same `eventType`), protected against double-reversal by a partial unique index on `reversesActivityId`.
5. **Transactional Consistency:** On MongoDB Atlas (replica set), `Activity` insertion/reversal and `Company` score recalculation execute inside a **Mongoose multi-document ACID transaction** (`session.withTransaction`). Score calculation uses `$sum: '$pointsAwarded'` over all `activities` for `companyId` rather than incremental `$inc`, guaranteeing that retries or reversals never drift from the activity ledger.

---

### 2.6 `campaigns` (Model: `Campaign`)

**Purpose:** Defines marketing campaigns, audience targeting criteria, active date bounds, status, goal threshold, and creator.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `name` | `String` | Yes | — | `trim`, `minlength: 2`, `maxlength: 150` | — | — | `[REQUIRED]` Campaign Name (§4.6) |
| `description` | `String` | No | `null` | `trim`, `maxlength: 1000` | — | — | `[REQUIRED]` Campaign objective |
| `targetIndustry` | `String` | No | `null` | `trim`, `maxlength: 100` | — | — | `[REQUIRED]` Target Industry |
| `targetLocation` | `String` | No | `null` | `trim`, `maxlength: 120` | — | — | `[REQUIRED]` Target Location |
| `targetCompanySizes` | `Array<String>` | No | `[]` | Max 3 unique values; each in enum | `Small`, `Medium`, `Large` | — | `[RECOMMENDATION]` Supports documented example ("Medium or Large company size", §4.6) |
| `minimumIntentScore` | `Number` | Yes | `0` | Number `0` to `100` | — | — | `[REQUIRED]` Minimum Intent Score |
| `startDate` | `Date` | Yes | — | Valid `Date` | — | — | `[REQUIRED]` Start Date |
| `endDate` | `Date` | Yes | — | Valid `Date`; must satisfy `endDate >= startDate` | — | — | `[REQUIRED]` End Date |
| `status` | `String` | Yes | `'Draft'` | Required enum | `Draft`, `Active`, `Completed` | — | `[REQUIRED]` Exact 3 statuses (§4.6) |
| `targetLeadGoal` | `Number` | No | `null` | Integer `>= 1` when set | — | — | `[ASSUMPTION]` Converted lead target enabling `CAMPAIGN_TARGET_REACHED` trigger |
| `targetReachedNotifiedAt` | `Date` | No | `null` | Valid `Date` | — | — | `[RECOMMENDATION]` Prevents duplicate target-reached notifications |
| `createdBy` | `ObjectId` | Yes | — | Valid `ObjectId` (`Marketing Manager` or `Admin`) | — | `User` | `[REQUIRED]` Created By |
| `isArchived` | `Boolean` | Yes | `false` | Boolean | — | — | `[RECOMMENDATION]` Soft-deletion flag |
| `archivedAt` | `Date` | No | `null` | Valid `Date` | — | — | `[RECOMMENDATION]` |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

---

### 2.7 `campaignaccounts` (Model: `CampaignAccount`)

**Purpose:** Explicit junction collection representing targeted `Company` membership within a `Campaign`.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `campaignId` | `ObjectId` | Yes | — | Valid `ObjectId` | — | `Campaign` | `[REQUIRED]` Target campaign |
| `companyId` | `ObjectId` | Yes | — | Valid `ObjectId` | — | `Company` | `[REQUIRED]` Targeted company |
| `selectionType` | `String` | Yes | `'CriteriaMatch'` | Indicates how company entered campaign | `CriteriaMatch`, `ManualSelection` | — | `[RECOMMENDATION]` Supports both criteria auto-selection and manual selection |
| `intentScoreAtTargeting` | `Number` | No | `null` | Number `0` to `100` | — | — | `[RECOMMENDATION]` Historical snapshot at targeting time |
| `addedBy` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `User` | `[RECOMMENDATION]` Audit reference |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Campaign Targeting & Attribution Architecture (Single Source of Truth):**
- **Membership Model (`[ASSUMPTION]` `OQ-05`):** `CampaignAccounts` stores an explicit **snapshot** of targeted companies generated from `Campaign` criteria at creation/launch, plus manual additions/removals while the campaign is `Draft` or `Active`. A unique compound index `{ campaignId: 1, companyId: 1 }` prevents duplicate memberships.
- **No Duplicate Performance Counters:** `CampaignAccount` intentionally **omits** cached `enquiryCount` or `convertedLeadId` fields to eliminate duplicate sources of truth that drift from `Leads`.
- **Canonical Attribution Rule (`Lead.campaignId`):**
  - When a `Lead` is created from a Demo ERP Contact Form Submission (or manually in the app) for a `companyId` that is targeted in an `Active` campaign (`status: 'Active'`, `startDate <= now <= endDate`) via `CampaignAccounts`, the backend sets `Lead.campaignId` (if multiple active campaigns target the company, attribute to the most recently started active campaign).
  - All five required campaign metrics compute directly from canonical collections without duplication:
    1. **Total targeted companies:** `COUNT(CampaignAccount where campaignId = X)`
    2. **Total contacts targeted:** `COUNT(Contact where companyId IN targetedCompanies AND isArchived = false)`
    3. **Number of enquiries:** `COUNT(Lead where campaignId = X AND isArchived = false)`
    4. **Number of converted leads:** `COUNT(Lead where campaignId = X AND status = 'Converted' AND isArchived = false)`
    5. **Campaign conversion rate:** `enquiries > 0 ? (convertedLeads / enquiries) * 100 : 0` (`[ASSUMPTION]` `OQ-05`)

---

### 2.8 `tasks` (Model: `Task`)

**Purpose:** Tracks follow-up tasks assigned to users and optionally associated with a `Company` and/or `Lead`.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `title` | `String` | Yes | — | `trim`, `minlength: 2`, `maxlength: 150` | — | — | `[REQUIRED]` Task title |
| `description` | `String` | No | `null` | `trim`, `maxlength: 1000` | — | — | `[RECOMMENDATION]` Task notes/instructions |
| `assignedTo` | `ObjectId` | Yes | — | Valid `ObjectId` | — | `User` | `[REQUIRED]` Assigned user (§4.8) |
| `createdBy` | `ObjectId` | Yes | — | Valid `ObjectId` | — | `User` | `[RECOMMENDATION]` Task creator |
| `companyId` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `Company` | `[REQUIRED]` Optional company association |
| `leadId` | `ObjectId` | No | `null` | Valid `ObjectId` | — | `Lead` | `[REQUIRED]` Optional lead association |
| `dueDate` | `Date` | Yes | — | Valid `Date` | — | — | `[REQUIRED]` Due date (§4.8) |
| `status` | `String` | Yes | `'Pending'` | Persisted workflow status | `Pending`, `In Progress`, `Completed` | — | `[REQUIRED]` Overdue is time-derived (see below) |
| `priority` | `String` | Yes | `'Medium'` | Task priority | `Low`, `Medium`, `High` | — | `[RECOMMENDATION]` |
| `completedAt` | `Date` | No | `null` | Set when `status === 'Completed'` (cleared if reopened) | — | — | `[RECOMMENDATION]` |
| `dueSoonNotifiedAt` | `Date` | No | `null` | Valid `Date` | — | — | `[RECOMMENDATION]` Prevents duplicate `TASK_DUE_SOON` alerts |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Time-Derived Overdue & Reminder Strategy:**
- **Overdue as a Time-Derived Condition:** `Overdue` is **not** persisted via mutation jobs that drift if a server restarts. Persisted `Task.status` holds `'Pending'`, `'In Progress'`, or `'Completed'`. In MongoDB queries/aggregations and API responses, any task with `status !== 'Completed' && dueDate < now` evaluates to `effectiveStatus: 'Overdue'` (exposed as `'Overdue'` in UI/API filters so all four documented statuses—`Pending`, `In Progress`, `Completed`, `Overdue`—work accurately at all times).
- **Approaching Due Date Trigger:** A lightweight in-process periodic sweep (using Node's native `setInterval` in the backend server—no Redis/queue infrastructure required) finds tasks where `status !== 'Completed'`, `dueSoonNotifiedAt: null`, and `now <= dueDate <= now + 24h`, persists a `TASK_DUE_SOON` notification, emits over Socket.IO, and stamps `dueSoonNotifiedAt: now`.

---

### 2.9 `notifications` (Model: `Notification`)

**Purpose:** Persists alerts in MongoDB for the five documented triggers and tracks read state for Socket.IO + notification center views.

| Field | BSON Type | Required | Default | Validation / Constraints | Enum Values | Reference | Notes & Status |
|---|---|---|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Generated | Primary key | — | — | `[REQUIRED]` |
| `recipientId` | `ObjectId` | Yes | — | Valid `ObjectId` | — | `User` | `[REQUIRED]` Recipient user |
| `type` | `String` | Yes | — | Maps 1:1 to the 5 documented triggers | `HIGH_INTENT_COMPANY`, `LEAD_ASSIGNED`, `TASK_DUE_SOON`, `LEAD_STATUS_CHANGED`, `CAMPAIGN_TARGET_REACHED` | — | `[REQUIRED]` `project.md` §4.8 |
| `title` | `String` | Yes | — | `trim`, `maxlength: 150` | — | — | `[RECOMMENDATION]` Short heading |
| `message` | `String` | Yes | — | `trim`, `maxlength: 500` | — | — | `[REQUIRED]` Alert message |
| `relatedEntityType` | `String` | No | `null` | Entity type for deep-linking | `Company`, `Lead`, `Task`, `Campaign` | — | `[RECOMMENDATION]` Polymorphic entity discriminator |
| `relatedEntityId` | `ObjectId` | No | `null` | Valid `ObjectId` | — | Polymorphic (`Company`, `Lead`, `Task`, `Campaign`) | `[RECOMMENDATION]` Source entity link |
| `isRead` | `Boolean` | Yes | `false` | Boolean | — | — | `[RECOMMENDATION]` Read/unread flag |
| `readAt` | `Date` | No | `null` | Valid `Date`, set when `isRead` becomes `true` | — | — | `[RECOMMENDATION]` |
| `createdAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[REQUIRED]` Persistent history ordering |
| `updatedAt` | `Date` | Auto | `now` | Managed by `timestamps: true` | — | — | `[RECOMMENDATION]` |

**Trigger Delivery Strategy (No Extra Infrastructure):**
- Event-driven triggers (`HIGH_INTENT_COMPANY` on crossing >= 70, `LEAD_ASSIGNED`, `LEAD_STATUS_CHANGED`, `CAMPAIGN_TARGET_REACHED`) execute inside the backend service method that mutates the domain record: persist `Notification` to MongoDB first, then emit to `io.to('user:' + recipientId)`.
- Offline users automatically retrieve persisted unread/historical alerts via `GET /api/notifications` upon reconnect.

---

## 3. Final Index Inventory (32 Application Indexes)

Every index below corresponds directly to an application query, sort order, aggregation, uniqueness rule, or idempotency constraint (excluding MongoDB's automatic `_id` index on each collection):

| # | Collection | Indexed Fields | Options / Type | Purpose & Supported Query Pattern |
|---|---|---|---|---|
| 1 | `users` | `{ email: 1 }` | `unique: true` | Login email lookup & duplicate user prevention. |
| 2 | `users` | `{ role: 1, isActive: 1 }` | Compound | Admin user filtering & active role lookups (e.g., Sales Managers for alerts). |
| 3 | `users` | `{ managerId: 1, isActive: 1 }` | Compound | Sales Manager team roster resolution (`Sales Representative` scope). |
| 4 | `companies` | `{ name: "text", industry: "text", location: "text" }` | Text | Search companies by name/industry/location (§4.2). |
| 5 | `companies` | `{ isArchived: 1, status: 1, industry: 1, companySize: 1 }` | Compound | Non-archived company filtering & campaign criteria matching. |
| 6 | `companies` | `{ isArchived: 1, intentScore: -1 }` | Compound | Sorting by `intentScore`, High-Intent Accounts KPI (`>= 70`), and Dashboard chart. |
| 7 | `companies` | `{ isArchived: 1, annualRevenue: -1 }` | Compound | Sorting companies by `annualRevenue` (§4.2). |
| 8 | `companies` | `{ isArchived: 1, assignedTo: 1, intentScore: -1 }` | Compound | Sales Rep assigned-companies listing sorted by intent score. |
| 9 | `contacts` | `{ companyId: 1, isArchived: 1 }` | Compound | Company contact list & targeted contacts count for campaigns. |
| 10 | `contacts` | `{ companyId: 1, email: 1 }` | `unique: true` | Prevents duplicate contact emails within the same company. |
| 11 | `contacts` | `{ firstName: "text", lastName: "text", email: "text", designation: "text" }` | Text | Contact search (§4.3). |
| 12 | `leads` | `{ isArchived: 1, assignedTo: 1, status: 1, createdAt: -1 }` | Compound | Sales Rep assigned leads, Sales Manager team view, and Sales Rep performance aggregation. |
| 13 | `leads` | `{ isArchived: 1, status: 1, createdAt: -1 }` | Compound | Leads listing by status, Leads-by-status chart, and Monthly lead generation aggregation. |
| 14 | `leads` | `{ isArchived: 1, companyId: 1, status: 1 }` | Compound | Leads tab in Company Details. |
| 15 | `leads` | `{ isArchived: 1, campaignId: 1, status: 1 }` | Partial (`campaignId` is ObjectId) | Campaign enquiries & converted-lead aggregation (`Campaign` metrics). |
| 16 | `leads` | `{ contactId: 1 }` | Single | Checking linked leads before archiving a contact. |
| 17 | `activities` | `{ eventId: 1 }` | `unique: true` | **Database-level idempotency** preventing duplicate scoring under concurrent requests. |
| 18 | `activities` | `{ reversesActivityId: 1 }` | `unique: true`, Partial (`reversesActivityId` is ObjectId) | Prevents reversing the same activity more than once. |
| 19 | `activities` | `{ companyId: 1, occurredAt: -1 }` | Partial (`companyId` is ObjectId) | Company activity timeline (newest first) & score breakdown aggregation. |
| 20 | `activities` | `{ companyId: 1, sessionId: 1, eventType: 1, occurredAt: -1 }` | Partial (`companyId` is ObjectId) | Session-level repeated-visit detection & event deduplication checks. |
| 21 | `activities` | `{ visitorId: 1, companyId: 1, occurredAt: -1 }` | Compound | Locating unattributed anonymous activities (`companyId: null`) for later company association. |
| 22 | `campaigns` | `{ isArchived: 1, status: 1, startDate: 1, endDate: 1 }` | Compound | Active campaigns KPI, status filtering, and active campaign window attribution. |
| 23 | `campaigns` | `{ isArchived: 1, createdBy: 1, status: 1 }` | Compound | Marketing Manager's campaign list. |
| 24 | `campaigns` | `{ isArchived: 1, targetIndustry: 1, targetLocation: 1 }` | Compound | Campaign listing filtered by target industry and location. |
| 25 | `campaignaccounts` | `{ campaignId: 1, companyId: 1 }` | `unique: true` | Enforces 1 membership per `(campaign, company)` & lists targeted companies. |
| 26 | `campaignaccounts` | `{ companyId: 1, campaignId: 1 }` | Compound | Reverse lookup of active campaigns targeting a company during enquiry attribution. |
| 27 | `tasks` | `{ assignedTo: 1, status: 1, dueDate: 1 }` | Compound | User's task list sorted by due date. |
| 28 | `tasks` | `{ status: 1, dueDate: 1, dueSoonNotifiedAt: 1 }` | Compound | Due-approaching sweep (`status != Completed`) and global overdue queries (`dueDate < now`). |
| 29 | `tasks` | `{ companyId: 1, dueDate: 1 }` | Partial (`companyId` is ObjectId) | Company Details task list. |
| 30 | `tasks` | `{ leadId: 1, dueDate: 1 }` | Partial (`leadId` is ObjectId) | Lead detail task list. |
| 31 | `notifications` | `{ recipientId: 1, isRead: 1, createdAt: -1 }` | Compound | Unread count & unread-only notification filtering. |
| 32 | `notifications` | `{ recipientId: 1, createdAt: -1 }` | Compound | Full notification feed sorted newest-first without in-memory sort. |

---

## 4. Role-Based Access & Analytics Readiness

### 4.1 Four-Role Query Scoping (`[REQUIRED]`)
- **Admin:** Unrestricted access across all 9 collections (plus optional `includeArchived=true` views).
- **Sales Manager:** Resolves managed team IDs (`User.find({ managerId: currentUser._id })`); views/assigns `Companies` and `Leads` across managed reps and sees sales team analytics.
- **Sales Representative:** Filtered to `assignedTo: currentUser._id` on `Companies`, `Leads`, and `Tasks`; views `Contacts` and `Activities` for assigned companies.
- **Marketing Manager:** Full access to `Campaigns` and `CampaignAccounts`, read access to targetable `Companies` (plus intent/industry/location attributes) and marketing analytics.

### 4.2 MongoDB Aggregation Pipelines for Dashboard (`project.md` §4.7)
All six required charts and eight KPIs map directly to indexed collections without hardcoded values:
- **KPIs:** `companies` (`isArchived: false`, `intentScore >= 70` for High Intent Accounts), `contacts` (`isArchived: false`), `leads` (`isArchived: false`, `status: 'Converted'`, `$sum: '$estimatedValue'` for open stages `New`–`Negotiation`), `campaigns` (`isArchived: false`, `status: 'Active'`).
- **Charts:**
  1. *Leads by status:* `$match` (`isArchived: false` + role scope) → `$group` by `$status`.
  2. *Companies by industry:* `$match` (`isArchived: false`) → `$group` by `$industry`.
  3. *Monthly lead generation:* `$match` (`isArchived: false`) → `$group` by `$dateTrunc` (`month`) on `createdAt`.
  4. *Campaign performance:* `campaigns` → `$lookup` `campaignaccounts` (targeted count) + `$lookup` `leads` on `campaignId` (enquiries & `Converted` count).
  5. *High-intent companies:* `companies` (`isArchived: false`, `intentScore >= 70`) sorted `{ intentScore: -1 }` with `$limit`.
  6. *Sales representative performance:* `leads` (`isArchived: false`, `assignedTo != null`) → `$group` by `$assignedTo` + `$lookup` `users` (`name`).

---

## 5. Made Design Decisions & Remaining Product Assumptions

### Database initialization and integration verification

- `npm run db:init` runs the additive index initializer against the configured database. It uses all nine registered Mongoose models, verifies every declared index, and never drops data or indexes.
- `npm run test:db:integration` runs against an ephemeral single-node MongoDB replica set. It verifies repeat initialization, record preservation, unique constraints, API authorization, company/contact/lead relationships, campaign membership and attribution, metrics, activity idempotency, and task/notification references.
- `npm run test:db:atlas` runs the additional persistence check against a uniquely generated `marketpulse_it_*` Atlas database and drops only that generated database when complete.
- Latest verified results: isolated replica set **55 assertions passed**; isolated Atlas database **22 assertions passed**. The regular backend Jest suite separately covers unit and mocked-service cases.

To make the schema implementation-ready, practical technical defaults were chosen for previously open items while preserving all `[REQUIRED]` rules in `project.md`:

| Area | Decision Made | Status | Notes |
|---|---|---|---|
| **Intent Labels** | Use `'Low'`, `'Medium'`, `'High'` on `Company.intentLevel` (`0–39`, `40–69`, `70–100`) | `[AGREED]` (User TASK 02 instruction) | Supersedes `Low Intent` / `Medium Intent` / `High Intent` phrasing from `project.md` §4.5 for stored enum values. |
| **Event Idempotency & Ledger** | Required unique `Activity.eventId`, `entryType` (`Event`/`Reversal`), `reversesActivityId`, MongoDB transaction on score update | `[RECOMMENDATION]` | Prevents concurrent double-scoring and silent audit deletion. |
| **Anonymous Activity Isolation** | `companyId: null` + `visitorId` allowed; anonymous events carry `pointsAwarded: 0` until associated | `[RECOMMENDATION]` | Guarantees unassociated traffic never inflates any company's score. |
| **Campaign Attribution** | `CampaignAccounts` = membership snapshot only; `Lead.campaignId` = single source of truth for enquiries/conversions | `[RECOMMENDATION]` | Eliminates duplicate counters on `CampaignAccount`. |
| **Overdue Tasks** | Time-derived `effectiveStatus = 'Overdue'` when `status !== 'Completed' && dueDate < now` | `[RECOMMENDATION]` | Avoids brittle status-mutation cron jobs while supporting all 4 UI/API statuses. |
| **Revenue Currency & Archival** | `annualRevenue` stored as numeric USD (`[ASSUMPTION]`); `isArchived: true` soft-delete default | `[ASSUMPTION]` (`OQ-09`) | Protects historical analytics; display currency easily adjusted if INR/multi-currency is preferred. |
| **Auth & Lead/Scoring Rules** | Public register defaults to `Sales Representative` (`OQ-02`); repeated visit = 2nd+ `sessionId` (`OQ-03`); lead conversion promotes `Prospect`→`Customer` (`OQ-04`); `24h` task due reminder (`OQ-07`); targeted recipients per trigger (`OQ-08`) | `[ASSUMPTION]` | Standard CRM defaults enabling implementation; confirm only if different product behavior is desired. |
