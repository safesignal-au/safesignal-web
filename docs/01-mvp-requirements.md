# SafeSignal — MVP Requirements Specification

| Field | Value |
|---|---|
| Document | 01 — MVP Requirements |
| Product | SafeSignal (`safesignal.au`) |
| Version | 0.1 (draft for build) |
| Date | 11 December 2026 |
| Author / Product owner | the maintainer |
| Repositories | `safesignal-au/safesignal-web` (public), `safesignal-au/safesignal-ops` (private) |
| Related docs | 02 Verification & Governance, 03 Risk Register, 04 Incident Response Playbook |

## 1. Project overview

SafeSignal is a **free public website** that explains cyber security incidents and scams in plain language. It covers incidents **worldwide**, with a **focus on Australia and Hong Kong**, and is written for a global audience. A Traditional Chinese version ships in the MVP.

SafeSignal is presented honestly as **an independent, AI-assisted community project**. It is not a company, not a government service and not professional security, legal or financial advice. AI tools help with research, drafting and translation; **a human maintainer approves what is published**.

### 1.1 Problem statement
When a breach is announced, ordinary readers get either (a) a corporate notice that says little, or (b) technical coverage that assumes security knowledge. Readers rarely learn *what was taken*, *what scams are likely to follow*, or *what to do in the next hour*.

### 1.2 Goals (MVP)
1. Publish accurate, source-linked incident explainers that a non-technical reader can act on.
2. Give every incident a clear **verification status** so readers can tell confirmed facts from claims.
3. Run as a **static, low-attack-surface** site with a documented security and governance posture.
4. Produce a transparent, reusable build and governance record (these documents) for the repositories.

### 1.3 Non-goals (MVP)
- No user accounts, comments, forms, databases or user-submitted input.
- No automated publishing of unverified incidents.
- No legal, financial or incident-response advice to individuals or organisations.
- No bulk copying of any third-party tracker's content.

### 1.4 Stakeholders and users
| Stakeholder | Interest |
|---|---|
| Public readers (AU, HK, global) | Fast, plain-English understanding and practical next steps |
| Maintainer | Credible, sustainable, safe publishing |
| Named organisations in articles | Fair, accurate, correctable coverage |
| Source publishers (official bodies, media, trackers) | Attribution and respect for their terms |

## 2. Scope

### 2.1 MVP — due before 25 December 2026
- Static website on Cloudflare Pages, domain `safesignal.au` (DNS on Cloudflare).
- Incident article template with two-layer reader view (see 3.4).
- Plain-English breakdown and follow-up scam forecast per incident.
- Tailored 3-step action checklists by leaked data type.
- Bilingual EN + Traditional Chinese (zh-Hant) pages.
- Verification tags and a visible Sources section on every article.
- Methodology, About, AI-disclosure, Corrections and Contact pages.
- Security headers, Cloudflare Web Analytics, Cloudflare WAF and alerting, GitHub security gate.
- Contact via `hello@safesignal.au` (forwarded to `safesignalau@gmail.com`).

### 2.2 Phase 2 — January 2027
- Social automation to the **SafeSignal AU** Facebook Page and Instagram/Threads `@safesignal.au` (official APIs, limited-scope tokens, human approval retained).
- Automated incident scoring to support (not replace) human approval.
- "Was I affected?" search, designed so that no user input is stored and no database is introduced without a new risk assessment.
- Weekly digest.
- Shareable cards.
- Japanese and Korean (labelled "AI translated").

### 2.3 Scope control
Anything that adds user input, storage, authentication or a new third-party script is **out of MVP** and needs a Risk Register update (doc 03) before it is built.

## 3. Key differentiators

| # | Differentiator | What it means in the product |
|---|---|---|
| 1 | **Plain-English incident breakdown + follow-up scam forecast** | Each article explains in everyday language what happened, who is affected, what was taken, and which scams are likely to follow (e.g. phone/SMS impersonation using leaked contact details). |
| 2 | **Tailored 3-step action checklists by leaked data type** | Checklists keyed to the data exposed (e.g. email/password, phone number, driver licence/ID, financial/card, health). Exactly three steps, ordered by urgency. |
| 3 | **Bilingual EN + Traditional Chinese in MVP** | zh-Hant ships in MVP. Japanese and Korean follow in January 2027, labelled "AI translated". CVE IDs, company names, product names and figures are **kept untranslated**. |
| 4 | **Two-layer reader view** | Top layer: a 30-second plain-English summary. Below: collapsible technical layer with CVEs, indicators, timeline and full source list. |

## 4. Functional requirements

Priority uses MoSCoW. Every requirement has Given/When/Then acceptance criteria. IDs are for traceability into backlog items in `safesignal-ops`.

### FR-01 Incident article page (Must)
The site publishes one page per incident using a fixed template.
- **AC-01.1** Given a published incident, when a reader opens its page, then they see title, publish date, last-updated date, verification tag, 30-second summary and a Sources section.
- **AC-01.2** Given an incident page, when the reader scrolls past the summary, then the technical details are available in collapsible sections.
- **AC-01.3** Given an article with no source from Tier 1 or Tier 2 (see doc 02), when the build runs, then the build fails and the article is not published.

### FR-02 Two-layer reader view (Must)
- **AC-02.1** Given an incident page on a 360 px wide screen, when it loads, then the 30-second summary is visible without expanding anything.
- **AC-02.2** Given the technical layer, when the reader activates a section header (tap, click or keyboard Enter/Space), then the section expands and collapses, and its state is exposed to assistive technology (`aria-expanded`).
- **AC-02.3** Given JavaScript is disabled, when the page loads, then all technical sections remain readable (native `details`/`summary` or equivalent).

### FR-03 Follow-up scam forecast (Must)
- **AC-03.1** Given an incident that exposed contact details, when the page renders, then a "Scams to expect next" section lists the likely scam types and one example warning sign for each.
- **AC-03.2** Given an incident where no personal data exposure is confirmed, when the page renders, then the forecast states that no scam wave is expected from this incident and avoids speculation.

### FR-04 Tailored action checklists (Must)
- **AC-04.1** Given an incident with a declared set of leaked data types, when the page renders, then it shows exactly three prioritised action steps for each declared type, de-duplicated across types.
- **AC-04.2** Given a data type with no defined checklist, when the build runs, then the build fails with a message naming the missing type.
- **AC-04.4** Given an incident whose only data type is `not-stated`, when the page renders, then it shows the plain label “Not stated / none confirmed” (「未有確認外洩資料」). That value is not offered in the Information mentioned filter and is not counted in data-type totals. On the self-check page the risk is “Unknown / not confirmed”, with general precautions, not Low.
- **AC-04.3** Given any checklist, when it names an external service, then it links only to an official source (e.g. Australian: ReportCyber, Scamwatch, IDCARE; Hong Kong: Police Anti-Deception Coordination Centre, HKCERT).

### FR-05 Verification tags (Must)
- **AC-05.1** Given any incident page, when it renders, then exactly one of the four tags (Officially Confirmed, Media Reported, *Hacker claim, unverified*, Clarified / False) appears near the title with a one-line definition.
- **AC-05.2** Given an incident tagged *Hacker claim, unverified*, when it renders, then the company is described as the subject of a claim, the page states that the organisation has not confirmed it, and no claim is written as fact.
- **AC-05.3** Given a tag change, when the page is rebuilt, then a dated entry appears in the page's change log.

### FR-06 Bilingual content (Must)
- **AC-06.1** Given a published incident, when the reader switches language between EN and zh-Hant, then they land on the equivalent page, not the home page.
- **AC-06.2** Given a zh-Hant page, when it renders, then CVE IDs, company names, product names and numeric figures are identical to the English page.
- **AC-06.3** Given a translated page, when it renders, then it shows an "AI-assisted translation" notice linking to the AI disclosure page.
- **AC-06.4** Given the `hreflang` markup, when a search engine reads a page, then it finds links to every available language version.

### FR-07 Source attribution (Must)
- **AC-07.1** Given any article, when it renders, then each source shows publisher, title, URL and the date accessed.
- **AC-07.2** Given a source from a Tier 3 tracker, when the article is reviewed, then the tracker is recorded only as the lead, and the Sources section cites a Tier 1 or Tier 2 source for each factual claim.
- **AC-07.3** Given any article, when it is reviewed, then no passage longer than a short quotation is copied from a source.

### FR-08 Static pages: About, Methodology, AI disclosure, Corrections, Contact (Must)
- **AC-08.1** Given any page, when it renders, then the footer links to all five pages.
- **AC-08.2** Given the Corrections page, when a reader wants to report an error, then it explains how to email `hello@safesignal.au` and states the target timeframe for a first reply.
- **AC-08.3** Given the About page, when it renders, then it states that SafeSignal is an independent, AI-assisted community project and is not professional advice.

### FR-09 Incident index and navigation (Must)
- **AC-09.1** Given at least one published incident, when the reader opens the home page, then incidents are listed newest first with date, title and tag.
- **AC-09.2** Given the incident index, when the reader filters by region (AU, HK, Global), then only matching incidents are shown.
- **AC-09.3** Given JavaScript is disabled, when the reader opens the index, then the full list is still readable.

### FR-10 Corrections and takedown handling (Must)
- **AC-10.1** Given a valid correction request, when the owner approves it, then the page is updated, a dated correction note is shown and the change log records it.
- **AC-10.2** Given a request that alleges defamation or asks for removal, when it is received, then Playbook Scenario B (doc 04) is followed and the page may be unpublished first and reviewed second.

### FR-11 Search-engine and sharing metadata (Should)
- **AC-11.1** Given any page, when it renders, then it has a unique title, description, canonical URL and Open Graph/Twitter card metadata.
- **AC-11.2** Given the site, when a crawler requests `/sitemap.xml` and `/robots.txt`, then both exist and list the public pages.

### FR-12 Privacy-friendly analytics (Must)
- **AC-12.1** Given a visitor, when pages load, then traffic is measured only with Cloudflare Web Analytics and no cookies are set.
- **AC-12.2** Given the site, when it is audited, then no other third-party analytics, advertising or tracking script is present.

### FR-13 Editorial content workflow in the repository (Must)
- **AC-13.1** Given a new article file in `safesignal-web`, when a pull request is opened, then automated checks validate required fields (tag, sources, dates, languages, data types).
- **AC-13.2** Given a pull request, when checks pass, then it still cannot merge to the default branch without the maintainer's approval (branch protection).

## 5. Non-functional requirements (mandatory)

| ID | Category | Requirement | Acceptance criteria |
|---|---|---|---|
| NFR-01 | Usability — mobile-first | The UI is designed for phones first and scales up. | Given a 360 px wide viewport, when any page loads, then there is no horizontal scrolling, tap targets are at least 44 px, and body text is readable without zooming. |
| NFR-02 | Analytics | Free, privacy-friendly traffic tracking using Cloudflare Web Analytics. | Given a page view, when it is recorded, then no cookie is set and no personal profile is built. |
| NFR-03 | Architecture | Static site hosted on Cloudflare Pages; **zero database, login or user-input attack surface** in MVP. | Given the production site, when audited, then it serves only static files, has no form, no authentication and no server-side code that accepts user input. |
| NFR-04 | HTTP security headers | Strict headers on every response: Content-Security-Policy, Strict-Transport-Security (HSTS), X-Frame-Options, Referrer-Policy, Permissions-Policy. | Given a response from the live domain, when headers are inspected, then all five are present with restrictive values (e.g. CSP without `unsafe-inline` scripts, X-Frame-Options `DENY`, HSTS with a long max-age, Referrer-Policy `strict-origin-when-cross-origin` or stricter, Permissions-Policy disabling unused features). |
| NFR-05 | Supply-chain security gate | Automated GitHub security gate on every pull request: Dependabot alerts and updates, secret scanning (with push protection), SAST/linting. | Given a pull request, when it is opened, then these checks run and a failing check blocks merge to the default branch. |
| NFR-06 | Edge protection and alerting | Cloudflare WAF managed protections, Security Events monitoring and alert notifications. | Given suspicious traffic, when Cloudflare detects it, then an event is logged in Security Events and a notification is sent to the owner's mailbox. |
| NFR-07 | Accessibility | Content follows WCAG 2.2 AA practices (target). | Given an automated and a manual keyboard check, when run on key templates, then no blocking issues remain. |
| NFR-08 | Performance | Fast on mobile networks. | Given a mid-range phone on a throttled mobile connection, when an article opens, then the 30-second summary is readable quickly; the target budget is recorded in `safesignal-ops` and measured with Lighthouse before launch (no figure is claimed until measured). |
| NFR-09 | Availability and recovery | Ability to roll back to a previous deployment. | Given a bad deployment, when the owner promotes a previous Cloudflare Pages deployment, then the site returns to the earlier version (see Playbook Scenario D). |
| NFR-10 | Privacy | Collect no personal data from readers beyond aggregated analytics. | Given the site, when audited, then no readers' personal data is stored by SafeSignal. |
| NFR-11 | Transparency | AI use is disclosed. | Given any AI-assisted article or translation, when it renders, then the disclosure appears (see doc 02). |

## 6. End-to-end process map

This is a plain process map (flowchart), **not BPMN**.

```mermaid
flowchart TD
    A[1. Lead Discovery<br/>Tier 3 trackers, news feeds, official alerts] --> B{Lead already<br/>confirmed by a<br/>Tier 1 or Tier 2 source?}
    B -- Yes --> D[2. Primary Source Verification<br/>read the official notice or mainstream report]
    B -- No --> C[Hold as lead only<br/>no company named publicly]
    C --> D
    D --> E{Facts verified<br/>and tag assigned?}
    E -- No --> F[Park or discard lead<br/>re-check later]
    E -- Yes --> G[3. Drafting and Translation<br/>AI-assisted EN draft, checklists, zh-Hant]
    G --> H[4. Human Approval / Governance Gate<br/>the maintainer reviews facts, tag, tone, disclosure]
    H --> I{Approved?}
    I -- Changes needed --> G
    I -- No --> F
    I -- Yes --> J[5. Static Build and Security Gate<br/>PR checks: schema, links, SAST, secret scan, dependency scan]
    J --> K{All checks<br/>pass and owner<br/>approves merge?}
    K -- No --> G
    K -- Yes --> L[6. Publish<br/>Cloudflare Pages deployment]
    L --> M[Monitor and correct<br/>Security Events, reader corrections, updates]
    M --> G
```

## 7. Assumptions, constraints and dependencies

- **Constraint:** one maintainer. Designs favour low-maintenance, static solutions.
- **Constraint:** MVP due before 25 December 2026. Phase 2 starts January 2027.
- **Dependency:** DNS and hosting on Cloudflare (Free plan); source control on GitHub; domain registrar VentraIP.
- **Dependency:** official APIs (Meta) for Phase 2 only; no scraping of social platforms.
- **Assumption:** third-party tracker content is used only as a lead (see doc 02, section 2.3).
- **Assumption:** statements in articles are limited to what primary sources say.

## 8. Requirements traceability (summary)

| Differentiator / goal | Requirements |
|---|---|
| 1 Plain-English + scam forecast | FR-01, FR-03 |
| 2 Tailored 3-step checklists | FR-04 |
| 3 Bilingual | FR-06 |
| 4 Two-layer view | FR-02 |
| Accuracy and fairness | FR-05, FR-07, FR-10 |
| Secure by design | NFR-03, NFR-04, NFR-05, NFR-06 |
| Privacy | FR-12, NFR-02, NFR-10 |

## 9. Open items for the owner
1. Confirm the target first-reply time stated on the Corrections page (suggested: a few business days; commit only to what can be met).
2. Choose the Traditional Chinese style (Hong Kong written Chinese vs. Taiwan) for headings.
3. Decide the Lighthouse targets once the first template is built; record them in `safesignal-ops`.
