# SafeSignal — Incident Response Playbook

| Field | Value |
|---|---|
| Document | 04 — Incident Response Playbook |
| Product | SafeSignal (`safesignal.au`) |
| Version | 0.1 (draft for build) |
| Date | 11 December 2026 |
| Incident commander | the maintainer (sole maintainer) |
| Related docs | 01 MVP Requirements, 02 Verification & Governance, 03 Risk Register |

> Menu names in Cloudflare and GitHub change from time to time. Treat the paths below as a guide and confirm them in the dashboard during the pre-launch rehearsal (section 9).

## 1. Environment this playbook covers

| Component | Detail |
|---|---|
| Domain | `safesignal.au` (registrar: VentraIP; DNS and proxy: Cloudflare Free) |
| Hosting | Cloudflare Pages (static site, no database, no login, no user input) |
| Public repo | `safesignal-au/safesignal-web` (site source; deployed to Cloudflare Pages) |
| Private repo | `safesignal-au/safesignal-ops` (prompts, scoring rules, runbooks, configuration notes; no secrets in files) |
| Contact | `hello@safesignal.au` (forwarded to `safesignalau@gmail.com`) |
| Analytics / edge | Cloudflare Web Analytics, WAF managed protections, Security Events, notifications |
| Social (Phase 2) | Facebook Page "SafeSignal AU", Instagram and Threads `@safesignal.au` |

## 2. Roles, severity and ground rules

**Roles.** The maintainer is incident commander, investigator and approver. AI tools may help analyse logs or draft messages, but they never hold credentials needed to change production during an incident.

**Severity levels**
| Level | Meaning | Examples | Target first action |
|---|---|---|---|
| SEV1 | Active harm or loss of control | Malicious code live on the site; token or account compromise; serious defamation/takedown complaint about a named organisation or person | Contain immediately (minutes, as soon as seen) |
| SEV2 | Significant degradation or disputed content | DDoS making the site unavailable; credible correction request on a published fact | Contain the same day |
| SEV3 | Minor issue | Typo, broken link, minor traffic spike | Fix in normal workflow |

**Ground rules**
1. **Contain first, investigate second.** For disputed or harmful content, unpublish first and review second.
2. Keep an incident log (timestamped notes) in `safesignal-ops` from the start.
3. Do not delete evidence: keep screenshots, logs, emails and commit history.
4. Never share credentials in chat, email or AI prompts.
5. Be honest in public statements: say what happened and what was done; avoid speculation.
6. Not legal advice. For legal threats, get qualified advice before sending detailed replies.

**Contact and escalation list (to fill in before launch, held in `safesignal-ops`):** Cloudflare support/status, GitHub support/status, VentraIP support, Meta Business support, an Australian defamation/media lawyer (to be chosen), and a trusted backup person who can reach the maintainer.

## 3. Common first five minutes (all scenarios)

1. Note the time and how the issue was found (alert, email, report).
2. Decide the severity (section 2).
3. Open the incident log and record what you see.
4. Apply the **first containment action** listed for the scenario.
5. Check the site from a phone on mobile data (not only from your own network) to see what the public sees.

---

## 4. Scenario A — DDoS, abnormal scraping or traffic spike

**Triggers:** Cloudflare notification, Web Analytics shows an unusual jump, site slow or returning errors, or a Cloudflare Pages usage warning.

### Detect
- Cloudflare dashboard → the `safesignal.au` zone → **Security → Events** (or Analytics & Logs). Look at: top source countries, ASNs, user agents, paths requested, and which rule fired.
- Compare with Web Analytics: genuine readers vs. requests.
- Decide: **genuine surge** (a big incident is trending) vs. **attack/abuse**. A genuine surge needs no blocking.

### Contain
1. **Enable Under Attack Mode:** Cloudflare overview → **Quick Actions → Under Attack Mode** (or **Security → Settings → Security Level → I'm Under Attack**). Visitors see a short browser check before reaching the site.
2. If abuse comes from a clear pattern, add a **WAF custom rule** (Security → WAF → Custom rules) to **Block** or **Managed Challenge** by ASN, country, user agent or path. Prefer Managed Challenge over Block for anything that may include real readers.
3. For abusive scraping, add a **rate limiting rule** if available on the plan, or a challenge on high-volume paths. Make sure `robots.txt` and the sitemap stay reachable.
4. Do **not** block Cloudflare, Google or other legitimate crawlers by mistake; check the verified bots setting.

### Eradicate and recover
- Keep Under Attack Mode on until Security Events show the abnormal traffic has stopped (check over a few hours rather than minutes).
- Turn it off: set Security Level back to the normal level; confirm the site loads normally and WAF rules are still logging.
- Review rules created in the emergency: keep useful ones, remove broad ones.

### Communicate
- If the site was unavailable for a noticeable time, add a short, factual note on the home page or the social channels (Phase 2): what happened and that readers' data is not affected (SafeSignal stores none).

### Post-incident
- Record start/end time, rule changes and what worked in the log.
- Update the Risk Register (R-13) if the likelihood or controls change.
- Consider tightening caching and rate limits.

**Notes for Cloudflare Free plan:** available features can change; confirm in the pre-launch rehearsal which WAF rules and rate-limit rules the Free plan allows.

---

## 5. Scenario B — Inaccurate or disputed article; defamation or takedown request

**Triggers:** an email to `hello@safesignal.au` or a social message from an organisation, individual or lawyer (a "concerns notice", takedown demand, or correction request); a reader reports an error; a source retracts or changes its report; the maintainer notices an error.

### Triage (first hour)
1. **Acknowledge receipt** with a short, neutral message ("We have received your message and are reviewing the article. We take accuracy seriously."). Do not admit liability or argue.
2. Record: who, which URL, what is disputed, the deadline given, and the date/time received.
3. Classify:
   - **B1 Simple error** (typo, wrong date/figure, wrong tag) → correct.
   - **B2 Disputed fact or fairness** (organisation says it is wrong or unfair) → review sources, likely correction.
   - **B3 Legal threat or concerns notice, or allegation of defamation** → SEV1: unpublish first, then seek advice.

### Contain (rapid unpublish / correction workflow)
- **B3 or any serious doubt about accuracy: unpublish immediately**, then review. Unpublishing is reversible; continued publication may not be.
- How to unpublish the page (usual path):
  1. In `safesignal-web` create a branch that removes the page or sets it to "draft/unpublished" in its front matter (and removes it from the index, sitemap and translations).
  2. Open a PR; expedited approval by the maintainer; merge; Cloudflare Pages deploys.
  3. Confirm the URL no longer serves the article (it should return a simple "removed for review" or 404 page) and that all language versions are removed.
- **If the site must be fixed faster than the PR flow:** in Cloudflare → **Workers & Pages → safesignal-web → Deployments**, **roll back** (promote) the last deployment that did not contain the disputed page. Then fix the repo so the next build does not bring it back.
- Cloudflare cache: purge the affected URLs (Caching → Configuration → Purge Cache → Custom purge) if the old page still appears.
- Social posts (Phase 2): delete or edit posts that link to or repeat the disputed content.
- Search engines: request removal from search results if the page needs to disappear quickly (e.g. via the search engine's URL removal tool, if you have verified the site).

### Investigate
- Re-read each cited source. Compare each sentence of the article with the source. Check the tag against doc 02 evidence rules.
- Check the incident log for how the item was approved (who/what drafted, which AI tool, which checks).
- Check whether the information was copied or paraphrased too closely from a tracker (doc 02, section 2.3).

### Resolve
- **Correct and republish** when the facts are fixed: add a dated correction note, update the tag if needed (e.g. *Clarified / False*), update "last updated" and change log, and refresh the translations.
- **Leave unpublished** if the item cannot be supported by Tier 1 or Tier 2 sources.
- Reply to the complainant with a short, factual description of what was changed. For B3, get legal advice before responding in detail and respect any statutory timeframes in a concerns notice.

### Post-incident
- Add to the error log with root cause (source error, AI error, translation error, editorial judgement).
- Adjust checklists, prompts or approval rules; update the Risk Register (R-01 to R-03, R-10, R-11).
- If the same cause appears twice, tighten Phase A requirements (pause score-based auto-publish).

**Target response times** are recorded in the Corrections page; set only targets that can be met while the maintainer is away.

---

## 6. Scenario C — Suspected API key, token or GitHub secret leak

**Triggers:** GitHub secret scanning alert or push protection event; a provider (e.g. Cloudflare, Meta) emails that a key was exposed; a token found in a commit, log, screenshot or chat; unexpected activity (posts, deployments, DNS changes) you did not make.

### Contain (do these in order, within minutes)
1. **Revoke the exposed credential at the provider first**, before cleaning the repository:
   - **GitHub personal access token / fine-grained token:** GitHub → Settings → Developer settings → Personal access tokens → delete/revoke.
   - **GitHub Actions / repository secrets:** repository or organisation → Settings → Secrets and variables → delete the secret and create a new one.
   - **Cloudflare API token:** Cloudflare → My Profile → API Tokens → Roll or Delete. If a Global API Key was ever used, roll it too.
   - **Meta (Facebook / Instagram / Threads) tokens (Phase 2):** Meta developer app → revoke/reset the app secret and tokens; remove the app's access from the Page if needed.
   - **Email or other service credentials:** change the password and sign out all sessions.
2. If an account (not only a token) might be accessed by someone else, change the password, rotate 2FA (new authenticator and fresh recovery codes), and sign out all sessions.
3. Pause automation (Phase 2): disable scheduled workflows and posting jobs until new credentials are in place.

### Investigate
- GitHub: review the **repository Security tab (secret scanning alerts)**, commit history and the **organisation Audit log** (Settings → Audit log) for tokens created, repo visibility changes, secret changes, member changes, workflow changes and unusual pushes.
- Check **Actions runs** for unknown workflows or changed workflow files.
- Cloudflare: **Manage Account → Audit Log** for API token use, DNS, Pages and WAF changes; check Pages deployments list for deployments you did not trigger.
- Meta: review recent posts and the Page's activity/roles.
- Decide the scope: was the secret in a public repo (assume it was seen by others within minutes) or only a private repo?

### Eradicate
- Remove the secret from the repository history only after revoking it (e.g. with a history-rewrite tool); note that revoking is the real fix because public copies and forks may remain.
- Replace the secret with a new one with **minimum scopes and an expiry date**, stored only in encrypted secret storage.
- Check dependencies and workflows that used the secret; confirm no malicious change remains (compare with last known good commit).
- Review GitHub **push protection** and secret scanning settings so the same pattern is blocked next time.

### Recover and communicate
- Re-enable automation with the new credentials; test with a non-public action first.
- If unauthorised content was posted or deployed, follow Scenario B (unpublish/correct) or Scenario D (rollback).
- If personal data of anyone could be involved (SafeSignal stores none by design), assess legal notification obligations.

### Post-incident
- Record how the secret got there (wrong file, log output, copy/paste, screenshot) and fix the cause.
- Update the Risk Register (R-15, R-16). Keep a short written lesson in `safesignal-ops`.

---

## 7. Scenario D — Compromised dependency or bad deployment

**Triggers:** Dependabot or security advisory about a dependency in use; CI/SAST failure after an update; site shows unexpected content, scripts, redirects or errors after a deployment; Cloudflare/GitHub notice about a compromised package or action; CSP violation reports; a visitor reports odd behaviour.

### Contain
1. **Roll back to the last known good Cloudflare Pages deployment:** Cloudflare → **Workers & Pages → safesignal-web → Deployments**, find the last deployment that was verified good (before the suspicious commit), and use **Rollback / promote to production**.
2. If the site could be harming visitors (e.g. a malicious script), also set a temporary static maintenance page (via rollback to a deployment containing it) and consider turning on **Under Attack Mode** while you work.
3. **Freeze changes:** pause auto-merge and Dependabot auto-merge (if used); stop any publishing workflows.
4. Purge Cloudflare cache after rollback.

### Investigate
- In GitHub, compare the deployed commit with the last known good commit (`git diff`, Compare view). Review changes to `package.json`, lockfile, build scripts, workflow files and any new third-party URL.
- Check the **branch protection** history: was something merged without the required review or checks? Check the GitHub Actions logs and the Pages build log.
- Look at the Dependabot / GitHub Security advisories for the affected package and its fixed version.
- Scan the built output for unexpected `script` tags, inline scripts, iframes and external domains (the strict CSP should also have blocked them; check the reports if enabled).

### Eradicate
- Remove or pin the affected dependency to a safe version; regenerate the lockfile; rebuild from a clean checkout.
- Rotate any secrets the build had access to (Scenario C steps) if the build environment may have been exposed.
- Revert or remove the malicious commit; if a collaborator's account is suspected, remove access and review their activity.

### Prevent recurrence (GitHub controls to verify)
- **Branch protection / rulesets** on the default branch of `safesignal-web`: require a pull request, require status checks (lint, SAST, dependency review), require the maintainer's approval, block force pushes, block branch deletion.
- Pin third-party GitHub Actions to commit SHAs; restrict workflow permissions to read-only by default.
- Keep Dependabot alerts and security updates on; review every update PR.
- Keep secret scanning and push protection on.

### Recover and communicate
- Redeploy from the fixed commit; check the live site on a phone and run the security header scan again.
- If visitors may have been exposed to malicious content, publish a brief factual notice on the site and social channels and advise them to clear site data and run a security scan (exact advice depends on the incident).

### Post-incident
- Update the Risk Register (R-14, R-17); record the cause and timeline.

---

## 8. Communications templates (to adapt)

**Acknowledgement of a complaint (Scenario B)**
> Thank you for contacting SafeSignal. We have received your message about [URL] and are reviewing it now. We take accuracy seriously. We will update or remove the article if we find it is inaccurate. We will reply again by [date/time].

**Correction note on a page**
> Correction ([date]): An earlier version of this article said [X]. [Source] has since confirmed [Y]. We have updated the article.

**Service notice**
> SafeSignal had a technical problem between [time] and [time] (Brisbane time). We have fixed it. SafeSignal does not collect accounts or personal details, so readers' data was not affected.

## 9. Pre-launch checklist and rehearsal (before 25 December 2026)

| # | Check | Done |
|---|---|---|
| 1 | Cloudflare notifications set to alert `safesignalau@gmail.com` for security events and DDoS | ☐ |
| 2 | Confirm where Under Attack Mode is in the dashboard; practise turning it on and off once | ☐ |
| 3 | Confirm the Pages deployments list and perform a test rollback and roll-forward | ☐ |
| 4 | Branch protection/rulesets enabled on `safesignal-web` default branch | ☐ |
| 5 | Dependabot, secret scanning, push protection and the SAST/lint workflow enabled | ☐ |
| 6 | 2FA on GitHub, Cloudflare, VentraIP, Google (project email), Meta; recovery codes stored offline | ☐ |
| 7 | Test the unpublish procedure on a dummy article | ☐ |
| 8 | Confirm `hello@safesignal.au` forwarding works and who monitors it while the maintainer is away | ☐ |
| 9 | Fill in the contact list (support links, backup person, lawyer to be identified) | ☐ |
| 10 | Store the incident log template in `safesignal-ops` | ☐ |

## 10. Review

Review after every incident and at least quarterly. Update this playbook when Cloudflare Free plan features, GitHub settings or the SafeSignal architecture change (for example when Phase 2 adds Meta API tokens or automation).
