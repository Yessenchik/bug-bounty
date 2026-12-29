# 10. Project management and risks

## 10.1 Tools

* **Repository:** https://github.com/Yessenchik/bug-bounty. `main` is the baseline. Every change goes through a
  branch and a pull request, and is merged only when all CI checks are green.
* **Tasks:** GitHub Issues T1–T42 with acceptance criteria, milestones and a project board. Pull requests link
  their issue. The first backlog is in [Appendix A](appendix-a-backlog.md).
* **Commit convention:** Conventional Commits, for example `feat(programs): public catalog`.

> TODO: YouTrack project link, if the department still requires YouTrack.

## 10.2 Responsibilities

The project has one author, Zhumagali Yessen, who is responsible for all areas: analysis and documents, design,
backend and frontend implementation, DevOps, verification and evaluation.

## 10.3 Milestones

| Milestone | Target | Content |
|---|---|---|
| Approbation period | 24.10.2026 | First version of this report; tag `prob-period-1` |
| M1 — pre-defense-1 | 23.01.2027 | Analysis, requirements, architecture, plans (this report); tag `pre-defense-1` |
| M2 — Core backend | TODO: date | Auth + 2FA, programmes, Safe Harbor, report intake with encryption, state machine, audit log |
| M3 — Core frontend | TODO: date | Researcher and operator cabinets connected to API |
| M4 — Assessment | TODO: date | Scoring model frozen, reward calculation, appeals, duplicate detection |
| M5 — pre-defense-2 | TODO: date per university schedule | End-to-end lifecycle demo; tag `pre-defense-2` |
| M6 — Evaluation | TODO: date | Scoring and duplicate evaluations, load and security tests, usability test |
| M7 — final pre-defense | TODO: date per university schedule | Complete prototype, thesis text; tag `final-pre-defense` |

## 10.4 Risks

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| No access to real state identity and payment services | High | Medium | Adapter interfaces with mocks; documented as limitation |
| Not enough real reports for evaluation | High | High | Public NVD data + synthetic reports; evaluation protocol fixed in advance |
| Expert labels unavailable or inconsistent | Medium | High | Agree with supervisor early; two labellers; report agreement |
| Scope creep (TZ is very large) | High | High | MoSCoW; only *Must* items before pre-defense-2 |
| One developer: no peer review, and illness or overload stops all work | Medium | High | Strict scope (MoSCoW); small pull requests with CI, tests and security scans as the gate; decisions written down as ADRs; regular supervisor review |
| Security weaknesses in the platform itself | Medium | High | Security tests in CI, ZAP scans, dependency audit |
| Difficulty arranging interviews | Medium | Medium | Contact via university, CTF community and supervisor network early |

## 10.5 Dependencies

* Interviews (Section 2) → confirmation of priorities for FR-18 (appeals), FR-15 and FR-16 (payment), FR-19 (remediation).
* Frozen scoring weights (T13) → scoring evaluation (O4).
* Labelled dataset → evaluation of O4 and O5.
* Backend API contract → frontend integration.
