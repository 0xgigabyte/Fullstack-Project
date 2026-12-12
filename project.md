# MarketPulse — Master Project Context

> **Purpose:** This file is the canonical, persistent context for planning, implementing, reviewing, and validating MarketPulse.
>
> **Rule:** Read this file before making project-level decisions. Keep it current as requirements are clarified and implementation decisions are verified. Do not silently convert assumptions or recommendations into requirements.

**Project:** MarketPulse  
**Product description:** AI-Powered B2B Sales & Marketing Intelligence Platform  
**Category:** Full-stack web application / B2B SaaS educational implementation  
**Primary stack:** MERN (MongoDB, Express.js, React.js, Node.js)  
**Inspiration:** Demandbase (account-based marketing and go-to-market platform)  
**Context status:** Requirements transcribed from the supplied project documentation. Repository-specific implementation facts are not yet known.

---

## 1. How to use this document

This is the project's master context, not a substitute for inspecting the repository or verifying implementation.

### 1.1 Source-of-truth hierarchy

When sources conflict, do not silently choose one. Identify the conflict and ask for a decision.

1. **Latest explicit user decision** — governs a choice the user has explicitly made for this project, unless it conflicts with a fixed assessment requirement.
2. **Supplied `PROJECT DOCUMENTATION.docx`** — primary source for assessment requirements and expected deliverables.
3. **Agreed and recorded architectural decisions** — governs implementation choices that the user has approved.
4. **Verified repository state** — source of truth for what currently exists and how it behaves, not proof that it satisfies requirements.
5. **Recommendations and assumptions** — advisory only; never present as confirmed requirements.

If an implementation differs from the documentation, report the difference. Do not change either the requirement or implementation without an explicit decision.

### 1.2 Status labels

Use these labels in planning and reviews:

- **[REQUIRED]** Explicitly stated in the project documentation.
- **[AGREED]** Explicitly approved by the user as a project decision.
- **[VERIFIED]** Confirmed by inspecting the repository, running code, tests, or authoritative technical documentation.
- **[RECOMMENDATION]** A proposed approach, not yet approved.
- **[ASSUMPTION]** A temporary premise used to reason; must be validated.
- **[OPEN]** Missing or ambiguous information requiring clarification.
- **[OPTIONAL]** An extension, not part of the mandatory core scope.

Do not label an item verified merely because an AI tool says it is complete.

---

## 2. Product overview

### 2.1 What MarketPulse is

[REQUIRED] MarketPulse is a B2B sales and marketing intelligence platform that helps businesses:

- Maintain information about potential customer companies.
- Manage contacts and sales leads.
- Track customer activities and interactions.
- Identify companies showing interest in their products or services.
- Calculate buying intent scores.
- Prioritize high-potential companies.
- Manage marketing campaigns.
- Monitor sales and marketing performance through analytics dashboards.

The expected result is an educational implementation of the core concepts of a commercial account-based marketing / go-to-market platform, not a complete replica of Demandbase.

### 2.2 Problem being solved

Businesses may approach many potential customers without knowing which companies are genuinely interested. This creates difficulty maintaining prospect data, understanding engagement, identifying high-potential accounts, prioritizing leads, targeting campaigns, and monitoring performance.

MarketPulse centralizes company information, records engagement, calculates buying intent, and helps sales and marketing teams prioritize opportunities.

### 2.3 Illustrative business scenario

The documentation uses a fictional ERP software provider targeting jewellery manufacturers, wholesalers, and retailers. MarketPulse can hold those companies, track their interactions with a demonstration ERP website, calculate intent, and help prioritize accounts.

This is an example scenario, not a restriction that every company or industry in the application must be jewellery-related.

### 2.4 Intended users

[REQUIRED] The application has four primary roles:

| Role | Responsibilities documented |
|---|---|
| Admin | Manage users and roles; create, update, and delete user accounts; assign roles; view companies, leads, and campaigns; access application-wide analytics; manage system settings. |
| Sales Manager | View company accounts; manage sales representatives; assign companies and leads; monitor lead conversion and sales performance; view sales analytics. |
| Sales Representative | View assigned companies; view company activities; manage assigned leads; update lead status; add follow-up tasks; record notes and interactions. |
| Marketing Manager | Create campaigns; define target audiences; select target companies; monitor campaign performance; view marketing analytics. |

[REQUIRED] Access must be restricted according to role. Backend authorization is mandatory; frontend route protection alone is insufficient.

[REQUIRED] Assessment participants are developers, not MarketPulse's end users. The product is intended for business users.

---

## 3. Scope

### 3.1 Mandatory modules

All eight modules below are mandatory.

1. Authentication and User Management
2. Company and Account Management
3. Contact and Lead Management
4. Website Activity and Visitor Tracking
5. Buying Intent Scoring Engine
6. Marketing Campaign Management
7. Analytics Dashboard
8. Task Management and Notifications

A separate demonstration website for a fictional ERP software company is also required and must send tracked activity to the MarketPulse backend.

### 3.2 Optional extensions

[OPTIONAL] These are not mandatory for the initial core implementation and must not displace reliable delivery of mandatory features:

- AI-powered account summaries.
- AI sales assistant.
- Natural-language search.
- Advanced intent scoring beyond the documented initial rules.
- AI campaign generator.

[REQUIRED] Email delivery and advertising integrations are not mandatory. Campaign engagement may be simulated or recorded through the demonstration website.

[REQUIRED] Commercial-grade anonymous visitor identification and IP-based company enrichment are not required. Simulated company identities or a demonstration form may associate visitors with companies.

### 3.3 Quality expectations

The finished application is expected to be working, maintainable, modular, secure, reasonably scalable, responsive, and demonstrable end to end.

Do not present placeholder implementations, hardcoded analytics, or non-functional buttons as completed features.

---

## 4. Functional requirements

### 4.1 Authentication and User Management

[REQUIRED] Features:

- User registration and login.
- User logout.
- Password hashing using bcrypt.
- JWT-based authentication.
- Protected frontend routes.
- Protected backend APIs.
- Backend-enforced role-based authorization.
- User profile management.
- Password change functionality.

[REQUIRED] Behaviour:

- Protected application pages require authentication.
- Invalid credentials produce appropriate errors.
- Passwords are never stored in plain text.
- Users can access only resources their roles permit.
- Authentication and authorization are enforced on the backend.

[OPEN] Registration policy, default role assignment, token expiry/refresh strategy, logout invalidation semantics, and account recovery are not fully specified. Do not invent them; clarify before implementing where they affect security or behaviour.

### 4.2 Company and Account Management

[REQUIRED] A company represents a potential business customer.

Features:

- Create, list, view details, update, and delete or archive companies.
- Search, filter, sort, and paginate company records.
- Search by company name.
- Filter by industry, location, company size, and account status.
- Sort by intent score and revenue.

Documented company information:

| Field | Description |
|---|---|
| Company Name | Business name |
| Website | Company website |
| Industry | Business industry |
| Location | City or country |
| Employee Count | Approximate employee strength |
| Annual Revenue | Estimated annual revenue |
| Company Size | Small, Medium, or Large |
| Status | Prospect, Customer, or Inactive |
| Intent Score | Calculated buying intent score |
| Created At | Record creation date |

[REQUIRED] New company records are stored in MongoDB and become available in the listing. Search, filtering, sorting, and pagination operate on backend data.

[OPEN] The documentation does not fully define whether deletion is hard deletion or archival in every related collection, nor the exact revenue representation/currency. Clarify before finalizing schema and deletion behaviour.

### 4.3 Contact and Lead Management

[REQUIRED] A company can have multiple contacts.

Documented contact fields:

- First name.
- Last name.
- Email.
- Phone.
- Designation / job title.
- Associated Company ID.
- Creation timestamp.

Contact features:

- Add, edit, delete, and view contacts associated with a company.
- Search contacts.
- Store designation and contact information.

Lead features:

- Create a lead.
- Associate a lead with a company and a contact.
- Assign leads to sales representatives.
- Update lead status.
- Add notes.
- Schedule follow-ups.
- Track lead conversion.

[REQUIRED] Lead stages:

1. New
2. Contacted
3. Qualified
4. Proposal
5. Negotiation
6. Converted
7. Lost

Expected access:

- Sales representatives view assigned leads and update their progress.
- Sales managers view leads across their teams.

[OPEN] The exact lead data fields, assignment reassignment rules, note structure, conversion definition, and whether multiple leads can exist for the same company/contact are not fully specified. Resolve these before final schema/API decisions.

### 4.4 Website Activity and Visitor Tracking

[REQUIRED] Build a separate demonstration website for a fictional ERP software company. It must include:

- Homepage.
- Product page.
- Pricing page.
- About page.
- Contact page.
- Brochure download option.

Track these activity types:

| Activity | Meaning | Initial score |
|---|---|---:|
| Homepage Visit | Visitor opens homepage | +5 |
| Product Page Visit | Visitor views product details | +10 |
| Pricing Page Visit | Visitor views pricing | +20 |
| Brochure Download | Visitor downloads brochure | +15 |
| Contact Form Submission | Visitor submits enquiry | +30 |
| Repeated Website Visits | Visitor returns to website | +10 |

Each activity record should contain:

- Company ID or associated visitor ID.
- Event type.
- Visited page.
- Timestamp.
- Session identifier.
- Additional event metadata where required.

Expected behaviour:

- Tracked page visits are recorded.
- Brochure downloads generate backend events.
- Contact form submissions are recorded and may optionally create a lead.
- Activities appear in the corresponding company's activity timeline.
- Website events are sent to the MarketPulse backend.
- Simulated identities or a demonstration form may associate visitors with companies.

[REQUIRED] Prevent accidental duplicate event processing in the scoring workflow.

[OPEN] The precise definition of a “repeated visit,” the event identity/idempotency key, session boundaries, and whether repeated activity points are awarded once per session, per day, or per event are not specified. Do not choose silently. This affects scoring and duplicate prevention.

### 4.5 Buying Intent Scoring Engine

[REQUIRED] The backend calculates company intent from recorded activities.

Initial activity weights:

- Homepage Visit: +5
- Product Page Visit: +10
- Pricing Page Visit: +20
- Brochure Download: +15
- Contact Form Submission: +30
- Repeated Website Visits: +10

Classification:

| Normalized score | Classification |
|---:|---|
| 0–39 | Low Intent |
| 40–69 | Medium Intent |
| 70–100 | High Intent |

[REQUIRED] Final intent score is normalized to a maximum of 100.

[REQUIRED] Features:

- Automatically calculate scores when activities are recorded.
- Update the associated company's intent score.
- Classify companies based on score.
- Display score in company listings.
- Display score breakdown in company details.
- Allow sorting by intent score.
- Keep scoring logic on the backend.
- Prevent accidental duplicate event processing.

Documented example: Homepage (+5), Product (+10), Pricing (+20), Brochure (+15), Contact Form (+30) totals 80 and is classified High Intent.

[OPEN — IMPORTANT BUSINESS RULE] The documentation does not fully specify how score normalization is calculated when raw points exceed 100, whether scores decay over time, whether all repeated events count, or how event corrections/deletions affect scores. The example establishes a maximum cap of 100 but does not define every edge case. Agree on the exact formula before implementing the scoring service.

### 4.6 Marketing Campaign Management

[REQUIRED] Features:

- Create, edit, delete or archive campaigns.
- Define target audience.
- Select companies for campaigns.
- View companies associated with campaigns.
- Track campaign status.
- View campaign performance.

Documented campaign information:

| Field | Description |
|---|---|
| Campaign Name | Campaign name |
| Description | Campaign objective |
| Target Industry | Industry targeted |
| Target Location | Geographic audience |
| Minimum Intent Score | Minimum intent score |
| Start Date | Campaign start date |
| End Date | Campaign end date |
| Status | Draft, Active, Completed |
| Created By | Marketing manager |

Campaign analytics:

- Total targeted companies.
- Total contacts targeted.
- Number of enquiries.
- Number of converted leads.
- Campaign conversion rate.

Example audience criteria in the documentation: Jewellery industry, India, intent score at least 60, and Medium or Large company size.

[REQUIRED] Email delivery and advertising integrations are not mandatory. Engagement may be simulated or recorded through the demonstration website.

[OPEN] Exact campaign lifecycle transitions, audience snapshot vs dynamic membership, conversion attribution, and campaign-target relationship semantics are not fully defined. Clarify before implementation.

### 4.7 Analytics Dashboard

[REQUIRED] Dashboard metrics:

- Total Companies.
- Total Contacts.
- Total Leads.
- High Intent Accounts.
- Active Campaigns.
- Converted Leads.
- Conversion Rate.
- Revenue Pipeline (estimated value of open opportunities).

[REQUIRED] Charts:

1. Leads by status.
2. Companies by industry.
3. Monthly lead generation.
4. Campaign performance.
5. High-intent companies.
6. Sales representative performance.

[REQUIRED] Behaviour:

- Dashboard data comes from backend APIs and actual database records.
- Charts reflect actual records, not hardcoded sample metrics.
- Metrics update when underlying records change.
- Users see only information they are authorized to access.
- Use MongoDB aggregation pipelines for relevant analytical queries.

[OPEN] The exact definition of open opportunity, revenue pipeline calculation, date window/timezone, conversion-rate denominator, and role-specific metric scope need agreement before analytics implementation.

### 4.8 Task Management and Notifications

Task features:

- Create tasks.
- Assign tasks to users.
- Associate tasks with companies or leads.
- Set due dates.
- Update task status.
- Mark tasks complete.
- View pending and overdue tasks.

Documented task statuses:

- Pending
- In Progress
- Completed
- Overdue

Notifications must be generated when:

1. A high-intent company is identified.
2. A new lead is assigned.
3. A follow-up task is approaching its due date.
4. A lead changes status.
5. A campaign reaches its target.

[REQUIRED] Use Socket.IO for real-time notifications and persist notification records in MongoDB so users can view previous notifications.

[OPEN] “Approaching its due date” and “campaign reaches its target” need precise trigger definitions. The documentation does not specify reminder windows, campaign target representation, notification read state, or retry/delivery semantics.

---

## 5. Pages and navigation

The documented application pages are:

- Login
- Register
- Dashboard
- Companies
- Company Details (including activity timeline)
- Contacts
- Leads
- Campaigns
- Campaign Details
- Tasks
- Notifications
- User Management
- Profile

Navigation and page access must respect authentication and user roles.

The demonstration ERP website is an additional user-facing surface, separate from the MarketPulse management application.

---

## 6. Technology requirements and constraints

### 6.1 Mandatory primary stack

| Layer / purpose | Documented technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Styling | Tailwind CSS or Bootstrap |
| Routing | React Router |
| API communication | Axios or Fetch API |
| Backend | Node.js, Express.js |
| API style | REST |
| Database | MongoDB (Atlas or local) |
| ODM | Mongoose |
| Authentication | JWT |
| Password hashing | bcrypt |
| Charts | Recharts or Chart.js |
| Real-time communication | Socket.IO |
| File uploads | Multer, where applicable |
| Version control | Git and GitHub |
| API testing | Postman |

[REQUIRED] The primary architecture must remain MERN. Additional libraries are allowed only when technically justified. Keep technology choices and dependencies consistent.

### 6.2 Architectural separation

Expected frontend responsibilities:

- `components/` — reusable UI components.
- `pages/` — application pages.
- `layouts/` — shared layouts.
- `services/` — API communication.
- `hooks/` — reusable React hooks.
- `context/` or equivalent — shared application state.
- `routes/` — navigation and protected routes.
- `utils/` — common utilities.

Expected backend responsibilities:

- `config/` — database and application configuration.
- `models/` — Mongoose schemas and models.
- `controllers/` — request/response handling.
- `routes/` — REST endpoint definitions.
- `middleware/` — authentication, authorization, validation.
- `services/` — core business logic.
- `utils/` — shared utilities.
- `app.js` — Express application configuration.
- `server.js` — server initialization.

These are documented responsibility guidelines, not a command to create every folder regardless of repository needs. Inspect the actual repository and agree on its concrete structure before changing it.

[REQUIRED] Backend business logic must be separated from route definitions. Implement centralized error handling and appropriate HTTP status codes.

### 6.3 Documented MongoDB collections

The documentation lists:

1. Users
2. Companies
3. Contacts
4. Leads
5. Activities
6. Campaigns
7. CampaignAccounts
8. Tasks
9. Notifications

Use appropriate references, validation, timestamps, indexes, and relationships. Avoid unnecessary data duplication.

[REQUIRED] Database schemas and an ER diagram must be prepared before complete backend development.

The collection list is a required design baseline; exact fields, reference directions, uniqueness constraints, indexes, and deletion semantics must be designed and reviewed before implementation.

---

## 7. API requirements

The documentation gives these initial REST endpoint examples. They are reference endpoints, not an exhaustive immutable API contract.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/users` | Get users |
| GET | `/api/companies` | Get companies |
| POST | `/api/companies` | Create company |
| GET | `/api/companies/:id` | Get company details |
| PUT | `/api/companies/:id` | Update company |
| DELETE | `/api/companies/:id` | Delete company |
| GET | `/api/contacts` | Get contacts |
| POST | `/api/contacts` | Create contact |
| GET | `/api/leads` | Get leads |
| POST | `/api/leads` | Create lead |
| PUT | `/api/leads/:id` | Update lead |
| GET | `/api/activities` | Get activities |
| POST | `/api/activities` | Record activity |
| GET | `/api/campaigns` | Get campaigns |
| POST | `/api/campaigns` | Create campaign |
| GET | `/api/tasks` | Get tasks |
| POST | `/api/tasks` | Create task |
| GET | `/api/notifications` | Get notifications |
| GET | `/api/analytics/dashboard` | Get dashboard analytics |

Students may add endpoints as required by the implemented features.

[REQUIRED] Use REST conventions, request validation, appropriate status codes, centralized error handling, and backend authorization. Test APIs independently (the documentation names Postman) before frontend integration.

---

## 8. Non-functional requirements

### Performance
- Avoid unnecessary API requests.
- Use server-side pagination for large datasets.
- Optimize frequently used MongoDB queries.
- Avoid unnecessary React re-renders.
- Debounce search where appropriate.

### Security
- Hash passwords.
- Protect private APIs.
- Validate input on the backend.
- Enforce role-based access control on the backend.
- Do not expose sensitive information in API responses.
- Store secrets in environment variables.
- Never commit passwords, API keys, database credentials, or other secrets.

### Reliability
- Implement centralized and appropriate error handling.
- Handle invalid requests.
- Validate MongoDB ObjectIds.
- Handle missing records.
- Prevent unauthorized data modification.

### Usability
- Maintain consistent UI design and clear navigation.
- Provide meaningful error messages.
- Ensure responsive layouts.
- Provide loading indicators and success/failure feedback.
- Validate forms and display meaningful validation errors.

---

## 9. Assessment and deliverables

### 9.1 Assessment objective

The assessment evaluates the ability to independently design, develop, test, and demonstrate a complete full-stack business application, including requirements analysis, database design, REST APIs, authentication, React, integration, business logic, analytics, real-time functionality, maintainability, testing, deployment, and the ability to explain technical decisions.

### 9.2 Evaluation weightage

| Evaluation area | Weight |
|---|---:|
| Frontend UI and React Implementation | 15% |
| Backend Architecture and API Development | 20% |
| MongoDB Database Design | 15% |
| Authentication and Authorization | 10% |
| Core Business Logic | 15% |
| Analytics and Advanced Functionality | 10% |
| Testing and Error Handling | 5% |
| Code Quality and GitHub Repository | 5% |
| Project Demonstration and Explanation | 5% |
| **Total** | **100%** |

### 9.3 Expected deliverables

1. Complete GitHub repository.
2. Project documentation.
3. Database schema and ER diagram.
4. API documentation.
5. Postman collection.
6. `.env.example` configuration.
7. Deployed application.
8. Project presentation.
9. Application demonstration video.

Repository should contain frontend and backend source, `README.md`, installation instructions, environment examples, project screenshots, and API documentation. Never commit secrets.

### 9.4 End-to-end expected workflow

1. Admin creates user accounts and adds potential customer companies.
2. Contacts are associated with companies.
3. Sales representatives manage leads and interactions.
4. The demonstration business website records visitor activities.
5. Backend calculates buying intent scores.
6. High-intent companies are identified and prioritized.
7. Marketing managers create campaigns targeting relevant companies.
8. Sales representatives receive notifications and manage follow-ups.
9. Managers monitor performance through analytics dashboards.

---

## 10. Development principles for AI-assisted work

The AI assistant acts as Senior Software Architect, Technical Mentor, and Code Reviewer — not as an autonomous code generator that blindly implements instructions.

### 10.1 Requirements discipline
- Never invent project requirements.
- Do not assume missing business rules, fields, API behaviour, or technical specifications.
- Clearly distinguish confirmed requirements, assumptions, recommendations, and unknowns.
- Ask for clarification when missing information materially affects implementation.
- Preserve the wording and intent of the supplied project documentation.
- Do not silently reconcile conflicting sources.

### 10.2 Repository-first implementation
- Inspect the existing repository before proposing structural changes.
- Do not assume a framework, package, script, API, or database capability exists without checking.
- Reuse established patterns where appropriate.
- Do not create folders or abstractions without a reason.
- Do not install dependencies without verifying need, compatibility, and maintenance.
- Avoid unrelated file changes.

### 10.3 Architecture and code quality
- Maintain clear frontend/backend/database responsibilities.
- Keep business logic out of route definitions.
- Follow established conventions.
- Avoid duplication, overengineering, and unnecessary dependencies.
- Preserve existing behaviour and API contracts unless a justified change is agreed.
- Identify affected dependencies before changing shared code.

### 10.4 Security and business logic
- Never store plaintext passwords.
- Never expose secrets.
- Never rely only on frontend authorization.
- Validate input on the backend.
- Do not expose sensitive response data.
- Keep intent scoring and critical business logic on the backend.
- Do not hardcode analytics that should be database-derived.
- Prevent duplicate activity processing.

### 10.5 Verification discipline
- Never claim tests passed unless they were actually run and evidence is available.
- Never assume Codex succeeded because it reported completion.
- Review diffs and relevant code.
- Verify behaviour through appropriate tests, API calls, UI checks, logs, and database state where applicable.
- Report untested areas, failures, limitations, and unresolved risks explicitly.

### 10.6 User understanding
- Explain important implementation decisions and trade-offs.
- Help the user understand key code paths.
- Do not hide technical complexity or encourage blind copying.
- The user must be able to demonstrate, explain, debug, and extend the application.

### 10.7 Token and context efficiency
- Do not repeatedly restate this document in every task prompt.
- Include only relevant context in each Codex prompt and point to this file as the master reference.
- Inspect only files relevant to the task.
- Prefer targeted changes over whole-file rewrites.
- Do not regenerate unchanged code.
- Keep summaries concise and update durable project documentation rather than relying on chat history alone.

---

## 11. Agreed development workflow

Use this workflow for project development:

1. **Understand requirements** — identify relevant requirements and unresolved rules.
2. **Inspect repository** — determine whether the repository is empty or existing; inspect structure, package files, scripts, dependencies, and current implementation.
3. **Establish architecture** — agree on architecture using actual repository findings and project constraints.
4. **Create/update project documentation** — maintain this file and supporting docs.
5. **Design database** — schemas, relationships, constraints, indexes, and ER diagram before full backend implementation.
6. **Plan API contracts** — endpoint responsibilities, validation, authorization, request/response behaviour, and error handling.
7. **Break work into small tasks** — define dependencies and measurable acceptance criteria.
8. **Prepare scoped Codex prompt** — include only the context and files relevant to that task.
9. **Implement with Codex** — one bounded task at a time.
10. **Review implementation** — compare requirements, code, architecture, security, and reported changes.
11. **Verify** — inspect actual test output and run relevant checks; do not infer success.
12. **Update documentation** — record verified implementation and decisions.
13. **Proceed** — begin the next task only after the current task meets its acceptance criteria or its remaining issues are explicitly accepted.

### 11.1 Codex prompt structure

Implementation prompts should include:

- Objective.
- Relevant project context (refer to this `project.md`; quote only relevant sections).
- Files/directories to inspect.
- Requirements.
- Technical constraints.
- Expected implementation.
- Acceptance criteria.
- Testing requirements.
- Documentation updates.
- Explicit scope boundaries and instruction not to modify unrelated files.

For repository discovery, the first Codex task should be inspection-only unless the repository is confirmed empty and a setup task is agreed. Inspection-only means no file edits, no package installation, and no generated implementation.

### 11.2 Codex implementation review checklist

For each Codex report, review:

1. Requirement-to-implementation coverage.
2. Missing or partial functionality.
3. Bugs and edge cases.
4. Security and authorization.
5. Architecture and convention consistency.
6. Data model and API contract impacts.
7. Tests actually run and their output.
8. Unverified claims and assumptions.
9. Unrelated changes or unnecessary dependencies.
10. Documentation and Git state.

Do not move on simply because Codex says “completed.”

---

## 12. Supporting project documents

These documents are intended to complement this master context:

| File | Responsibility |
|---|---|
| `project.md` | Master product requirements, constraints, context, and status of open decisions. |
| `AGENTS.md` | Persistent repository-level instructions for Codex and other coding agents; concise operational rules and a pointer to this file. |
| `README.md` | Product overview, prerequisites, setup, environment configuration, scripts, and run instructions verified against the repository. |
| `docs/architecture.md` | Concrete architecture and module interactions based on agreed decisions and verified implementation. |
| `docs/decisions.md` | Architectural decision records: context, decision, alternatives, consequences, and status. |
| `docs/database/` | Schema definitions, relationship documentation, and ER diagram. |
| `docs/api/` | API contracts and endpoint documentation. |
| `docs/tasks/` | Small task specifications and acceptance criteria. |
| `.env.example` | Names and safe placeholder values for required environment variables; never real secrets. |
| Postman collection | Reproducible API requests and test examples. |

Do not claim these files exist until they are created and inspected. Avoid duplicating the full content of `project.md` in `AGENTS.md`; use concise instructions and a reference to this master file.

---

## 13. Current project state

| Area | Status | Notes |
|---|---|---|
| Project requirements | `[VERIFIED FROM SOURCE]` | Supplied `PROJECT DOCUMENTATION.docx` reviewed. |
| AI-assisted workflow principles | `[AGREED]` | Module-by-module full-stack delivery and verification. |
| Repository existence and structure | `[VERIFIED]` | Git initialized; `backend/`, `frontend/`, `docs/`, `README.md`, `AGENTS.md` active. |
| Frontend framework setup | `[VERIFIED]` | React 18, Vite, Tailwind CSS (`Space Grotesk` + `IBM Plex Sans`), React Router, Axios. |
| Backend setup | `[VERIFIED]` | Node.js, Express, Helmet, CORS, Joi, rate limiting, centralized errors, `/api/health`. |
| Database configuration | `[VERIFIED]` | Fresh Mongoose 9 connections succeed against Atlas database `marketpulse`; `/api/health` reports connected and `npm run db:init` verified all nine collections/index sets. |
| Database schema and ER diagram | `[VERIFIED]` | 9-collection design + ER diagram documented in `docs/database/`. |
| Module 1: Auth & User Management | `[VERIFIED]` | Implemented (JWT, bcrypt, RBAC, first-login password rotation, Admin bootstrap); an initial Admin, Sales Manager, Marketing Manager, and managed Sales Representative are provisioned in the configured Atlas database. |
| Module 2: Company Management | `[VERIFIED]` | Implemented (CRUD, search, filters, sort, pagination, assignment, soft-archive). |
| Module 3: Contact & Lead Management | `[VERIFIED]` | Implemented (CRUD, 7 stages, notes, team assignment, conversion, real company counts). |
| Modules 4 & 5: Activity & Intent Scoring | `[VERIFIED]` | Implemented (idempotent `POST /api/activities`, anonymous isolation, backend scoring + reversals). |
| Module 6: Marketing Campaigns | `[VERIFIED]` | Campaign CRUD lifecycle, criteria/manual audience snapshots, campaign metrics, and UI are implemented; live isolated Atlas persistence/attribution/metrics check passes. |
| Module 7: Analytics Dashboard | `[PARTIAL]` | Role-specific dashboards and campaign metrics implemented; task metrics pending Module 8. |
| Module 8: Tasks & Notifications | `[PARTIAL]` | Task and Notification schemas/indexes now exist; CRUD APIs, reminder delivery, and Socket.IO remain unimplemented. |
| Separate Demo ERP Website | `[OPEN]` | Not yet implemented; backend ingestion contract `POST /api/activities` is ready. |
| Automated unit/integration tests | `[VERIFIED]` | Backend Jest (52 tests), frontend Vitest (20 tests), lint, build, and both full dependency audits pass with zero vulnerabilities. Ephemeral replica-set integration check passes 55 assertions; isolated Atlas integration check passes 22 assertions. |
| Deployment | `[OPEN]` | Not yet deployed. |

### 13.1 Immediate next step

The local runtime currently reports healthy at `http://localhost:5001/api/health`; the management frontend is at `http://localhost:5173`. Modules 8 and the separate Demonstration ERP Website remain pending. Rotate database credentials that have been shared outside local environment files.

---

## 14. Open decisions register

Do not resolve these silently. Add decisions here when clarified.

| ID | Topic | What is not yet specified | Status |
|---|---|---|---|
| OQ-01 | Repository baseline | Empty repository or existing codebase; current structure and tooling | Open |
| OQ-02 | Authentication policy | Registration access, initial Admin creation, role assignment, token lifecycle and logout semantics | Open |
| OQ-03 | Intent scoring | Repeated-visit definition, duplicate identity, normalization/capping formula, score recalculation and decay | Open |
| OQ-04 | Lead model | Exact fields, multiple lead relationships, assignment rules, conversion semantics | Open |
| OQ-05 | Campaign targeting | Dynamic vs snapshot audience, target achievement definition, attribution rules | Open |
| OQ-06 | Analytics | Conversion-rate denominator, revenue pipeline formula, date ranges/timezone, role-specific data scope | Open |
| OQ-07 | Tasks and reminders | “Approaching due date” window, overdue transition behaviour, reminder schedule | Open |
| OQ-08 | Notifications | Read/unread behaviour, recipient rules, persistence and delivery/retry semantics | Open |
| OQ-09 | Company data | Revenue currency/format, delete vs archive behaviour and related-record handling | Open |
| OQ-10 | UI styling choice | Tailwind CSS or Bootstrap; choose after repository inspection and design planning | Open |
| OQ-11 | API client choice | Axios or Fetch API; choose consistently after repository inspection | Open |
| OQ-12 | Chart library | Recharts or Chart.js; choose based on requirements and repository state | Open |

Add new open questions when discovered. Close an item only after the user has made or approved a decision; record the resulting decision in `docs/decisions.md` and update the relevant requirements/architecture sections.

---

## 15. Change log

| Date | Change |
|---|---|
| 2026-12-07 | Initial master context drafted from the supplied MarketPulse project documentation and agreed AI-assisted development workflow. Repository state remains uninspected. |
| 2026-12-09 | Added campaign management, all documented Mongoose models, additive database initialization, and refreshed verified status. Tasks/Notifications workflows and the Demo ERP site remain pending. |

**End of master project context.**
