# SafeSignal — Risk Register

| Field | Value |
|---|---|
| Document | 03 — Risk Register |
| Product | SafeSignal (`safesignal.au`) |
| Version | 0.1 (draft for build) |
| Date | 11 December 2026 |
| Risk owner (all risks) | the maintainer (sole maintainer) |
| Related docs | 01 MVP Requirements, 02 Verification & Governance, 04 Incident Response Playbook |

> This register is a business-analysis and planning document. It is **not legal advice**. Legal points are flagged for review by a qualified Australian lawyer before relying on them, especially before Phase 2 (automated publishing).

## 1. Method

- **Likelihood (L):** Low / Medium / High — qualitative judgement of how likely the risk is within the first 12 months. No statistics are claimed.
- **Impact (I):** Low / Medium / High / Severe — effect on readers, named organisations, the owner or the site.
- **Rating:** combination of L and I (see matrix). **Residual rating** is the expected rating after controls are in place.
- **Owner:** the person accountable for the control. As SafeSignal has a single maintainer, all risks are owned by the maintainer; where a tool or service does the work, it is named under Controls.
- **Review:** monthly for the first three months, then quarterly, and after any incident.

| L \ I | Low | Medium | High | Severe |
|---|---|---|---|---|
| High | Medium | High | High | Critical |
| Medium | Low | Medium | High | High |
| Low | Low | Low | Medium | High |

## 2. Risk summary

| ID | Category | Risk (short) | L | I | Rating | Residual |
|---|---|---|---|---|---|---|
| R-01 | Defamation | Unverified breach claim about a named company published as fact | Medium | Severe | High | Medium |
| R-02 | Defamation | Misattribution, wrong organisation or mixed-up incident | Medium | High | High | Medium |
| R-03 | Defamation | Headline or scam forecast implies fault or fraud by a named organisation | Medium | High | High | Low |
| R-04 | Copyright / scraping | Copying text or data from Tier 3 trackers or media | Medium | High | High | Low |
| R-05 | Copyright / scraping | Breaching a site's robots.txt, terms or rate limits | Low | Medium | Low | Low |
| R-06 | Copyright / scraping | Images, logos or screenshots used without permission | Medium | Medium | Medium | Low |
| R-07 | Privacy | Publishing personal information of affected individuals | Low | Severe | High | Low |
| R-08 | Privacy | Linking to or describing stolen data or leak-site content | Medium | High | High | Low |
| R-09 | Privacy | Collecting reader data (analytics, future "was I affected" search) | Low | High | Medium | Low |
| R-10 | AI hallucination / translation | AI invents or distorts a fact, figure, date or CVE | High | High | High | Medium |
| R-11 | AI hallucination / translation | Translation changes meaning or alters names, CVEs or figures | Medium | Medium | Medium | Low |
| R-12 | AI hallucination / translation | Over-trust in AI scoring leads to wrong auto-publish (Phase 2) | Medium | High | High | Low |
| R-13 | Site security | DDoS or abusive scraping makes the site slow or unavailable | Medium | Medium | Medium | Low |
| R-14 | Site security | Supply-chain compromise (dependency, build tool, CI action) | Low | Severe | High | Medium |
| R-15 | Site security | Credential, token or secret leak (GitHub, Cloudflare, Meta APIs) | Medium | Severe | High | Medium |
| R-16 | Site security | Account takeover (GitHub, Cloudflare, registrar, email, social) | Low | Severe | High | Low |
| R-17 | Site security | Defacement or malicious content injected via a bad deployment | Low | High | Medium | Low |
| R-18 | Site security | Domain or DNS hijack or expiry | Low | Severe | High | Low |
| R-19 | Operational continuity | Single maintainer unavailable (illness, travel, workload) | High | Medium | High | Medium |
| R-20 | Operational continuity | Over-commitment: coverage promises exceed capacity | Medium | Medium | Medium | Low |
| R-21 | Operational continuity | Third-party dependency change (Cloudflare Free limits, Meta API, source feeds) | Medium | Medium | Medium | Medium |
| R-22 | Reputation / trust | SafeSignal is mistaken for an official or professional service | Medium | Medium | Medium | Low |
| R-23 | Reputation / trust | Scam impersonation of SafeSignal (fake accounts or domains) | Medium | Medium | Medium | Medium |

## 3. Detailed register

### 3.1 Defamation (including Australian defamation law)

**Context.** SafeSignal publishes in Australia, where defamation is governed by the uniform Defamation Acts (as amended in recent years). Points relevant to SafeSignal, to be confirmed by a lawyer: publication on the internet is a "publication" in Australia; there is a serious-harm threshold for a claim; defences such as truth (justification), honest opinion, contextual truth, a defence for reporting matters of public interest and fair report of public documents may be available but depend on how the article is written; a concerns notice process applies before proceedings; and many corporations cannot sue (generally only small companies and not-for-profits can), but their directors, employees or other individuals still can. Publishing a **claim by a hacker** as if it were a fact about a named company carries the highest risk because the publisher may be held to the truth of what it repeats. Hong Kong libel law also applies to readers in Hong Kong.

| ID | Cat. | Risk description | L | I | Controls / mitigations | Owner |
|---|---|---|---|---|---|---|
| R-01 | Defamation | An article names a company as breached on the basis of an unverified hacker claim and states or implies it as fact. | Medium | Severe | (1) Verification tags (doc 02) are mandatory; *Hacker claim, unverified* items are written as claims, state that the organisation has not confirmed, and never repeat claimed figures as fact. (2) **Unverified incident naming a company ALWAYS requires the maintainer's manual approval**, in every phase. (3) Never link to leak sites or claims. (4) Default to **not naming** the company if only one weak lead exists. (5) Rapid unpublish and correction process (doc 04, Scenario B). (6) Obtain Australian legal review of the article template and the wording of the *Hacker claim, unverified* tag before launching Phase 2. | the maintainer |
| R-02 | Defamation | Wrong organisation named (similar company names, subsidiaries, third-party provider breaches attributed to the wrong party). | Medium | High | (1) Check legal entity, domain and ABN or equivalent on the organisation's own notice. (2) Name only the organisation the source names, and say if the incident occurred at a third-party provider. (3) Include "last updated" and change log. (4) Fix first, discuss second. | the maintainer |
| R-03 | Defamation | Wording suggests negligence, cover-up or wrongdoing ("failed to protect", "ignored warnings") or the scam forecast implies the organisation is responsible for scams. | Medium | High | (1) Editorial standards: describe the incident, not the organisation's character (doc 02, section 4). (2) Quote and attribute any official finding. (3) Scam forecast describes what scammers may do, not what the organisation did. (4) Review headlines and summary in the approval gate. | the maintainer |

### 3.2 Copyright and scraping compliance

**Context (Step 1 findings, 11 Dec 2026).** Summary of the five Tier 3 trackers: DLLM Hacker has no robots.txt, no Terms page and no feed; IronSights allows crawling of public pages but sits behind a Vercel bot checkpoint (rate limited, HTTP 429 seen on rapid requests) and has an RSS feed only for its blog; Wolf IQ allows crawling and its page invites short quotes with attribution and a link; BLACKBX allows crawling, publishes an Atom feed for its tracker, and its Terms are client engagement terms; CyberTrackerAU allows crawling, has no Terms page, and includes some entries sourced from leak forums. **None of the five states a licence to reuse its data.** Facts are generally not protected by copyright, but the way they are written, selected and arranged can be, and databases may carry contractual or other restrictions. Detailed table: doc 02, section 2.3.

| ID | Cat. | Risk description | L | I | Controls / mitigations | Owner |
|---|---|---|---|---|---|---|
| R-04 | Copyright / scraping | SafeSignal copies or closely paraphrases text, summaries, tables or CSV exports from a Tier 3 tracker or from media articles. | Medium | High | (1) Tier 3 sites are lead and cross-check only. (2) Re-research from Tier 1/Tier 2 and write original text. (3) Do not use CSV exports or copy structure. (4) Only short quotations with attribution. (5) Approval gate includes a "no copied passage" check (FR-07). (6) Credit Wolf IQ where it provided the lead and asks for attribution when quoting. | the maintainer |
| R-05 | Copyright / scraping | Automated access breaches robots.txt, terms or rate limits (IronSights returned HTTP 429 and a bot checkpoint during Step 1 checks). | Low | Medium | (1) No automated bulk collection of Tier 3 sites. (2) Read manually, or poll the BLACKBX Atom feed at a low rate with an identifying user agent. (3) Stop on 429 or any checkpoint; do not work around. (4) Re-check robots.txt and terms before any Phase 2 automation and quarterly. (5) Respond promptly to any site owner who asks SafeSignal to stop. | the maintainer |
| R-06 | Copyright / scraping | Images, logos, screenshots or charts used without permission. | Medium | Medium | (1) Use original SafeSignal graphics only in MVP. (2) No screenshots of third-party pages or of leaked material. (3) Company names in text only (no logos) unless permitted. (4) Record the licence of any asset in `safesignal-ops`. | the maintainer |

### 3.3 Privacy

| ID | Cat. | Risk description | L | I | Controls / mitigations | Owner |
|---|---|---|---|---|---|---|
| R-07 | Privacy | An article reveals personal information about affected people (names, contact details, case details). | Low | Severe | (1) Never publish victims' personal information or sample records. (2) Describe categories of data only (e.g. "names and email addresses"). (3) Approval gate checklist includes a personal-information check. | the maintainer |
| R-08 | Privacy | Page links to or describes stolen data, leak sites or download locations, increasing harm to victims. | Medium | High | (1) Source rules forbid linking to leak sites or claims (doc 02, 2.4). (2) Tier 3 trackers that cite leak forums are lead only. (3) Link checker flags known leak-site domains in pull requests (rules kept in the ops repo). | the maintainer |
| R-09 | Privacy | SafeSignal collects reader data, now through analytics or later through a "was I affected" feature. | Low | High | (1) MVP: Cloudflare Web Analytics only, no cookies, no forms, no database (NFR-02, NFR-03). (2) Phase 2 "was I affected" must be designed without storing user input, and requires a new privacy and security review in this register before build. (3) Publish a short privacy notice. (4) Consider obligations under the Australian Privacy Act 1988 and Hong Kong PDPO before any collection (lawyer to advise). | the maintainer |

### 3.4 AI hallucination and translation inaccuracy

| ID | Cat. | Risk description | L | I | Controls / mitigations | Owner |
|---|---|---|---|---|---|---|
| R-10 | AI hallucination | AI invents or distorts a fact, date, figure, quote, regulator action or CVE detail. | High | High | (1) AI drafts only from approved source text; every claim must have a source link. (2) Human verification of each claim against Tier 1/Tier 2 in Phase A (100% manual). (3) Automated checks: CVE IDs validated against NVD, links must resolve, dates and numbers must appear in a cited source. (4) "AI-assisted" disclosure and a visible corrections process. (5) Error log reviewed monthly. | the maintainer |
| R-11 | Translation | Translation changes meaning, or alters names, CVEs or figures. | Medium | Medium | (1) Rule: CVEs, company names, product names and figures are untranslated (doc 02, 5.5). (2) Automatic diff check of those tokens between EN and translation. (3) The maintainer spot-checks zh-Hant in Phase A. (4) JP/KR labelled "AI translated" until reviewed. (5) Reader link to report a translation error. | the maintainer |
| R-12 | AI governance | Phase 2 score-based auto-publish publishes a wrong or unfair item. | Medium | High | (1) Hard rule: any unverified incident naming a company always needs manual approval. (2) No auto-publish for corrections, tag changes or edited pages. (3) Auto-publish activated only after Phase A review of the error log. (4) Kill switch and daily digest of what was auto-published. (5) Score is tested against previously approved items before use; no threshold is claimed until measured. | the maintainer |

### 3.5 Site security (DDoS, supply chain, credentials)

| ID | Cat. | Risk description | L | I | Controls / mitigations | Owner |
|---|---|---|---|---|---|---|
| R-13 | Site security | DDoS, abusive scraping or traffic spike affects availability or cost. | Medium | Medium | (1) Static site on Cloudflare Pages (served from the edge). (2) Cloudflare WAF managed protections, Security Events and alerts (NFR-06). (3) Under Attack Mode available as a manual switch (Playbook Scenario A). (4) Rate limiting rules within the Free plan's limits. | the maintainer |
| R-14 | Site security | Compromised dependency, build tool or GitHub Action leads to malicious code on the site. | Low | Severe | (1) Keep dependencies minimal; prefer no client-side third-party scripts. (2) Dependabot, secret scanning with push protection, and SAST/linting on every PR (NFR-05). (3) Pin GitHub Actions to commit hashes; least-privilege workflow permissions. (4) Lockfile committed; review dependency updates. (5) Strict CSP limits damage. (6) Branch protection and rollback to last known good Cloudflare Pages deployment (Playbook Scenario D). | the maintainer |
| R-15 | Site security | A token, API key or secret (GitHub, Cloudflare, Meta) leaks into a repo, log or chat. | Medium | Severe | (1) Secrets only in encrypted settings (GitHub/Cloudflare secrets), never in code. (2) Secret scanning and push protection. (3) Scoped, expiring tokens with the minimum permissions. (4) Immediate revoke-and-rotate procedure (Playbook Scenario C). (5) Private ops repo for automation configuration. | the maintainer |
| R-16 | Site security | Account takeover on GitHub, Cloudflare, VentraIP, email or social accounts. | Low | Severe | (1) 2FA on every account (authenticator app) and stored backup codes. (2) Unique strong passwords in a password manager; no password sharing with tools or bots. (3) Separate project email (`safesignalau@gmail.com`) with 2FA. (4) Registrar lock and, where available, DNSSEC. (5) Review GitHub and Cloudflare audit logs periodically. | the maintainer |
| R-17 | Site security | A bad deployment or content injection (including a malicious pull request) changes live content. | Low | High | (1) Branch protection: PR required, status checks required, no force-push, owner approval. (2) Preview deployments reviewed before merge. (3) Rollback to last known good deployment. (4) CSP and security headers limit impact. | the maintainer |
| R-18 | Site security | Domain expiry, DNS misconfiguration or registrar hijack. | Low | Severe | (1) Auto-renew and renewal reminders on `safesignal.au`. (2) Registrar and Cloudflare 2FA. (3) Document DNS records in the ops repo. (4) HSTS and email authentication records (SPF/DKIM/DMARC) once mail forwarding is set. | the maintainer |

### 3.6 Operational continuity

| ID | Cat. | Risk description | L | I | Controls / mitigations | Owner |
|---|---|---|---|---|---|---|
| R-19 | Operational continuity | Single maintainer is unavailable (e.g. illness or other absence) so no one can correct errors or respond to a security event. | High | Medium | (1) The site is static and keeps working without daily attention. (2) Publishing cadence is deliberately modest and can pause without harm. (3) A "paused" banner and Corrections contact stay live. (4) Corrections and takedown alerts go to a monitored mailbox. (5) Document runbooks (doc 04) so recovery steps are quick. (6) Prepare remote access and backup of credentials and recovery codes before any long absence. (7) Decide in advance what to do if unreachable (e.g. unpublish disputed items first). | the maintainer |
| R-20 | Operational continuity | Coverage promises exceed capacity (too many incidents, too many languages). | Medium | Medium | (1) MVP scope is deliberately small (doc 01). (2) Phase 2 features only after the MVP is stable. (3) Prioritise incidents with real impact on AU/HK readers. | the maintainer |
| R-21 | Operational continuity | Third-party change: Cloudflare Free plan limits or terms, Meta API access, source site changes. | Medium | Medium | (1) Static site is portable to another static host. (2) Source code in GitHub; DNS records documented. (3) Social channels are a distribution layer only; the website is the source of truth. (4) Review third-party terms quarterly. | the maintainer |
| R-22 | Reputation / trust | Readers or organisations mistake SafeSignal for an official or professional advice service. | Medium | Medium | (1) About and disclaimer pages state it is an independent, AI-assisted community project, not professional advice. (2) Link to official bodies for help. (3) Never use government logos or imply endorsement. | the maintainer |
| R-23 | Reputation / trust | Scammers impersonate SafeSignal (look-alike domains, fake social accounts, fake "affected" messages). | Medium | Medium | (1) Publish the official domain and handles (`safesignal.au`, `@safesignal.au`) on the About page. (2) State that SafeSignal never asks for passwords, payments or personal details. (3) Report impersonation to the platform and Scamwatch. | the maintainer |

## 4. Risk acceptance

The owner accepts the residual risks listed above on the basis that:
- the site is free, non-commercial and clearly labelled as an experiment;
- the controls marked in the MVP are in place before launch; and
- Phase 2 features that raise risk (auto-publish, "was I affected" search, social automation) are not released until this register is updated and, for legal exposure, reviewed by a qualified Australian lawyer.

## 5. Actions before launch (MVP, before 25 December 2026)

| # | Action | Linked risks |
|---|---|---|
| 1 | Write the Methodology, AI disclosure, Corrections and About pages | R-01, R-10, R-22 |
| 2 | Enable GitHub branch protection, Dependabot, secret scanning and CodeQL/lint workflow | R-14, R-15, R-17 |
| 3 | Set security headers and verify with a header scanner | R-14, R-17 |
| 4 | Enable Cloudflare Web Analytics, WAF managed rules, Security Events notifications | R-13 |
| 5 | Confirm 2FA and recovery codes on all accounts | R-16 |
| 6 | Set registrar lock and renewal reminders | R-18 |
| 7 | Build the CVE/figure/name consistency check for translations | R-11 |
| 8 | Document the pre-travel plan for 25 December 2026 onwards | R-19 |
| 9 | Seek Australian legal review of article templates and tag wording (before Phase 2 at the latest) | R-01, R-03 |
