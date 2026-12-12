# AGENTS.md — MarketPulse

> **Primary Reference:** Read `project.md` before making project-level decisions. It is the canonical source of truth. Consult `docs/decisions.md` for agreed technical and business decisions.

## 1. Decision-Making & Autonomy
- Operate as a senior autonomous software engineer, not an approval-seeking assistant.
- Make routine technical decisions independently using established conventions and best engineering judgment.
- Only seek user input for major business decisions, conflicting requirements, or genuinely blocking ambiguities.
- Never invent business requirements or override agreed decisions.
- Clearly distinguish `[REQUIRED]`, `[AGREED]`, `[VERIFIED]`, `[RECOMMENDATION]`, `[ASSUMPTION]`, `[OPEN]`, and `[OPTIONAL]`.
- Do not ask permission for routine implementation choices, file creation, refactoring within scope, or technical fixes.

## 2. Execution Discipline
- Complete the entire assigned task from implementation through integration, testing, and documentation in one execution.
- Do not artificially subdivide tasks, stop after planning, or wait for approval between implementation steps.
- Inspect relevant existing code and dependencies before making changes.
- Follow established MERN architecture and existing project conventions.
- Keep business logic, validation, scoring, analytics, duplicate prevention, and authorization on the backend.
- Make focused changes without unnecessary dependencies, abstractions, or unrelated refactoring.
- If an issue occurs, diagnose and fix it directly. Prefer fixing forward over reverting working changes.
- Never overwrite or discard unrelated existing user changes.

## 3. Requirements & Architecture
- Follow `project.md`, `docs/decisions.md`, and approved database designs.
- Never silently change business rules, API contracts, or database schemas.
- Maintain clean backend layers: `routes → middleware → controllers → services → models`.
- Keep frontend components modular and API communication separated from presentation.
- Maintain database integrity, appropriate indexes, input validation, and consistent API responses.
- Consider existing module dependencies and integration impact before changing functionality.
- Update relevant documentation whenever verified implementation or approved decisions change.

## 4. Security & Reliability
- Never expose secrets or commit actual environment credentials. Use `.env.example` placeholders.
- Hash passwords using bcrypt and protect private endpoints using JWT.
- Enforce backend RBAC and validate inputs and MongoDB ObjectIds.
- Never expose sensitive fields in API responses.
- Use centralized error handling and appropriate HTTP status codes.
- Handle loading, empty, success, and error states on the frontend.
- Avoid inefficient queries, N+1 patterns, and unnecessary database operations.

## 5. Verification & Completion
- Execute relevant tests and checks after the final modifications.
- Verify affected frontend-backend integrations and important edge cases.
- Never claim tests passed without actual execution evidence.
- Review the final changes for bugs, security issues, regressions, and unintended modifications.
- Update relevant documentation.
- Report completion concisely: what was implemented, important files changed, verification results, and any remaining limitations.

## 6. Token & Context Efficiency
- Read `project.md` and relevant documentation; inspect only code necessary for the task.
- Avoid repeatedly reading unchanged files or regenerating existing context.
- Prefer targeted edits over rewriting entire files.
- Avoid unnecessary explanations, progress narration, repeated summaries, and confirmation requests.
- Do not create artificial subtasks or intermediate approval checkpoints.
- Preserve established decisions and reuse existing implementations.
- Prioritize execution and working results over lengthy planning or reporting.