# 2. Evidence of relevance

The requirement is 3–5 discussions with user representatives or a substantive agreement with a client. This section separates **what is already verified** from public sources from **what is still an assumption** that the interviews must confirm or reject.

## 2.1 Verified from available data

| # | Finding | Source |
|---|---|---|
| E1 | Legislative amendments allowing legal testing of state and private systems took effect in December 2023; a pilot preceded the law | CABAR.asia, 2024 [R14] |
| E2 | The programme runs on a private platform; owners pay to join and fund rewards; more than 2,500 researchers registered; the state does not pay for participation, researchers receive certificates, not bonuses | [R14] |
| E3 | Rules forbid testing outside the authorised perimeter, early disclosure, DDoS and social engineering; accidentally obtained personal data must be deleted | [R14] |
| E4 | The Ministry of Digital Development publicly presents involving white-hat researchers as part of protecting citizens' personal data | Digital Business, 2024 [R15] |
| E5 | Independent researchers from more than 10 countries found about 50 vulnerabilities in eGov.kz during an earlier programme | Forbes.kz, 2021 [R16] |
| E6 | Researchers worldwide report unfair or inconsistent severity decisions, duplicates and slow responses as main problems | Akgul et al., 2023 [R1] |
| E7 | Evaluators disagree on CVSS metrics; 68 % changed at least one rating when re-asked months later | Wunder et al., 2024 [R2] |

## 2.2 Assumptions to be checked in interviews

| # | Assumption | Who can confirm |
|---|---|---|
| A1 | Researchers would participate more if the reward were guaranteed by a state fund and independent of the fix date | Researchers |
| A2 | A recorded Safe Harbor consent (rules version + timestamp + token) is sufficient for researchers to feel legally protected | Researchers, legal expert |
| A3 | Operators spend a significant share of triage time on duplicates and out-of-scope reports | Operator / CERT staff |
| A4 | Agencies lack visibility of deadlines, MTTR and recurring root causes | Agency IT security staff |
| A5 | An independent appeals committee is acceptable to agencies | Agency, operator |

## 2.3 Interview plan

**Participants (target 3–5):** 1–2 practising bug bounty researchers; 1 information-security specialist of a state body or quasi-state company; 1 SOC/CERT analyst or triage specialist; optionally the supervisor or an industry partner acting as client.

**Questions (30–40 min, semi-structured):**

1. How do you currently report a vulnerability you have found in a state system? What happens next?
2. What gives you (or would give you) confidence that testing is legal?
3. Describe a case of a disputed severity or duplicate decision. How was it resolved?
4. How long do you usually wait for validation and payment? What is acceptable?
5. (Operator) What share of incoming reports are duplicates, out of scope or invalid? How do you find duplicates?
6. (Agency) How do you track deadlines and retests of fixes today? What reports would you need?
7. Which three features of CyberHunt KZ would matter most to you? Which would you never use?

**Ethics:** participants are anonymised (P1…P5), consent is recorded, no vulnerability details are collected.

## 2.4 Interview results

> TODO: fill in after the interviews. For each participant: role, date, format, 3–5 key findings, which
> assumption A1–A5 it confirms or rejects, and which requirement it changes.

| Participant | Role | Date | Key findings | Confirms / rejects | Impact on requirements |
|---|---|---|---|---|---|
| P1 | | | | | |
| P2 | | | | | |
| P3 | | | | | |
