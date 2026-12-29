# 6. Requirements and acceptance criteria

Version 0.1 (draft) · 2026-12-16 · Issue T8 (#10)

## 6.1 Conventions

- **FR-xx** = functional requirement, **NFR-xx** = non-functional requirement. Numbers are stable: issues refer to them, so new requirements get new numbers instead of renumbering.
- Priority (MoSCoW): **M** = Must (MVP, needed for the defense), **S** = Should (planned, can slip),
  **C** = Could (mock or describe only), **W** = Won't (out of scope for this diploma).
- Every Must requirement has acceptance criteria (AC) that a test or a demo can check.
- Roles: **R** = Researcher, **O** = Operator (triage), **A** = Agency (asset owner),
  **P** = Payment committee, **C** = Appeal committee, **AD** = Administrator.

## 6.2 Functional requirements

### Identity and access

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-01 | A researcher registers with full name, IIN, phone, e-mail and password. | M | AC1: IIN is accepted only if it has 12 digits and a valid checksum. AC2: e-mail must be confirmed by a one-time link before login. AC3: a duplicate IIN or e-mail is rejected. AC4: the password must have ≥ 12 characters and is not on a breached-password list. | T14 |
| FR-02 | Users log in with password plus a TOTP second factor (2FA). | M | AC1: 2FA setup shows a QR code and requires one valid code to activate. AC2: login without a valid TOTP code fails. AC3: 5 failed attempts lock the account for 15 minutes. AC4: one-time recovery codes are issued at 2FA setup. | T14, T15 |
| FR-03 | The system enforces roles R, O, A, P, C and AD on every endpoint. | M | AC1: each endpoint has an explicit list of allowed roles, and everything else is denied. AC2: the role × endpoint matrix test (NFR-01) passes. | T14 |
| FR-04 | Before testing, a researcher accepts the NDA and the Rules of Engagement and receives a public Researcher ID. | M | AC1: the acceptance record stores document version, SHA-256 of the text, date and researcher. AC2: a new document version requires new acceptance. AC3: Researcher ID has the form `CH-R-000123` and never changes. | T34 |
| FR-32 | KYC verification of the researcher (identity document check). | C | Mock adapter: status pending / verified / rejected, set by an operator. | T34 |
| FR-33 | Researcher levels: Researcher → Verified → Trusted → Elite. | S | AC1: Verified = KYC verified. AC2: Trusted / Elite thresholds (valid reports, points, no violations) are documented and applied automatically. AC3: level changes are logged. | T38 |

### Programs and Safe Harbor

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-05 | The catalog shows programs with object type (website, API, mobile app, other), scope, out of scope, allowed and forbidden methods, start and end dates and the reward matrix (min / max per tier). | M | AC1: a guest sees public programs, their scope and the reward range before registering. AC2: an expired or not-started program cannot receive reports. AC3: an operator can create and edit programs. AC4: every change creates a new program version. | T16, T17 |
| FR-06 | Before the first report in a program, the researcher accepts its Safe Harbor terms. | M | AC1: the acceptance stores program id, rules version, SHA-256 of the text, timestamp and Researcher ID. AC2: a report can't be submitted without a valid acceptance for the current version. | T16, T17 |
| FR-34 | Private programs visible only to invited Trusted / Elite researchers, with their own NDA. | S | AC1: a non-invited researcher gets 404 for a private program. AC2: separate NDA acceptance per private program. | T39 |

### Report submission

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-07 | A researcher submits a report with: program, object, vulnerability type (CWE), target (URL / IP / API endpoint), description, reproduction steps, impact, PoC and CVSS 3.1 vector. | M | AC1: all mandatory fields are validated on the server. AC2: the CVSS base score is calculated on the server from the vector. AC3: a target outside the program scope is flagged automatically. AC4: the report gets status Submitted and a public id `CH-YYYY-NNNNN`. | T18, T19 |
| FR-08 | A report moves only through the defined workflow: Submitted → Triage → Validated → Duplicate / Accepted → Severity Assigned → Reward Approved → Paid → Remediation → Retest → Closed (plus Rejected). | M | AC1: every allowed transition and its role are defined in one transition table. AC2: any other transition is rejected (409). AC3: every transition is stored with actor, time and reason. | T18, T23, T25, T26 |
| FR-09 | Attachments (screenshots, PoC files) can be added to a report. | M | AC1: allowed types and a size limit are checked on the server. AC2: files are scanned for malware before they become available. AC3: files are encrypted at rest. AC4: files can be downloaded only through short-lived signed links. | T35 |
| FR-10 | Researcher, operator and agency exchange comments on a report. Operators can also write internal notes. | M | AC1: only participants with access can read the comments. AC2: internal notes are invisible to researcher and agency. | T37 |

### Triage, assessment and reward

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-11 | The operator triages a report: scope, reproducibility, duplicate, real impact, PoC quality. Result: Validated, Duplicate or Rejected with a reason. | M | AC1: the triage queue shows Submitted and Triage reports, oldest first. AC2: Rejected and Duplicate need a reason. AC3: two operators can't change the same report at once (optimistic lock). | T23 |
| FR-12 | The system automatically searches for similar reports and suggests possible duplicates. | M | AC1: when a report is opened, the top 5 similar reports from the same program are shown with a similarity score. AC2: the method and its precision / recall are reported in the evaluation (section 9). | T23 |
| FR-13 | The system calculates a recommended severity tier and reward using the multi-factor model (CVSS, real impact, exploitability, scale, asset criticality, report quality). The CVSS-only result is calculated alongside it for comparison. | M | AC1: the same input always gives the same output. AC2: the reward is always within the published min / max of the tier. AC3: the model version and weights are stored with each assessment. AC4: the operator must confirm or change the tier, with a reason when it changes. | T13, T24 |
| FR-14 | The reward matrix (Low / Medium / High / Critical / Exceptional, min and max) is published per program before testing. | M | AC1: it's visible on the program page without login. AC2: changes apply only to reports submitted after the change. | T16, T24 |

### Payment

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-15 | The payment committee approves the reward. The system creates an electronic payment decision from the Bounty Wallet with amount, status and due date. | M | AC1: only role P can approve, never the agency. AC2: approval fails if the fund balance is too low. AC3: the decision can't be created twice (idempotency key). AC4: the researcher sees status and due date. | T25 |
| FR-16 | Payment doesn't depend on remediation. | M | AC1: Paid is reachable before Remediation starts. AC2: a test proves that a report in Remediation keeps its payment status. | T25 |
| FR-17 | Real bank transfer. | W | Mocked: the wallet records the payment, no money moves. | — |

### Appeals

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-18 | A researcher can appeal a Duplicate decision, the severity or the reward amount once per report. A separate appeal committee decides. | M | AC1: a second appeal on the same report is rejected. AC2: only role C can decide, and the agency gets 403. AC3: if the severity changes, the reward is recalculated. AC4: the decision and its reason are stored. | T36 |

### Remediation

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-19 | The agency receives the report, assigns a responsible person, sets a fix deadline and uploads proof of the fix. | M | AC1: the agency sees only reports for its own objects. AC2: deadline and responsible person are mandatory. AC3: an overdue deadline is highlighted and notified. | T26 |
| FR-20 | The operator retests the fix: Closed, or back to Remediation. | M | AC1: retest is possible only after proof of fix is uploaded. AC2: back to Remediation needs a reason. | T26 |

### Confidentiality and disclosure

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-21 | Report details, PoC, attachments and personal data are visible only to authorized participants. | M | Covered by NFR-01, NFR-02 and the access tests. | T18 |
| FR-22 | Disclosure: after Closed, the researcher can request publication. Operator and agency approve, and sensitive fields are redacted. | S | AC1: disclosure is impossible before Closed. AC2: both approvals are required. | T40 |

### Rating and community

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-23 | Researchers earn points for confirmed Low / Medium / High / Critical findings and report quality, and lose points for violations. | S | AC1: the points formula is documented. AC2: points are recalculated after an appeal decision. | T30 |
| FR-24 | Leaderboard and Hall of Fame pages. | S | Leaderboard by points for the current year and all time, Hall of Fame per program. | T30 |
| FR-25 | Achievements (badges) and invitations to private programs. | C | Described, partly implemented. | T39 |

### Dashboards and analytics

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-26 | Agency dashboard: objects, reports by status, Critical / High, deadlines, responsible persons, comment history, payouts, MTTR, repeat vulnerabilities. | M | AC1: numbers match the database (test with seeded data). AC2: only the agency's own data is shown. | T27, T41 |
| FR-27 | Operator dashboard: scope management, researchers, triage queue, duplicates, severity, payouts, appeals, blocking, statistics. | M | AC1: an operator can block and unblock a researcher with a reason, and a blocked researcher can't log in. AC2: queues for triage and appeals. | T27, T38 |
| FR-28 | Analytics: number of reports, valid / duplicate / out-of-scope rates, Critical / High, average triage time, average fix time (MTTR), payouts, object rating, repeated root causes (CWE). | S | AC1: every metric has a documented formula. AC2: filter by period and program. | T30, T41 |

### Audit and operations

| ID | Requirement | Prio | Acceptance criteria | Issue |
|---|---|---|---|---|
| FR-29 | All user actions are written to an audit log: login, view and download of PoC, every status change, every decision. | M | See NFR-03. | T18, T35 |
| FR-30 | Export audit events to a SIEM. | C | JSON lines / syslog export through an adapter, no real SIEM. | T42 |
| FR-31 | Database backups with a tested restore. | S | Daily `pg_dump`, documented and tested restore. | T42 |

## 6.3 Non-functional requirements

| ID | Category | Requirement | Prio | Acceptance criteria / measure | Issue |
|---|---|---|---|---|---|
| NFR-01 | Security: access control | Deny by default. Role **and** object-level checks (own report, own agency's objects). | M | AC1: an automated role × endpoint matrix test passes for all endpoints. AC2: IDOR tests (another user's report or file id) return 403 / 404. | T14, T29 |
| NFR-02 | Security: cryptography | Sensitive fields (description, steps, impact, PoC, comments) and attachments are encrypted at rest with AES-256-GCM (envelope encryption). TLS in production. Passwords use Argon2id. | M | AC1: the raw database value is not readable plain text (test). AC2: changing one byte of ciphertext makes decryption fail. AC3: no keys in the repository (gitleaks in CI). | T18, T35 |
| NFR-03 | Security: audit integrity | The audit log is append-only and tamper-evident: each record stores the SHA-256 hash of the previous one. UPDATE / DELETE are blocked in the database. | M | AC1: a verification endpoint confirms the chain. AC2: a test that edits a row directly makes verification fail. AC3: the application DB user has no UPDATE / DELETE rights on the audit table. | T18 |
| NFR-04 | Security: verification | The platform is checked against OWASP ASVS 4.0.3 Level 2 for the implemented scope. | M | AC1: ASVS checklist filled in. AC2: an OWASP ZAP baseline scan finds no High issues. AC3: CodeQL / Semgrep and Trivy run in CI. | T29 |
| NFR-05 | Security: abuse protection | Rate limiting on login, registration and submission. Security headers. Input validation on every endpoint. | M | AC1: more than N requests per minute → 429. AC2: security headers present (test). | T14, T29 |
| NFR-06 | Performance | API p95 response time < 500 ms for 50 concurrent users on the demo setup. Duplicate search < 2 s for 10,000 reports. | S | Load test results (k6) in section 9. | T29 |
| NFR-07 | Availability and recovery | The stack starts with one command. Recovery point ≤ 24 h through backups. | S | `docker compose up` (done), restore test (T42). | T22, T42 |
| NFR-08 | Usability | The main scenarios S1–S5 can be completed by first-time users without help. | S | Task success ≥ 80 %, SUS score ≥ 68 in user testing. | T31 |
| NFR-09 | Localization | The interface supports Kazakh, Russian and English. | S | All UI texts come from translation files, and the language can be switched. | T15, T17 |
| NFR-10 | Accessibility | Main pages meet WCAG 2.1 AA basics (contrast, keyboard navigation, labels). | C | Lighthouse accessibility score ≥ 90. | T31 |
| NFR-11 | Maintainability | Modular monolith with clear modules. Lint and type check pass. Unit test coverage ≥ 70 % for domain and scoring code. | M | CI is green, the coverage report is in CI. | T21 |
| NFR-12 | Traceability | Every Must requirement is covered by at least one test or demo step. | M | Traceability table in section 9. | T11 |
| NFR-13 | Privacy | Personal data (IIN, phone) is shown only to roles that need it, and is masked elsewhere (e.g. `9901******12`). | M | Test: a researcher profile seen by an agency shows no IIN. | T34 |

## 6.4 Out of scope (Won't for this diploma)

- Real KYC provider integration and real money transfers (mocked through adapters)
- Real SIEM integration (export adapter only)
- Testing of real government systems: all demo programs use `.test` domains
- Mobile applications for the platform itself

## 6.5 Open questions for the supervisor

1. Are the reward amounts in the demo matrix acceptable as example values?
2. Which organization would act as the platform operator in a real deployment?
3. Is ASVS Level 2 the right target, or should Level 3 apply to a state platform?

## 6.6 Multi-factor assessment model (draft)

All factors are normalised to 0–1:

* *C* — CVSS base score / 10 (CVSS 3.1, CVSS 4.0 support planned)
* *I* — real impact confirmed by the operator (data category and volume, availability of a critical service)
* *E* — exploitability (preconditions, authentication required, public exploit exists)
* *S* — scale (share of users / objects affected)
* *Q* — report quality (reproducibility, clarity, PoC completeness)

```text
Score  = wC·C + wI·I + wE·E + wS·S + wQ·Q,   with wC + wI + wE + wS + wQ = 1
Reward = min + (max − min) · p
```

The score is mapped to Low / Medium / High / Critical / Exceptional by fixed thresholds. `min` and `max`
are the limits of that band, and `p` is the position of the score inside the band.

**Weights, thresholds and the reward matrix are placeholders until they are fixed and justified (task T13, #15). They must be frozen before the evaluation in [Section 9](09-verification-plan.md).**

> TODO (T13): FR-13 also names asset criticality as a factor, and this draft formula doesn't have it yet.
> Decide how it enters the score. The programs module already stores an asset tier (1–3) for it.
