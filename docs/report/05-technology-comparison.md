# 5. Technology comparison

Criteria used for every decision: fit to requirements (R), developer skills (S), security ecosystem (Sec), development speed (D), operational simplicity (O). Scores 1–3.

## 5.1 Server platform

| Option | R | S | Sec | D | O | Comment |
|---|---|---|---|---|---|---|
| **NestJS (Node.js, TypeScript)** | 3 | 3 | 2 | 3 | 3 | Modules map to bounded contexts; guards for RBAC; same language as frontend; already scaffolded in the repo |
| Spring Boot (Java) | 3 | 1 | 3 | 2 | 2 | Strongest enterprise security stack, but the author has less experience |
| FastAPI (Python) | 2 | 2 | 2 | 3 | 3 | Fast prototyping and good for ML; weaker structure for a large workflow app |

**Decision:** NestJS as a *modular monolith*. Microservices are rejected: with one developer, one deployable is easier to secure and test. See [ADR 0001](../adr/0001-modular-monolith.md).

## 5.2 Data storage

| Option | R | S | Sec | D | O | Comment |
|---|---|---|---|---|---|---|
| **PostgreSQL** | 3 | 3 | 3 | 3 | 3 | Transactions for workflow and payouts, row-level security, pgcrypto, pg_trgm for duplicate search |
| MongoDB | 2 | 2 | 2 | 3 | 2 | Flexible schema, but weaker for relational integrity of payouts and audit |
| MySQL | 2 | 2 | 2 | 3 | 3 | Viable, fewer built-in extensions for similarity search |

**Access from code:** Drizzle ORM with SQL migrations, see [ADR 0002](../adr/0002-drizzle-orm.md).

**Attachments:** S3-compatible object storage (MinIO) with client-side encryption is chosen over database BLOBs (bloats backups) and plain file system (no access policies).

## 5.3 Component interaction

| Option | R | S | Sec | D | O | Comment |
|---|---|---|---|---|---|---|
| **REST + OpenAPI** | 3 | 3 | 3 | 3 | 3 | Simple, cacheable, auto-generated documentation and client types |
| GraphQL | 2 | 2 | 2 | 2 | 2 | Flexible queries, but harder field-level authorisation and rate limiting |
| gRPC | 1 | 1 | 2 | 2 | 2 | Efficient between services; unnecessary for a browser-facing monolith |

Background jobs (notifications, duplicate indexing, payout status polling) go through a Redis-based queue (BullMQ).

## 5.4 Duplicate detection

| Option | Quality | Cost | Explainability | Decision |
|---|---|---|---|---|
| **Lexical similarity (TF-IDF / pg_trgm) + filters by object and type** | Good baseline [R4] | Low, inside PostgreSQL | High | Baseline in prototype |
| Sentence embeddings (SBERT) + pgvector | Better on paraphrases [R18] | Model hosting needed | Medium | Experimental variant for O5 |
| External search engine (Elasticsearch / OpenSearch) | Good | Extra service to operate | High | Rejected for prototype |

## 5.5 Authentication and frontend

| Decision | Chosen | Alternatives considered | Reason |
|---|---|---|---|
| Authentication | Own JWT (short-lived) + refresh token + TOTP 2FA in NestJS | Keycloak; OAuth via external IdP | Full control over researcher levels and Safe Harbor binding; Keycloak kept as production option |
| Frontend | Next.js (React, TypeScript) | Vite + React SPA; Angular | Server-side rendering for public catalog, routing per cabinet, shared types with backend |
