# 7. Architecture and diagrams

## 7.1 Architectural description

CyberHunt KZ is a three-tier web application. The **client tier** is a Next.js application with separate cabinets for researchers, operators, agencies and the appeals committee. The **application tier** is a NestJS modular monolith; each module owns its data and exposes a REST API documented with OpenAPI. The **data tier** consists of PostgreSQL (relational data and encrypted columns), S3-compatible object storage for encrypted attachments, and Redis for sessions, rate limits and the job queue. External systems — identity/KYC, payment, e-mail/SMS and SIEM — are reached through adapter interfaces; in the prototype the KYC and payment adapters are mocks.

Key design decisions:

* **Workflow as an explicit state machine** in the Reports module: allowed transitions and roles are data, so they can be tested exhaustively (FR-08).
* **Separation of duties:** operators assess, committee members decide appeals, agencies only remediate; appeal decisions by the owning agency are blocked (FR-18).
* **Payout decoupled from remediation** (FR-16).
* **Envelope encryption:** each report has a data key encrypted with a master key held outside the database (NFR-02).
* **Hash-chained audit log** exported to SIEM (NFR-03).

**Current state (29.12.2026).** This section describes the target architecture. Built so far: the web app
with registration and login, and the backend modules identity, audit and programs on PostgreSQL. Sessions
and rate limits don't use Redis yet. Reports, scoring, payments, appeals, object storage and Redis are planned.

Decisions are recorded in [docs/adr](../adr/README.md). Diagram sources and exports are in
[docs/diagrams](../diagrams/README.md).

## 7.2 System context diagram

![System context diagram](../diagrams/png/system-context.png)

## 7.3 Use case diagram

![Use case diagram](../diagrams/png/use-case.png)

## 7.4 Component diagram (draft)

![Component diagram](../diagrams/png/component.png)

## 7.5 Report lifecycle (state machine)

![Report lifecycle](../diagrams/png/report-workflow.png)

## 7.6 Data model (ER diagram)

The diagram shows the database as it is now, not the target. A unit test compares it with the schema
in the code, so it can't get out of date unnoticed. Tables for reports, assessments, payments, appeals
and remediation are added with their tasks (T18, T24–T26, T36).

![ER diagram](../diagrams/png/data-model.png)

## 7.7 Traceability

Requirement numbers are those of [Section 6](06-requirements.md). *(planned)* = the table doesn't exist yet.

| Requirement | Use case | Component | Main tables |
|---|---|---|---|
| FR-01–FR-03 | UC1, UC17 | Auth & Identity | users, user_roles, user_tokens, refresh_tokens, recovery_codes |
| FR-04, FR-33 | UC1 | Auth & Identity | *(planned)* |
| FR-05, FR-06, FR-14 | UC2, UC3, UC13 | Programs & Scope | organizations, programs, program_versions, program_assets, program_rewards, safe_harbor_acceptances |
| FR-34 | UC18 | Programs & Scope | programs (`visibility`), invitations *(planned)* |
| FR-07–FR-11 | UC4, UC5, UC8 | Reports | reports, attachments, comments *(planned)* |
| FR-12 | UC9 | Duplicate Detection | reports *(planned)* |
| FR-13 | UC10 | Scoring Engine | assessments *(planned)* |
| FR-15, FR-16 | UC11 | Rewards & Bounty Wallet | payouts *(planned)* |
| FR-18 | UC6, UC16 | Appeals | appeals *(planned)* |
| FR-19, FR-20 | UC12, UC14 | Remediation & Retest | remediations *(planned)* |
| FR-23, FR-24 | UC7 | Reputation | *(planned)* |
| FR-26–FR-28 | UC15, UC19 | Analytics | all (read-only) |
| FR-29, NFR-03 | UC19 | Audit Log | audit_log |
