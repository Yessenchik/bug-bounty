# 8. UX / prototype

Key user scenarios to be shown as mockups:

| # | Scenario | Screens |
|---|---|---|
| S1 | Researcher chooses a programme and accepts Safe Harbor | Catalog, programme card with scope and reward ranges, consent dialog |
| S2 | Researcher submits a report and tracks its status | Submission form, "My reports" with status timeline and reward |
| S3 | Operator triages a report | Triage queue, report view with checklist, similar-report panel, score breakdown |
| S4 | Agency handles remediation | Agency dashboard (open Critical/High, deadlines, MTTR), remediation form |
| S5 | Researcher appeals, committee decides | Appeal form, committee decision view |

> TODO (T10): add the mockups for S1–S5 to `docs/prototype` and show them here. Each one needs a one-line
> caption with the scenario and the requirement IDs it covers.

> TODO (T10): link to the interactive prototype (Figma).


API example (for integration with external systems), illustrating the contract style. This endpoint is planned (T18); the endpoints that exist are listed in the [backend README](../../backend/README.md) and in Swagger.

```text
POST /api/reports/{id}/transitions
Authorization: Bearer <operator token>
{ "to": "Validated", "comment": "Reproduced on test account" }

200 OK
{ "id": "…", "state": "Validated", "updatedAt": "2026-11-02T10:15:00Z" }

409 Conflict   – transition not allowed from current state
403 Forbidden  – role not allowed to perform this transition
```
