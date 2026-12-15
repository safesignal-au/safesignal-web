# SafeSignal — Verification and Governance

| Field | Value |
|---|---|
| Document | 02 — Verification and Governance |
| Product | SafeSignal (`safesignal.au`) |
| Version | 0.1 (draft for build) |
| Date | 11 December 2026 |
| Owner / approver | the maintainer |
| Related docs | 01 MVP Requirements, 03 Risk Register, 04 Incident Response Playbook |

## 1. Purpose

This document defines how SafeSignal decides what is true enough to publish, how it labels uncertainty, and how AI is controlled. SafeSignal is an **independent, AI-assisted community project**: AI drafts and translates, but a human is accountable for every published statement. Incidents can be listed from anywhere in the world. Australia and Hong Kong are the focus, and the same source rules apply everywhere.

## 2. Source hierarchy

### 2.1 Tier 1 — Official (primary)
Used to establish facts. Preferred whenever available.
- **Australia:** Australian Cyber Security Centre (ACSC, cyber.gov.au), Office of the Australian Information Commissioner (OAIC, including Notifiable Data Breaches reporting), Scamwatch (ACCC), Essential Eight guidance (ACSC), ASX announcements and company/regulator notices.
- **Hong Kong:** HKCERT, Office of the Privacy Commissioner for Personal Data (PCPD), Hong Kong Police (Anti-Deception Coordination Centre).
- **Global/vulnerability data:** CISA Known Exploited Vulnerabilities (KEV) catalogue, EPSS (FIRST), NVD (NIST), vendor security advisories.
- **The affected organisation's own statement** (website notice, customer email, regulatory filing).

### 2.2 Tier 2 — Mainstream media
Used to corroborate, add context and report events before an official notice exists. Examples: ABC News, The Guardian, national and metro newspapers, established technology/security outlets (e.g. iTnews, Cyber Daily), and major Hong Kong outlets. Tier 2 reports should name the organisation and cite a source of their own.

### 2.3 Tier 3 — Lead / cross-check trackers
Used **only** for lead discovery and cross-checking. SafeSignal **never copies their text, structure or data**, never republishes their entries, and never treats them as the sole basis for a statement. Every fact in a SafeSignal article must trace to Tier 1 or Tier 2.

Compliance check performed 11 December 2026 (read-only: robots.txt, About/Methodology/Terms pages, feed discovery; no bulk collection):

| Tracker | robots.txt | Terms / methodology / disclaimer notes | Feed | SafeSignal usage verdict |
|---|---|---|---|---|
| **DLLM Hacker** (dllmhacker.com) — Hong Kong, Traditional Chinese, global incidents and scams | None (`/robots.txt` returns 404, so no rules are declared) | No Terms or About page found (`/about` 404). Page has a "收錄與分類方法" (inclusion and classification method) section, a general disclaimer (information only; not investment, legal or insurance advice) and a CSV export button. No reuse licence is stated. | No RSS/Atom/JSON feed found | **Manual reading only.** No stated permission to reuse; do not scrape or use the CSV export for republication. Lead and cross-check use only. |
| **IronSights** (ironsights.com.au/australian-data-breach-tracker) — Australian tracker run by a Sydney incident-response company | Allow all; disallows only admin/app paths (`/api/`, `/studio`, `/secure`, `/login`, `/account`, `/dashboard`, `/admin`, `/auth` and a few similar). No crawl-delay. Site sits behind a Vercel security checkpoint and returned HTTP 429 to rapid requests. | Tracker page says it is compiled from public reporting, best-effort, general information only, links each entry to its source, labels attacker claims as "claimed", and invites correction or removal requests. No reuse or licence terms stated. | RSS exists at `/feed.xml` for the **Insights blog only**; the tracker itself has no feed | **Manual reading only, low frequency.** Do not automate against the tracker page (rate limiting and bot checkpoint). Use its cited primary sources, not its text. |
| **Wolf IQ** (wolfiq.com.au/australian-data-breaches) — Australian tracker run by a web agency | Allow all; disallows `/cdn-cgi/`. Declares Content-Signal `ai-train=yes, search=yes, ai-input=yes` and names AI crawlers as allowed. No crawl-delay. Sitemap index published. | Tracker page states: "You're welcome to quote this tracker with a link back to this page. Please attribute Wolf IQ." It lists only organisation-confirmed breaches with the source relied upon, includes a methodology section, and has a corrections/removal process (email, targets of 2 and 5 business days). The site Terms (terms.wolfiq.com.au) are the agency's **client service terms**; they do not grant or restrict reuse of tracker data, and nothing in them on scraping was found. | No feed (`/feed`, `/rss.xml` 404) | **Most permissive.** Short quotes with attribution and link are allowed by the page. SafeSignal still does not copy text; it cites the primary source and may credit Wolf IQ when it was the lead. |
| **BLACKBX** (blackbx.com.au/breaches/) — Australian tracker run by an IT/cyber services company | Allow all (`User-agent: *` `Allow: /`); named AI crawlers allowed. No crawl-delay. Sitemap published. Client portal on a separate host. | The Terms page is a **client "Terms of Engagement"**; it does not address reuse of tracker content. Entries describe what the organisation said, what news adds and what is unknown, with sources linked. `llms.txt` describes the tracker and gives a corrections contact. | **Atom feed exists:** `/breaches/feed.xml` (the page also links a blog feed at `/blog/feed.xml`, not tested) | **Feed may be read for lead discovery** at a low polling rate (e.g. no more than a few times per day). Do not republish entry text; follow its links to primary sources. |
| **CyberTrackerAU** (cybertrackerau.com) — Australian tracker | Allow all; sitemap published (large). No crawl-delay. | No Terms or Privacy page found (`/terms`, `/privacy` 404). About page: independent site, publishes information already in the public domain, invites correction requests. Lists "threat intelligence feeds" among its sources and the incident list cites some **leak-forum sources**, and includes a "Show unverified" toggle. Has a CSV export button. No reuse licence stated. | No feed found | **Manual reading only, lead only.** Do not use its CSV export. Be extra cautious: some entries rest on threat-actor forum posts, so they remain unverified until a Tier 1 or Tier 2 source confirms. |

**Rules that follow from the check**
1. No automated bulk collection from any Tier 3 site. Reading is manual, or via a published feed at a low rate (BLACKBX Atom feed).
2. Never copy text, tables, summaries or CSV exports. Re-research from the primary source and write in SafeSignal's own words.
3. Respect `robots.txt`, any bot checkpoint and any HTTP 429. If blocked, stop; do not work around it.
4. Credit a tracker only when it genuinely supplied the lead and attribution is helpful (Wolf IQ explicitly asks for attribution when quoting).
5. Re-check each site's robots.txt and terms before Phase 2 automation and then every quarter. These findings are a point-in-time record (11 Dec 2026), not legal advice.

### 2.4 Source rules
- Each factual claim should be supported by at least one Tier 1 source, or at least two independent Tier 2 sources.
- Prefer the most recent official statement; record the "accessed on" date.
- Never rely on social media posts, leak forums or threat-actor channels as the basis for a factual statement. They may be a lead only.
- Never publish or link to stolen data, download links or leak-site pages.
- Do not name individual victims.

### 2.5 Where a scam pattern is reported

A country in a pattern's `whereCommon` list is allowed only when the page body, in both languages, names that country's own local version: a brand, agency or service named in that country's official source, with the source cited. A category total, or a general statistics page that does not describe the local version, is not enough. If the source has no such sentence, omit the country. Do not open a new pattern in the same change only because another country names a different service.

## 3. Verification tags

Every incident page carries exactly one tag. The tag is set by the human approver.

| Tag | Meaning | Minimum evidence | Writing rules |
|---|---|---|---|
| **Officially Confirmed** | The affected organisation or a competent authority has confirmed the incident. | Tier 1 source (organisation's notice, regulator, ACSC/OAIC/PCPD/HKCERT or similar). | State confirmed facts as facts; state clearly what is not yet known. |
| **Media Reported** | Credible media report the incident; the organisation has not (yet) confirmed details. | At least one Tier 2 report that cites its own sources (two independent reports preferred). | Attribute each statement ("X reports that…"). Do not present as established fact. |
| **Hacker claim, unverified** | A threat actor or leak-site claims responsibility; no confirmation from the organisation or an authority. | A lead only. | **Always requires the maintainer's manual approval.** Describe as "claimed"; say the organisation has not confirmed; do not repeat the actor's numbers as fact; do not link to the claim. |
| **Clarified / False** | The organisation or an authority has denied, corrected or shown the claim to be wrong, or the incident was different from first reported. | Tier 1 statement or strong Tier 2 reporting. | Keep the page (do not silently delete); show what was claimed, what was found, and the date of the clarification. |

**Tag changes** are logged on the page with a date. A tag may move up (e.g. Media Reported → Officially Confirmed) or to Clarified / False as new evidence appears.

## 4. Editorial standards
1. Accuracy over speed. SafeSignal does not need to be first.
2. Describe the incident, not the organisation's character. Avoid words that imply fault or negligence unless an official finding is quoted and attributed.
3. Use plain English, short sentences, and define jargon once.
4. Separate **what is known**, **what is claimed**, and **what is unknown**.
5. Do not speculate on cause, attacker identity or numbers beyond the sources.
6. Show "last updated" and a change log.
7. Corrections are visible and dated. Fix first, discuss second.

## 5. AI governance and human-in-the-loop

### 5.1 Where AI may be used
| Task | AI allowed? | Human check |
|---|---|---|
| Finding and summarising leads | Yes | the maintainer checks that the lead is real and the source is primary |
| Drafting English article from verified facts | Yes | the maintainer reviews every claim against sources |
| Drafting checklists and scam forecast | Yes, from approved templates | the maintainer reviews |
| Translating to Traditional Chinese (and JP/KR from Jan 2027) | Yes | Spot check of names, numbers and CVEs (kept untranslated); see 5.5 |
| Choosing the verification tag | AI may propose | the maintainer sets the tag |
| Publishing | Not in the first 2–4 weeks; limited later (see 5.2) | Owner approval gate |

### 5.2 Approval phases
**Phase A — 100% manual approval (first 2–4 weeks after launch).** Every article, translation, correction and tag needs the maintainer's explicit approval. The phase ends only when the maintainer decides, after reviewing the error log and corrections made.

**Phase B — score-based auto-publish (from Phase 2, January 2027 at the earliest).** An automated score may allow low-risk items to publish without a manual read-through. The scoring rules are drafted in `safesignal-ops` and reviewed by the maintainer before activation. Suggested inputs: source tier, number of independent sources, whether the organisation confirmed, template completeness and link checks. No numeric threshold is fixed until it has been tested against real, previously approved items.

**Hard rules that override any score (always in force):**
1. **Any unverified incident that names a company ALWAYS requires the maintainer's manual approval.** This includes every item tagged *Hacker claim, unverified*, and any *Media Reported* item with a single Tier 2 source.
2. Auto-publish is never allowed for corrections, takedown responses or tag changes to *Clarified / False*.
3. Auto-publish is never allowed for a page that has changed since it was last approved.
4. If any check fails or is missing, the item falls back to manual approval.
5. The maintainer can pause all automation at any time, and an unpublish is always possible (see doc 04, Scenario B).

### 5.3 Transparency and disclosure rules
- The About page and every footer state that SafeSignal is an **independent, AI-assisted community project**.
- Articles drafted with AI assistance carry a short "AI-assisted, human-approved" label with a link to the AI disclosure page.
- Translations carry an **"AI translated"** label. Japanese and Korean pages (from January 2027) are labelled "AI translated" until a qualified human reviewer has checked them.
- The AI disclosure page explains: what AI does, what a human does, the source rules, how to report an error, and that content is not professional advice.
- Social posts (Phase 2) carry the same disclosure in profile text, and automation posts only what is already approved on the site.
- SafeSignal does not present AI output as an expert opinion or as an official source.

### 5.4 Prompt, tool and data hygiene
- Do not paste private or non-public information into AI tools. Only public source text is used.
- Keep prompts and checklists in `safesignal-ops` (private) under version control.
- Secrets, API tokens and credentials are never put in prompts, public repositories or articles.
- Record which tool produced which draft (date, tool, version if known) in the ops repo so AI use can be audited.

### 5.5 Translation rules
- Keep **CVE identifiers, company names, product names, regulator names, URLs and figures untranslated** (copy exactly).
- Translate meaning, not word-for-word; keep sentences short.
- Run an automatic check that every CVE ID, number and company name in the translation matches the English source.
- The maintainer spot-checks the Traditional Chinese for tone and accuracy before publishing during Phase A.

## 6. Quality control and metrics

Metrics are for management only. No target figure is stated here until real data exists.
- Count of corrections issued, by cause (source error, AI error, translation error, new information).
- Count of articles unpublished or tag-changed.
- Time from first report of a correction request to published fix.
- Proportion of articles with at least one Tier 1 source.

Review monthly; adjust the approval phase and checklists according to what the record shows.

## 7. Roles and responsibilities (RACI-style)
| Activity | the maintainer | AI tools | Notes |
|---|---|---|---|
| Source selection and verification | Accountable and responsible | Assists | the maintainer makes the final call |
| Drafting | Accountable | Responsible (first draft) | |
| Verification tag | Accountable and responsible | Proposes | |
| Translation | Accountable | Responsible (first draft) | Spot check by the maintainer |
| Publishing | Accountable and responsible | None in Phase A | |
| Corrections / takedowns | Accountable and responsible | Assists with drafts | See doc 04 Scenario B |
| Security operations | Accountable and responsible | Assists with analysis | See doc 04 |

## 8. Review cycle
Review this document monthly for the first three months, then quarterly, and after any serious incident or correction.
