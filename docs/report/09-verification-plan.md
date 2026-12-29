# 9. Verification and evaluation plan

## 9.1 Testing

| Level | Tool | What is checked | Linked requirements |
|---|---|---|---|
| Unit | Vitest | Scoring engine (determinism, bounds, monotonicity), CVSS calculator against official reference vectors, reward within band | FR-13, FR-14 |
| Unit | Vitest | State machine: every allowed transition succeeds, every other transition is rejected | FR-08 |
| Integration / e2e (API) | Vitest + Supertest, test PostgreSQL | Full lifecycle Submitted → Closed; appeals; payout independent of remediation | FR-07–FR-20 |
| Access control | Generated role × endpoint matrix | 403 for all forbidden combinations; researcher isolation | NFR-01, FR-21 |
| Security | OWASP ZAP baseline scan, `npm audit`, secret scanning | No High findings, no committed secrets | NFR-02, NFR-04 |
| Crypto & audit | Custom tests | No plaintext in DB dump; tampering with audit log detected | NFR-02, NFR-03 |
| Performance | k6 | p95 ≤ 500 ms at 50 virtual users | NFR-06 |
| Usability | 5 participants, task-based | Task success ≥ 80 %, SUS score ≥ 68 | NFR-08 |
| UI e2e | Playwright | Main scenarios S1–S5 | FR-05, FR-06, FR-07, FR-18, FR-19 |

## 9.2 Evaluation of the scoring model (objective O4)

* **Baseline:** CVSS-only banding (CVSS 3.1 qualitative ratings mapped to bands).
* **Dataset:** a stratified sample of public vulnerability descriptions (NVD) across vulnerability types plus a small set of anonymised, synthetic platform-style reports. Rules for deriving impact, scale and exploitability from record fields are written down **before** running the evaluation.
* **Ground truth:** independent band labels by at least two security experts (e.g. supervisor and an industry specialist); inter-rater agreement reported.
* **Metrics:** weighted Cohen's κ between model band and expert band; share of exact band matches; mean absolute band distance; determinism check (repeated runs identical).
* **Success criterion:** multi-factor κ is higher than the CVSS-only κ on the same data. If not, this is reported honestly with an analysis of factors.
* **Conditions:** frozen weights (model version recorded), fixed commit hash, reproducible script `benchmark` in the repository.

## 9.3 Evaluation of duplicate detection (objective O5)

* **Dataset:** labelled pairs (duplicate / not duplicate) built from paraphrased versions of the same issue and from different issues on the same object.
* **Baseline:** manual search by title keyword (what an operator does without the tool).
* **Metrics:** Recall@5, Precision@5, MRR; time to identify a duplicate in a small operator study.
* **Target:** Recall@5 ≥ 0.8.

## 9.4 Process metrics shown in the demo

Mean time to triage, share of valid/duplicate/out-of-scope reports, mean time to remediate (MTTR) and time from acceptance to payout — computed on the demo dataset to show that the analytics work end-to-end.

> TODO (T11): approval of this section by the supervisor.
