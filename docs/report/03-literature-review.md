# 3. Literature review

## 3.1 Method

Sources were searched in IEEE Xplore, ACM Digital Library, USENIX, Springer LNCS and arXiv with the keywords *bug bounty*, *vulnerability disclosure*, *CVSS*, *vulnerability severity assessment*, *duplicate bug report detection*. Inclusion criteria: peer-reviewed or official standard, directly related to one of the four questions below, priority to 2020–2026; foundational works were kept where needed. Selected: 13 scientific publications, 2 standards/guidelines, 3 sources on the Kazakhstan context.

Review questions:

* **Q1** How do bug bounty programs work and what makes them effective?
* **Q2** What problems do researchers and organisations experience?
* **Q3** How should severity and reward be assessed?
* **Q4** How can duplicate reports be detected automatically?

## 3.2 Critical review

**Q1 — Effectiveness of bug bounty programs.** Maillart et al. [R10] show that within one programme the probability of finding new bugs drops quickly and researchers move to newly launched programmes; competition is driven by fresh scope rather than by reward size alone. Atefi et al. [R5], studying Chromium and Firefox, find that rediscovery (duplicates) is non-negligible, that discoveries cluster early, and that externally reported vulnerabilities differ from those exploited by attackers, so incentives should be aligned with real risk. Walshe and Simpson [R7] analyse programmes on public platforms and discuss the cost-effectiveness of bounties. Laszka et al. [R9] build a taxonomy of the rules of 111 HackerOne programmes and relate rules to programme performance, which supports making scope and rules explicit and machine-readable. *Implication for CyberHunt KZ:* scope, rules and reward ranges are first-class data, rules are versioned, and new programmes are surfaced to researchers.

**Q2 — Problems of the ecosystem.** Akgul et al. [R1] (interviews and survey of bug hunters, USENIX Security 2023) report that unresponsive programmes, disputed severity, duplicates and opaque decisions are among the main pain points. Malladi and Subramanian [R6] summarise practices and issues of bug bounty programmes and give recommendations on scope definition, legal protection and communication. NIST SP 800-216 [R12] recommends that government vulnerability disclosure processes define roles, handling timelines and coordination between the reporting party and the system owner; ISO/IEC 29147 and 30111 [R13] describe disclosure and internal handling. *Implication:* transparent workflow with visible status and deadlines, a one-time appeal reviewed by an independent committee, and a payout that does not depend on the remediation date.

**Q3 — Severity and reward.** CVSS is the de-facto standard, but Spring et al. [R3] argue that it does not account for context and real consequences, and Wunder et al. [R2] empirically show low agreement between evaluators on several CVSS metrics. Allodi and Massacci [R11] show that high CVSS scores are a poor predictor of actual exploitation. Jacobs et al. [R8] propose EPSS, a data-driven probability of exploitation, and explicitly recommend treating severity and threat as separate dimensions rather than multiplying them. *Implication:* the scoring engine keeps the CVSS base score as one input and adds real impact, exploitability, scale and report quality as separate, documented factors; the operator confirms the final band. The model must be evaluated, not only designed — this is objective O4.

**Q4 — Duplicate detection.** Runeson et al. [R17] introduced NLP-based duplicate detection for defect reports. Zhang et al. [R4] benchmark recent techniques and find that, on fair data, simple techniques (e.g. TF-IDF/BM25-style retrieval) are competitive with or better than complex deep-learning tools. Sentence embeddings (Reimers and Gurevych [R18]) are a strong alternative for semantic similarity. *Implication:* start with lexical similarity inside PostgreSQL (pg_trgm / TF-IDF) restricted to the same object and vulnerability type, return top-k candidates to the operator (no automatic rejection), and compare with an embedding-based variant if time allows.

## 3.3 Analysis table

| # | Source | Type, year | Key finding | Used in project for | Limitation |
|---|---|---|---|---|---|
| R1 | Akgul et al. | USENIX Security, 2023 | Hunters' main challenges: unresponsiveness, disputed severity, duplicates | Appeals, transparency, payout guarantee | Mostly Western platforms |
| R2 | Wunder et al. | IEEE S&P, 2024 | Low inter-rater agreement on CVSS metrics | Motivation for multi-factor model; evaluation design | Lab study with selected vulnerabilities |
| R3 | Spring et al. | IEEE Security & Privacy, 2021 | CVSS ignores context and consequences | Real-impact and scale factors | Position paper |
| R4 | Zhang et al. | ACM TOSEM, 2023 | Simple retrieval competitive for duplicate detection | Choice of TF-IDF / pg_trgm baseline | Bug trackers, not security reports |
| R5 | Atefi et al. | ACM WWW, 2023 | Rediscovery non-negligible; incentives should match exploited risk | Duplicate handling; reward by impact | Two browser vendors only |
| R6 | Malladi & Subramanian | IEEE Software, 2020 | Practices, issues and recommendations for BBPs | Scope, legal protection, communication requirements | Practitioner overview |
| R7 | Walshe & Simpson | IEEE IBF workshop, 2020 | Empirical analysis of BBP economics | Reward matrix rationale | Public platform data only |
| R8 | Jacobs et al. (EPSS) | 2019 preprint / Digital Threats, 2021 | Exploitation probability outperforms CVSS for prioritisation; keep severity and threat separate | Exploitability factor design | Requires CVE-level data |
| R9 | Laszka et al. | FC 2018, LNCS 10957 | Taxonomy of programme rules; rules relate to outcomes | Machine-readable scope and versioned rules | 2018 data |
| R10 | Maillart et al. | Journal of Cybersecurity, 2017 | Diminishing returns per programme; researchers move to new programmes | Programme catalog, private programmes | Single platform |
| R11 | Allodi & Massacci | ACM TISSEC, 2014 | CVSS poorly predicts exploitation | Not CVSS-only scoring | Older dataset (foundational) |
| R12 | NIST SP 800-216 | Standard, 2023 | Federal vulnerability disclosure guidelines | Roles, timelines, coordination | US context |
| R13 | ISO/IEC 29147, 30111 | Standards, 2018/2019 | Disclosure and handling processes | Workflow and disclosure policy | General, not bounty-specific |
| R14 | CABAR.asia | Analytical article, 2024 | Kazakhstan white-hat legal framework and current platform | Problem statement, existing system | Journalistic, interview-based |
| R17 | Runeson et al. | ICSE, 2007 | NLP-based duplicate detection | Foundational approach | Older (foundational) |
| R18 | Reimers & Gurevych | EMNLP, 2019 | Sentence-BERT embeddings for semantic similarity | Optional embedding variant | Needs model hosting |
| R19 | Ayala et al. | arXiv preprint, 2024 | Maintainers value points-based incentives and help with severity scoring | Reputation and scoring features | Preprint, open-source context |
| R20 | Votipka et al. | IEEE S&P, 2018 | Hackers and testers find different vulnerabilities through different processes | Justification for crowdsourced testing | Interview study |

## 3.4 Limitations the project takes into account

* Bug bounty literature is dominated by commercial platforms in the US/EU; findings about researcher motivation need local confirmation (Section 2).
* No public dataset of security reports with expert severity labels exists for Kazakhstan; the evaluation therefore uses public CVE/NVD records and a small expert-labelled set (Section 9), which limits generalisation.
* The weights of the multi-factor model are a design decision; they will be fixed and justified before evaluation to avoid tuning on the test set.
