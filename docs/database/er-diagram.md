# MarketPulse — Entity-Relationship Diagram & Relationship Guide

> **Status:** Implementation-ready design specification (no Mongoose models or database changes implemented).  
> **Companion Document:** [`docs/database/schema-design.md`](./schema-design.md)

---

## 1. Mermaid ER Diagram (All 9 Collections)

```mermaid
erDiagram
    USERS {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role
        ObjectId managerId FK
        boolean isActive
        boolean mustChangePassword
        date lastLoginAt
        date createdAt
        date updatedAt
    }

    COMPANIES {
        ObjectId _id PK
        string name
        string website
        string industry
        string location
        number employeeCount
        number annualRevenue
        string companySize
        string status
        number intentScore
        string intentLevel
        date lastActivityAt
        ObjectId assignedTo FK
        ObjectId createdBy FK
        boolean isArchived
        date archivedAt
        ObjectId archivedBy FK
        date createdAt
        date updatedAt
    }

    CONTACTS {
        ObjectId _id PK
        ObjectId companyId FK
        string firstName
        string lastName
        string email
        string phone
        string designation
        ObjectId createdBy FK
        boolean isArchived
        date archivedAt
        date createdAt
        date updatedAt
    }

    LEADS {
        ObjectId _id PK
        ObjectId companyId FK
        ObjectId contactId FK
        ObjectId assignedTo FK
        string title
        string status
        number estimatedValue
        string source
        ObjectId campaignId FK
        array notes
        date convertedAt
        string lostReason
        ObjectId createdBy FK
        boolean isArchived
        date archivedAt
        date createdAt
        date updatedAt
    }

    ACTIVITIES {
        ObjectId _id PK
        string eventId UK
        string entryType
        ObjectId reversesActivityId FK
        string reversalReason
        ObjectId companyId FK
        string visitorId
        string eventType
        string visitedPage
        string sessionId
        date occurredAt
        number pointsAwarded
        object metadata
        date createdAt
        date updatedAt
    }

    CAMPAIGNS {
        ObjectId _id PK
        string name
        string description
        string targetIndustry
        string targetLocation
        array targetCompanySizes
        number minimumIntentScore
        date startDate
        date endDate
        string status
        number targetLeadGoal
        date targetReachedNotifiedAt
        ObjectId createdBy FK
        boolean isArchived
        date archivedAt
        date createdAt
        date updatedAt
    }

    CAMPAIGN_ACCOUNTS {
        ObjectId _id PK
        ObjectId campaignId FK
        ObjectId companyId FK
        string selectionType
        number intentScoreAtTargeting
        ObjectId addedBy FK
        date createdAt
        date updatedAt
    }

    TASKS {
        ObjectId _id PK
        string title
        string description
        ObjectId assignedTo FK
        ObjectId createdBy FK
        ObjectId companyId FK
        ObjectId leadId FK
        date dueDate
        string status
        string priority
        date completedAt
        date dueSoonNotifiedAt
        date createdAt
        date updatedAt
    }

    NOTIFICATIONS {
        ObjectId _id PK
        ObjectId recipientId FK
        string type
        string title
        string message
        string relatedEntityType
        ObjectId relatedEntityId FK
        boolean isRead
        date readAt
        date createdAt
        date updatedAt
    }

    USERS |o--o{ USERS : "manages (managerId)"
    USERS |o--o{ COMPANIES : "owns (assignedTo)"
    USERS |o--o{ COMPANIES : "creates (createdBy)"
    USERS |o--o{ COMPANIES : "archives (archivedBy)"
    USERS |o--o{ CONTACTS : "creates (createdBy)"
    COMPANIES ||--o{ CONTACTS : "employs (companyId)"
    COMPANIES ||--o{ LEADS : "has (companyId)"
    CONTACTS ||--o{ LEADS : "primary contact (contactId)"
    USERS |o--o{ LEADS : "assignedTo"
    USERS |o--o{ LEADS : "creates (createdBy)"
    CAMPAIGNS |o--o{ LEADS : "attributes (campaignId)"
    COMPANIES |o--o{ ACTIVITIES : "tracks (companyId)"
    ACTIVITIES |o--o| ACTIVITIES : "reverses (reversesActivityId)"
    USERS ||--o{ CAMPAIGNS : "creates (createdBy)"
    CAMPAIGNS ||--o{ CAMPAIGN_ACCOUNTS : "targets (campaignId)"
    COMPANIES ||--o{ CAMPAIGN_ACCOUNTS : "targeted in (companyId)"
    USERS |o--o{ CAMPAIGN_ACCOUNTS : "adds (addedBy)"
    USERS ||--o{ TASKS : "assignedTo"
    USERS ||--o{ TASKS : "creates (createdBy)"
    COMPANIES |o--o{ TASKS : "relates to (companyId)"
    LEADS |o--o{ TASKS : "relates to (leadId)"
    USERS ||--o{ NOTIFICATIONS : "receives (recipientId)"
```

> **Polymorphic & Subdocument References:**
> - `NOTIFICATIONS.relatedEntityId` (`ObjectId`, optional) references `COMPANIES`, `LEADS`, `TASKS`, or `CAMPAIGNS` based on `NOTIFICATIONS.relatedEntityType`.
> - `LEADS.notes[].authorId` (`ObjectId`, required per note) references `USERS._id`.

---

## 2. Relationship Classification

### 2.1 One-to-One (`0..1:0..1`) Relationships
- **No mandatory hard `1:1` collection split** is needed across the nine collections.
- **Self-Referencing `0..1:0..1` Reversal Link:** `Activities.reversesActivityId → Activities._id` (`[RECOMMENDATION]`), enforced by a partial unique index so an activity event can have at most one compensating reversal entry.

### 2.2 One-to-Many (`1:N`) Relationships
| Parent | Child | Foreign Key Field | Optional? | Purpose |
|---|---|---|---|---|
| `Users` (Manager) | `Users` (Sales Rep) | `Users.managerId` | Yes | Links Sales Representatives to their Sales Manager (`project.md` §4.3). |
| `Users` | `Companies` | `Companies.assignedTo`, `createdBy`, `archivedBy` | Yes | Sales Rep ownership & archival/creation audit trail. |
| `Users` | `Contacts` | `Contacts.createdBy` | Yes | Contact creation audit trail. |
| `Companies` | `Contacts` | `Contacts.companyId` | No | Multiple contacts per company (`project.md` §4.3). |
| `Companies` | `Leads` | `Leads.companyId` | No | Links sales opportunities to a company account. |
| `Contacts` | `Leads` | `Leads.contactId` | No | Links a lead to its associated company contact. |
| `Users` | `Leads` | `Leads.assignedTo`, `createdBy` | Yes | Sales Representative assignment & audit trail. |
| `Campaigns` | `Leads` | `Leads.campaignId` | Yes | Canonical single-source attribution of enquiries and conversions to a campaign. |
| `Companies` | `Activities` | `Activities.companyId` | Conditional | Links tracked website events to a company (`null` when anonymous `visitorId` only). |
| `Users` | `Campaigns` | `Campaigns.createdBy` | No | Identifies the Marketing Manager/Admin creator. |
| `Users` | `Tasks` | `Tasks.assignedTo`, `createdBy` | No | Task ownership and creator attribution. |
| `Companies` | `Tasks` | `Tasks.companyId` | Yes | Links a follow-up task to a company account. |
| `Leads` | `Tasks` | `Tasks.leadId` | Yes | Links a follow-up task to a lead opportunity. |
| `Users` | `Notifications` | `Notifications.recipientId` | No | Persists notifications per recipient user. |

### 2.3 Many-to-Many (`M:N`) Relationships
- **`Campaigns ↔ Companies` via `CampaignAccounts` (`[REQUIRED]`):**
  - Modeled as two `1:N` links (`Campaigns 1:N CampaignAccounts` via `campaignId`, `Companies 1:N CampaignAccounts` via `companyId`) with a unique compound index `{ campaignId: 1, companyId: 1 }`.
  - Represents targeted company membership and selection metadata cleanly without duplicating `Leads` conversion counters.

---

## 3. Reference vs. Embedding Rationale

| Relationship / Data | Choice | Rationale |
|---|---|---|
| `Company → Contacts` | **Referenced** (`Contacts.companyId`) | Contacts require independent search (`GET /api/contacts`), pagination, and direct `Lead.contactId` references. |
| `Company / Contact → Leads` | **Referenced** (`Leads.companyId`, `Leads.contactId`) | Leads are assigned to Sales Reps, queried independently, and aggregated for Revenue Pipeline & Conversion Rate metrics. |
| `Company → Activities` | **Referenced** (`Activities.companyId`) | Append-only event stream grows over time; embedding in `Company` would create an unbounded array risking the 16 MB BSON limit. |
| `Campaign ↔ Company` | **Junction Collection** (`CampaignAccounts`) | Mandated by `project.md` §6.3; avoids unbounded `ObjectId` arrays on `Campaign` and stores targeting snapshot metadata. |
| `User / Company / Lead → Tasks` | **Referenced** (`Tasks.assignedTo`, `companyId`, `leadId`) | Tasks are queried globally by assignee, status, and due date for overdue evaluation and reminders. |
| `User → Notifications` | **Referenced** (`Notifications.recipientId`) | Notifications accumulate per user; referencing supports `{ recipientId, isRead, createdAt }` indexing without bloating `User`. |
| `Lead → Notes` | **Bounded Embedded Array** (`Lead.notes[]`, max 100) | `project.md` §6.3 fixes the schema to 9 collections; notes belong strictly to one lead and a 100-entry safety cap guarantees BSON size safety. |
| `Campaign → Target Company Sizes` | **Bounded Embedded Array** (`Campaign.targetCompanySizes[]`, max 3) | Fixed 3-value enum (`Small`, `Medium`, `Large`). |
| `Activity → Metadata` | **Embedded Object** (`Activity.metadata`) | Small event-specific payload (`brochureName`, `referrer`, `formSummary`) always read with the event. |
