# SafeSignal.au

Plain-language cyber safety for people who are not in IT. The site lists cyber incidents worldwide, with a focus on Australia and Hong Kong: alerts, eight current scam patterns, and Before / During / After protection steps. English and Traditional Chinese (Hong Kong style) each have their own URLs.

This repository does not deploy the site. Connect it to Cloudflare Pages yourself when you are ready.

## Run locally

Requirements: Node.js 22.

```bash
npm ci
npm run dev
```

Open `http://localhost:4321/`. The root redirects to English (`/en/`). Traditional Chinese is `/zh-hant/`. The header still switches language. If the host does not apply `public/_redirects`, the root page refreshes to `/en/` and also has a plain link.

```bash
npm run build
npm run preview
```

`npm run build` checks the content files, draws the map, writes the site to `dist/`, and fails if a page contains an inline script or an inline style. The map script is the external file `public/feed.js`.

## Add an incident

1. Copy `src/data/incidents/australia-post-2026.json` to a new file.
2. Set a new `slug`, dates, `tag`, `risk`, `category`, `region`, and `country`. `region` is `AU`, `HK`, or the same ISO code as `country`. `country` is an ISO code listed in `src/data/places.json`. Set `organisation` to the name that starts the title in both languages, and `line` to the one-sentence description that follows it. `category` is one of `data-breach`, `network-intrusion`, `ransomware`, `service-outage`, or `scam-impersonation`. Set `city` to a city in that file when you know where the organisation is based or where the incident happened. Leave `city` out when that is unclear. The map counts incidents by city, or by country when there is no city. Bubbles are not a map of affected people. Add a new city to `src/data/places.json` with approximate city-centre coordinates before you use it. Leave `status` out, or set `"published"`. Set `"status": "draft"` to keep a file out of the site until it is approved. Drafts are not built into pages, the map, or the homepage. Do not commit an incident that rests only on a threat-actor or leak-site claim.
3. Write every sentence in `en` and `zh-hant`. Keep company names, product names, and figures identical in both languages, and list those names in `keep`.
4. Set `dataTypes` to types that already exist in `src/data/data-types.json`. Each type has a three-step template. If you add a type, give it exactly three steps or the build fails. Use `not-stated` alone when no exposed data is confirmed, such as an outage with no data loss or a notice that names no data types. It is not an option in the Information mentioned filter, and it is not counted in data-type totals. On the self-check page it is “Unknown / not confirmed”, with general precautions, not Low.
5. Give the incident exactly three visible `steps`.
6. Add at least one Tier 1 source (the organisation, OAIC, ACSC, Scamwatch, or another official page) or two independent Tier 2 news sources. Every source needs a publisher, title, `https` URL, and an `accessed` date.
7. Do not link to leak sites, and do not paste stolen records.
8. Run `npm run validate` and then `npm run build`.

Use `officially-confirmed` when the organisation or an authority has confirmed the incident. Use `media-reported` when credible news reports it and the organisation has not confirmed the detail. Attribute every sentence on a media-reported page, and prefer two independent reports. A court filing is an allegation until there is a judgment. Do not describe attack techniques. If a claim comes only from a threat actor or a leak site, leave it unpublished until the maintainer approves it. An approved claim can be a `claim` paragraph on a confirmed incident. Write it as a claim, say it is not confirmed, do not repeat the seller's counts or price, and do not link to a leak site.

## Add a scam pattern

Add a JSON file in `src/data/scams/` with `order`, `whereCommon`, both languages, a labelled example message, at least three red-flag notes, and Tier 1 sources (usually Scamwatch or the organisation being impersonated). The example must be obviously fake: use an `.example` address, and do not copy a real brand's logo or colours.

`whereCommon` uses ISO codes from `src/data/places.json`. List a country only when the page body, in both languages, names that country's own local version of the pattern: a brand, agency or service that the country's official source actually names, with that source cited. A category total, or a report that never describes the local version, is not enough. If you cannot point to that sentence, leave the country out. Do not add a new pattern in the same change just because another country's source names a different service.

## Languages

- `/en/` is English only.
- `/zh-hant/` is Traditional Chinese only, labelled as AI-translated.
- Each page has `hreflang` links to the other language.
- The language control uses the name of each language (`English`, `繁體中文`).

## Cloudflare Pages

In the Cloudflare Pages project:

| Setting | Value |
| --- | --- |
| Framework preset | Astro, or None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node.js version | `22` |
| Environment variables | none required |

Production branch is the branch you choose to deploy. This repository's security headers are in `public/_headers` and are copied into `dist`. They include a strict Content-Security-Policy (no inline scripts), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `X-Frame-Options: DENY` with `frame-ancestors 'none'`.

Do not add a form, an account system, or any analytics host other than Cloudflare Web Analytics. The layout has an HTML comment where that beacon can go later. It is not loaded. When you add a token, allow only `https://static.cloudflareinsights.com` in `script-src` and `connect-src`, and do not add `unsafe-inline`.

## Checks

GitHub Actions builds the site, validates HTML, and checks links. Official Australian government sites often answer bots with HTTP 403. URLs confirmed against the live page on 14 December 2026 are listed in `scripts/verified-external.json` so a 403 or a timeout on those URLs does not fail the build. A 404 still fails. A `domain` entry skips every external link whose hostname is that domain or a subdomain of it.

Dependabot opens weekly update requests for npm and GitHub Actions.

## Map data

Country outlines are Natural Earth public-domain vectors. The page opens on the whole world: Australia, New Zealand, Hong Kong and the countries around them are 1:10m (`src/data/ne-10m-focus.json.gz`), and the rest of that drawing is 1:50m. `scripts/generate-map.mjs` draws one Web Mercator map, clipped to 58°S–84°N, and crops the view to the land so empty ocean does not shrink the continents. Choosing a region loads a coastline clipped to that zoom (`public/map-regions/`). Most regions use Natural Earth 1:10m, simplified only as far as that view needs. Hong Kong uses an OpenStreetMap coastline so the harbour and the smaller islands stay recognisable. Singapore, Japan, South Korea, Ireland, Norway and New Zealand add a geoBoundaries extract (Runfola et al. 2020, CC BY 4.0) where the 1:10m line is too coarse at that zoom. City positions in `src/data/places.json` are city-centre reference points for the organisation's base or the incident, not street addresses and not places where affected people live.

## Documents

`docs/` holds the requirements, verification rules, risk register, and incident-response playbook. Those files are for maintainers. They are not published as site pages.

## What the site will not do

It does not collect personal information, set its own cookies, or accept uploads. It is not legal, financial, or security advice. In an emergency, call 000. In Hong Kong, call 999.
