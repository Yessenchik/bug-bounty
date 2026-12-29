# Appendix A — Initial backlog

The first 20 tasks of the project, planned in October 2026 as DIP-1 to DIP-20. They are now GitHub issues T1 to T20,
and T21 to T42 were added later. The current state is in
[GitHub Issues](https://github.com/Yessenchik/bug-bounty/issues). All tasks belong to Zhumagali Yessen.

| ID | Task | Priority | Acceptance criteria |
|---|---|---|---|
| T1 | Complete README (problem, users, author, supervisor, scope, stack, links, setup) | Critical | All README items from the requirements present |
| T2 | Repository structure: `docs/`, `docs/diagrams/`, `tests/`, `.env.example`, full `.gitignore` | Critical | Structure in `main`; no secrets |
| T3 | Project proposal & scope (Section 1) | Critical | Reviewed by supervisor |
| T4 | Literature review (Section 3) | Critical | ≥ 12 sources, ≥ 8 scientific, analysis table |
| T5 | Architecture diagrams (Section 7) | Critical | Sources + exports in `docs/diagrams` |
| T6 | Existing system comparison; close "?" cells | Major | 5 systems × 10 criteria, sources cited |
| T7 | Technology comparison | Major | 3+ decisions × 2–3 alternatives |
| T8 | Requirements & acceptance criteria | Critical | Every *Must* has verifiable criteria |
| T9 | Interviews with 3–5 stakeholders | Critical | Notes and findings table in Section 2 |
| T10 | Mockups for scenarios S1–S5 | Critical | Figma link + exports in `docs/prototype` |
| T11 | Verification & evaluation plan | Major | Section 9 approved by supervisor |
| T12 | Database schema & migrations | Major | Migrations run on clean DB; ER diagram matches |
| T13 | Fix and justify scoring weights and reward matrix | Major | Documented rationale; frozen version |
| T14 | Auth: registration, confirmation, TOTP 2FA, RBAC guards | Major | FR-01–FR-03, NFR-01 tests pass |
| T15 | Auth UI: registration, login with 2FA | Major | Works against the T14 API |
| T16 | Programs, scope, Safe Harbor consent API | Major | FR-05, FR-06 tests pass |
| T17 | Program catalog & programme page UI | Major | FR-05, FR-06 visible end-to-end |
| T18 | Report intake with encryption + state machine + audit log | Major | FR-07, FR-08, NFR-02, NFR-03 tests pass |
| T19 | Report form and "My reports" UI | Major | S2 works end-to-end |
| T20 | Tag `pre-defense-1` and submission summary | Critical | Tag on reviewed `main` |
