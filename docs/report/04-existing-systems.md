# 4. Existing system comparison

## 4.1 Systems

| System | Type |
|---|---|
| HackerOne | Global commercial platform, used for public-sector programmes (e.g. "Hack the Pentagon") |
| Bugcrowd | Global commercial platform with managed triage |
| Intigriti | European platform, EU data residency |
| YesWeHack | European platform, used by public sector |
| BugBounty (Kazakhstan) | National private platform used in the current Kazakhstan programme |

## 4.2 Comparison

Legend: ✔ supported · ✖ not supported · ◐ partial / by contract · ? not confirmed from public sources. **Bold** marks claims verified in cited sources; other cells are based on vendors' public product pages.

> TODO: re-check every cell that is not bold against a source, and close the "?" cells, before submission.

| Criterion | HackerOne | Bugcrowd | Intigriti | YesWeHack | BugBounty KZ | **CyberHunt KZ** |
|---|---|---|---|---|---|---|
| C1 Data and operator under Kazakhstan jurisdiction | ✖ | ✖ | ✖ (EU) | ✖ (EU) | **✔** [R14] | ✔ |
| C2 Reward funded by a state fund, independent of fix date | ✖ (owner pays) | ✖ | ✖ | ✖ | **✖ owner-funded; state pays nothing** [R14] | ✔ Bounty Wallet |
| C3 Managed triage | **◐ paid option** [R21] | **✔** [R21] | **✔** [R21] | **✔** [R21] | ? | ✔ operator |
| C4 Private / invite-only programmes | **✔** [R21] | **✔** [R21] | **✔** [R21] | **✔** [R21] | ? | ✔ Trusted+ |
| C5 Recorded Safe Harbor consent (rules version, timestamp, token) | ◐ policy text | ◐ | ◐ | ◐ | ? | ✔ |
| C6 Assessment beyond CVSS with published formula | ✖ | ◐ own taxonomy | ✖ | ✖ | ? | ✔ |
| C7 Independent appeals committee | ✖ (mediation) | ✖ | ✖ | ✖ | ? | ✔ |
| C8 Remediation deadlines, retest and MTTR for owner | ◐ | ◐ | ◐ | ◐ | ? | ✔ |
| C9 Local identity (IIN / national e-ID) | ✖ | ✖ | ✖ | ✖ | ? | ✔ (mock in prototype) |
| C10 Cost model | **platform fee ≈ $20k–200k+/yr** [R21] | quote-based | quote-based | quote-based | **≈ $20k–200k/yr per owner** [R14] | state-funded |

## 4.3 Conclusion

Global platforms are mature in triage and private programmes but keep data and decisions outside Kazakhstan and leave both funding and final decisions to the system owner. The national platform solves jurisdiction but, according to available reports, is owner-funded and gives researchers no state-guaranteed reward. None of the compared systems publishes a multi-factor assessment formula or provides an appeals body independent of the owner. CyberHunt KZ therefore focuses on C2, C5, C6, C7 and C8; it does not try to compete on community size. The "?" cells for the national platform must be closed by requesting information from the operator or by interview (Section 2).
