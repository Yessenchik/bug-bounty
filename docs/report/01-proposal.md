# 1. Project proposal

## 1.1 Title and author

| Item | Value |
|---|---|
| Title (EN) | Development of the state Bug Bounty platform «CyberHunt KZ» for managing the process of vulnerability discovery, assessment, and reward |
| Title (RU) | Разработка государственной Bug Bounty-платформы «CyberHunt KZ» для управления процессом обнаружения, оценки и вознаграждения уязвимостей |
| Title (KZ) | Осалдықтарды анықтау, бағалау және сый ақы төлеу процесін басқаруға арналған «CyberHunt KZ» мемлекеттік Bug Bounty-платформасын әзірлеу |
| Author | Zhumagali Yessen (SE-2419): backend, frontend, DevOps, research |
| Supervisor | Myrzakhmetov Almas Bakhytuly, Senior Lecturer |

## 1.2 Problem statement

The number of state information systems, web services, APIs and mobile applications in Kazakhstan keeps growing, and each of them has to be checked for vulnerabilities regularly. Since amendments that took effect in December 2023, independent "white-hat" researchers may legally test authorised systems [R14]. However, the current practice has structural gaps:

* **No single state-operated channel.** The existing programme is run on a private platform that system owners join under contract; according to press reports, the state itself pays nothing for participation and active researchers receive certificates rather than bonuses [R14, R16].
* **Unclear rules and legal guarantees for researchers.** Scope, allowed methods and the moment of consent are not recorded in a way the researcher can later prove (Safe Harbor).
* **Non-transparent assessment and rewards.** Severity is usually assigned with CVSS alone, although studies show that evaluators disagree on CVSS metrics and that CVSS ignores context and real impact [R2, R3]. Researchers cite unfair severity decisions, duplicates and slow payment as major problems [R1].
* **Manual triage and duplicate handling** that does not scale [R4].
* **No control over remediation.** Fix deadlines and retests depend on the goodwill of the object owner, and rewards are sometimes tied to the moment of the fix.

## 1.3 Target users

| User group | Need |
|---|---|
| Security researchers (levels Researcher → Verified → Trusted → Elite) | Legal, clearly scoped testing; confidential reporting; predictable assessment; guaranteed, timely reward |
| Triage operators (platform operator staff) | Efficient intake, duplicate search, consistent severity decisions, payout approval, retest |
| Object owners (government agencies) | Receive validated reports, assign responsible staff, track deadlines, MTTR and repeated weaknesses |
| Appeals committee | Independent review of disputed duplicate / severity / reward decisions |
| Platform administrator | Users, roles, reward matrix, rules versions, audit |

## 1.4 Aim

To design and implement a working prototype of a state bug bounty platform that supports the full vulnerability lifecycle — *found legally → reported safely → assessed independently → paid with a guarantee → fixed by the agency → re-tested by the operator* — and to demonstrate that its multi-factor assessment is more consistent with expert judgement than a CVSS-only baseline.

## 1.5 Objectives

| ID | Objective | Measurable result |
|---|---|---|
| O1 | Analyse the domain: existing platforms, literature, stakeholder needs | Sections 2–4; 3–5 stakeholder interviews; ≥ 12 sources |
| O2 | Specify requirements and design the architecture | Prioritised FR/NFR with acceptance criteria; context, use-case, component, state and data diagrams |
| O3 | Implement the core lifecycle: registration with 2FA, program catalog with Safe Harbor consent, encrypted report intake, workflow state machine, triage, remediation and retest | All *Must* requirements pass their acceptance tests |
| O4 | Implement and evaluate the multi-factor scoring and reward model against a CVSS-only baseline | Agreement with expert labels (weighted Cohen's κ) higher than baseline on a fixed test set |
| O5 | Implement automatic duplicate detection | Recall@5 ≥ 0.8 on a labelled set of report pairs |
| O6 | Secure the platform itself | RBAC matrix tests, encryption at rest, tamper-evident audit log, no High findings in an OWASP ZAP baseline scan |

## 1.6 Expected outcomes

1. A working web prototype (Next.js frontend + NestJS backend + PostgreSQL) with researcher, operator, agency and committee cabinets.
2. A documented, versioned scoring and reward model and an evaluation of it against the CVSS-only baseline.
3. A duplicate-detection component with measured precision/recall.
4. Design documentation, test suite and a reproducible demo dataset.

## 1.7 Scope

| In scope (prototype) | Out of scope (documented as future work) |
|---|---|
| Registration, e-mail/phone confirmation, TOTP 2FA, NDA & Rules of Engagement acceptance, researcher levels | Real KYC via state identity services (mocked adapter only) |
| Program/object catalog, scope, reward matrix, versioned rules, Safe Harbor consent log | Real money transfer (Bounty Wallet is a ledger + mocked payment adapter) |
| Report submission with encrypted fields and attachments | Mobile applications of the platform |
| Workflow state machine (Submitted → … → Closed), triage, duplicate search | Full SIEM integration (event export format only) |
| Multi-factor assessment, automatic reward recommendation, appeals | Legal drafting of real regulations and contracts |
| Remediation tracking, retest, agency dashboard, basic analytics, reputation & leaderboard | Production deployment and certification |
| RBAC, audit log, encryption at rest, rate limiting | |

**Engineering complexity.** The project combines a non-trivial workflow engine with role-dependent transitions, field-level cryptography and key handling, a tamper-evident audit log, a text-similarity service and a scoring model that has to be evaluated empirically — not only CRUD screens.
