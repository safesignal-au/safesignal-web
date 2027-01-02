import enUi from '../i18n/en.json';
import zhUi from '../i18n/zh-hant.json';
import protectDoc from '../data/protect.json';
import staticDoc from '../data/static-pages.json';
import dataTypes from '../data/data-types.json';
import placesDoc from '../data/places.json';
import helpDoc from '../data/help-directory.json';

export const languages = ['en', 'zh-hant'] as const;
export type Lang = (typeof languages)[number];

export interface Bilingual {
  en: string;
  'zh-hant': string;
}

export interface Source {
  tier: 1 | 2;
  publisher: string;
  publisherZh: string;
  title: string;
  url: string;
  accessed: string;
}

export const categories = [
  'data-breach',
  'network-intrusion',
  'ransomware',
  'service-outage',
  'scam-impersonation',
] as const;
export type Category = (typeof categories)[number];

export interface Incident {
  slug: string;
  published: string;
  updated: string;
  /** Omitted or "published" is public. "draft" stays out of pages until it is switched on. */
  status?: 'published' | 'draft';
  tag: 'officially-confirmed' | 'media-reported' | 'hacker-claim-unverified' | 'clarified-false';
  risk: 'high' | 'medium';
  /** AU, HK, or the same ISO code as country when the incident is outside those focus regions. */
  region: string;
  /** ISO 3166-1 alpha-2 country of the organisation or the incident, not of the people affected. Omitted only on a claim-only entry with no known country; it is then counted under region. */
  country?: string;
  /** City where the organisation is based, or where the incident happened. Omitted when that is unclear. */
  city?: string;
  organisation: string;
  /** Chinese organisation name, only when the Traditional Chinese title uses a different form. */
  organisationZh?: string;
  /** Extra names a reader might type on the self-check page. Not shown as the heading. */
  aliases?: string[];
  category: Category;
  line: Bilingual;
  dataTypes: string[];
  keep?: string[];
  title: Bilingual;
  summary: Bilingual;
  known: Bilingual[];
  unknown: Bilingual[];
  exposure: { level: 'exposed' | 'partial' | 'not-accessed' | 'not-reported'; title: Bilingual; detail: Bilingual }[];
  forecastIntro: Bilingual;
  forecast: { title: Bilingual; sign: Bilingual; detail: Bilingual }[];
  steps: { title: Bilingual; body: Bilingual }[];
  technical: { label: Bilingual; value: Bilingual }[];
  timeline: { date: string; text: Bilingual }[];
  changelog: { date: string; text: Bilingual }[];
  /** Approved leak-site claim, shown apart from the confirmed facts. */
  claim?: Bilingual;
  /** Generic attribution text used instead of source links on claim-only entries. */
  attribution?: Bilingual;
  sources: Source[];
}

export const scamCategories = [
  'impersonation',
  'shopping-delivery-refunds',
  'investment-crypto',
  'jobs-task-scams',
  'romance',
  'remote-access-tech-support',
  'other',
] as const;
export type ScamCategory = (typeof scamCategories)[number];

export function scamCategoryOf(value: string | undefined): ScamCategory {
  return (scamCategories as readonly string[]).includes(value ?? '') ? (value as ScamCategory) : 'other';
}

export interface Scam {
  order: number;
  slug: string;
  /** Omitted values are treated as "other" so a content backfill can land before or after this change. */
  scamCategory?: string;
  /** ISO country codes where this pattern is commonly reported. */
  whereCommon: string[];
  title: Bilingual;
  summary: Bilingual;
  tactics: string[];
  exampleFrom: Bilingual;
  exampleBody: Bilingual;
  flags: { title: Bilingual; body: Bilingual }[];
  how: { title: Bilingual; body: Bilingual }[];
  actions: { title: Bilingual; body: Bilingual }[];
  keep?: string[];
  sources: Source[];
}

const ui = { en: enUi, 'zh-hant': zhUi } as const;

function unwrap<T>(mod: unknown): T {
  if (mod && typeof mod === 'object' && 'default' in mod) return (mod as { default: T }).default;
  return mod as T;
}

const incidentModules = import.meta.glob('../data/incidents/*.json', { eager: true });
const scamModules = import.meta.glob('../data/scams/*.json', { eager: true });

const loadedIncidents: Incident[] = Object.values(incidentModules)
  .map((mod) => unwrap<Incident>(mod))
  .sort((a, b) => b.published.localeCompare(a.published));

/** Draft incidents stay in the repo so a later approval can switch them on without a code change. */
export const incidents: Incident[] = loadedIncidents.filter((item) => item.status !== 'draft');

export const scams: Scam[] = Object.values(scamModules)
  .map((mod) => unwrap<Scam>(mod))
  .map((item) => ({ ...item, scamCategory: scamCategoryOf(item.scamCategory) }))
  .sort((a, b) => a.order - b.order);

export function scamsByCategory(): { category: ScamCategory; items: Scam[] }[] {
  return scamCategories
    .map((category) => ({
      category,
      items: scams.filter((item) => item.scamCategory === category),
    }))
    .filter((group) => group.items.length > 0);
}

export const protect = protectDoc;
export const staticPages = staticDoc;
export const checklistTemplates = dataTypes;

export function isLang(value: string | undefined): value is Lang {
  return value === 'en' || value === 'zh-hant';
}

export function t(lang: Lang, path: string): string {
  const parts = path.split('.');
  let current: unknown = ui[lang];
  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in current)) {
      throw new Error(`Missing UI string ${lang}.${path}`);
    }
    current = (current as Record<string, unknown>)[part];
  }
  if (typeof current !== 'string') throw new Error(`UI string ${lang}.${path} is not text`);
  return current;
}

export function tx(field: Bilingual, lang: Lang): string {
  return field[lang];
}

export function htmlLang(lang: Lang): string {
  return lang === 'zh-hant' ? 'zh-Hant' : 'en';
}

export function swapLang(pathname: string, lang: Lang): string {
  if (!pathname || pathname === '/') return `/${lang}/`;
  const next = pathname.replace(/^\/(en|zh-hant)\//, `/${lang}/`);
  return next.endsWith('/') ? next : `${next}/`;
}

export function badgeClass(tag: Incident['tag']): string {
  switch (tag) {
    case 'officially-confirmed':
      return 'confirmed';
    case 'media-reported':
      return 'media';
    case 'hacker-claim-unverified':
      return 'unverified';
    case 'clarified-false':
      return 'false-alarm';
  }
}

export const places = placesDoc as {
  countries: Record<string, { en: string; 'zh-hant': string }>;
  cities: Record<string, { country: string; lat: number; lon: number; 'zh-hant': string }>;
};

export function citySlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** City-states use the country filter id (hk, sg), not the city slug (hong-kong, singapore). */
export function placeFilterSlug(item: { city?: string; country?: string }): string {
  if (item.city) {
    const country = item.country;
    const countryEn = country ? places.countries[country]?.en : undefined;
    if (country && countryEn && countryEn === item.city) return country.toLowerCase();
    return citySlug(item.city);
  }
  if (item.country) return item.country.toLowerCase();
  return 'all';
}

export function bubbleFilterSlug(bubble: { slug?: string; code?: string; country?: string }): string {
  if (bubble.code) return bubble.code.toLowerCase();
  if (bubble.slug && bubble.country) {
    const countryEn = places.countries[bubble.country]?.en;
    if (countryEn && citySlug(countryEn) === bubble.slug) return bubble.country.toLowerCase();
    return bubble.slug;
  }
  return (bubble.slug || bubble.country || '').toLowerCase();
}

export function countryName(code: string, lang: Lang): string {
  const country = places.countries[code];
  if (!country) return code;
  return lang === 'zh-hant' ? country['zh-hant'] : country.en;
}

export interface HelpChannel {
  id: string;
  region: string;
  name: Bilingual;
  purpose: Bilingual;
  phone: string;
  url: string;
  verified: string;
}

export const helpChannels = helpDoc as HelpChannel[];
export const helpRegionOrder = ['AU', 'HK', 'CA', 'IE', 'JP', 'NZ', 'NO', 'SG', 'KR', 'TW', 'GB', 'US'];

function incidentPlace(item: Incident): string | undefined {
  if (item.country) return item.country;
  return /^[A-Z]{2}$/.test(item.region) ? item.region : undefined;
}

/** Countries named in scam patterns, Australia and Hong Kong first. */
export function scamPlaceCodes(): string[] {
  const codes = new Set<string>();
  for (const item of scams) {
    for (const code of item.whereCommon) codes.add(code);
  }
  const rest = [...codes].filter((code) => code !== 'AU' && code !== 'HK').sort();
  return [...['AU', 'HK'].filter((code) => codes.has(code)), ...rest];
}

/**
 * Header regions: a help-directory entry, plus at least one incident or scam pattern.
 * Australia and Hong Kong stay first. Worldwide is added in the header, not here.
 */
export function readerMenuRegions(lang: Lang): string[] {
  const covered = new Set<string>(scamPlaceCodes());
  for (const item of incidents) {
    const code = incidentPlace(item);
    if (code) covered.add(code);
  }
  const offered = helpRegionOrder.filter((code) => hasHelp(code) && covered.has(code));
  const locale = lang === 'zh-hant' ? 'zh-Hant' : 'en';
  const rest = offered
    .filter((code) => code !== 'AU' && code !== 'HK')
    .sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), locale));
  return [...['AU', 'HK'].filter((code) => offered.includes(code)), ...rest];
}

export function primaryHelp(region: string): HelpChannel | undefined {
  return helpFor(region)[0];
}

export function helpFor(region: string): HelpChannel[] {
  return helpChannels.filter((channel) => channel.region === region);
}

export function hasHelp(region: string | undefined): boolean {
  return Boolean(region && helpFor(region).length);
}

export function organisationName(item: Incident, lang: Lang): string {
  return lang === 'zh-hant' && item.organisationZh ? item.organisationZh : item.organisation;
}

const checkHighTypes = new Set(['id-document', 'health', 'financial-statement']);
const checkMediumTypes = new Set(['dob', 'phone', 'name-address', 'employment']);

export type CheckRisk = 'high' | 'medium' | 'low' | 'unknown';

/** Identity, health, and account details rank above contact details, which rank above an email address. Not-stated is unknown, not low. */
export function checkRisk(types: string[]): CheckRisk {
  const stated = types.filter((type) => type !== 'not-stated');
  if (stated.length === 0) return 'unknown';
  if (stated.some((type) => checkHighTypes.has(type))) return 'high';
  if (stated.some((type) => checkMediumTypes.has(type))) return 'medium';
  return 'low';
}

/** Claim-only pages and entries that never name the organisation stay off the self-check list. */
export function isCheckableIncident(item: Incident): boolean {
  if (item.attribution) return false;
  return !/^an?\s/i.test(item.organisation.trim());
}

export interface CheckIncident {
  slug: string;
  date: string;
  title: string;
  tag: Incident['tag'];
  types: string[];
  risk: CheckRisk;
}

export interface CheckOrg {
  id: string;
  name: string;
  search: string;
  incidents: CheckIncident[];
}

export function checkOrganisations(lang: Lang): CheckOrg[] {
  const groups = new Map<string, CheckOrg>();
  const used = new Set<string>();
  for (const item of incidents) {
    if (!isCheckableIncident(item)) continue;
    let group = groups.get(item.organisation);
    if (!group) {
      let id = citySlug(item.organisation) || 'org';
      if (used.has(id)) id = `${id}-${groups.size}`;
      used.add(id);
      group = {
        id,
        name: organisationName(item, lang),
        search: [item.organisation, item.organisationZh ?? '', ...(item.aliases ?? [])].join(' ').toLowerCase(),
        incidents: [],
      };
      groups.set(item.organisation, group);
    }
    group.incidents.push({
      slug: item.slug,
      date: item.published,
      title: lang === 'zh-hant' ? item.title['zh-hant'] : item.title.en,
      tag: item.tag,
      types: item.dataTypes,
      risk: checkRisk(item.dataTypes),
    });
  }
  for (const group of groups.values()) {
    group.incidents.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  }
  const locale = lang === 'zh-hant' ? 'zh-Hant' : 'en';
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, locale));
}

/** Place shown on a feed row or incident page: city and country, country, or the region when no country is known. */
export function placeName(item: Incident, lang: Lang): string {
  if (!item.country) return item.region === 'World' ? t(lang, 'feed.world') : item.region;
  const country = countryName(item.country, lang);
  if (!item.city) return country;
  const city = cityName(item.city, lang);
  if (city === country) return country;
  return `${city} · ${country}`;
}

export function placeAnchor(item: Incident): string {
  if (item.city) return `filter-city-${citySlug(item.city)}`;
  if (item.country) return `filter-country-${item.country.toLowerCase()}`;
  return 'filter-world';
}

export function cityName(name: string, lang: Lang): string {
  const city = places.cities[name];
  if (!city || lang === 'en') return name;
  return city['zh-hant'];
}

export interface RegionOption {
  id: string;
  slug: string;
  count: number;
  mapView: string;
  /** How list rows match this option: all, country:AU, continent:asia, or city:sydney. */
  filter: string;
  name: string;
  label: string;
  spoken: string;
}

export interface RegionGroup {
  id: string;
  label: string;
  options: RegionOption[];
}

const pinnedCountries = ['AU', 'HK', 'NZ'];

export function continentOf(code: string): string {
  return placesDoc.countries[code as keyof typeof placesDoc.countries]?.continent ?? '';
}

function chipCount(count: number, lang: Lang): string {
  return count === 1 ? t(lang, 'feed.countOne') : t(lang, 'feed.countMany').replace('{n}', String(count));
}

function regionOption(
  slug: string,
  name: string,
  count: number,
  mapView: string,
  lang: Lang,
  filter: string,
): RegionOption {
  return {
    id: `region-${slug}`,
    slug,
    count,
    mapView,
    filter,
    name,
    label: `${name} ${count}`,
    spoken: `${name}, ${chipCount(count, lang)}`,
  };
}

export function regionGroups(items: Incident[], lang: Lang): RegionGroup[] {
  const countryCounts = new Map<string, number>();
  const continentCounts = new Map<string, number>();
  for (const item of items) {
    if (!item.country) continue;
    countryCounts.set(item.country, (countryCounts.get(item.country) ?? 0) + 1);
    const continent = continentOf(item.country);
    if (continent) continentCounts.set(continent, (continentCounts.get(continent) ?? 0) + 1);
  }
  const total = items.length;
  const focus = ['AU', 'HK']
    .map((code) =>
      regionOption(
        code.toLowerCase(),
        countryName(code, lang),
        countryCounts.get(code) ?? 0,
        code.toLowerCase(),
        lang,
        `country:${code}`,
      ),
    )
    .filter((option) => option.count > 0);
  const regions = [
    regionOption('all', t(lang, 'feed.worldwide'), total, 'world', lang, 'all'),
    ...Object.entries(placesDoc.continents)
      .map(([slug, names]) => {
        const count = continentCounts.get(slug) ?? 0;
        const name = lang === 'zh-hant' ? names['zh-hant'] : names.en;
        return regionOption(slug, name, count, slug, lang, `continent:${slug}`);
      })
      .filter((option) => option.count > 0),
  ];
  const extraCountries = [...countryCounts.entries()]
    .filter(([code, count]) => count > 0 && code !== 'AU' && code !== 'HK')
    .map(([code, count]) =>
      regionOption(code.toLowerCase(), countryName(code, lang), count, code.toLowerCase(), lang, `country:${code}`),
    )
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return [
    { id: 'focus', label: t(lang, 'feed.focus'), options: focus },
    { id: 'regions', label: t(lang, 'feed.regionGroup'), options: regions },
    { id: 'places', label: t(lang, 'feed.places'), options: [...cityOptions(items, lang), ...extraCountries] },
  ].filter((group) => group.options.length > 0);
}

export function regionOptions(items: Incident[], lang: Lang): RegionOption[] {
  return regionGroups(items, lang).flatMap((group) => group.options);
}

function samePlaceAsCountry(country: string | undefined): string | undefined {
  if (!country) return undefined;
  const countryEn = placesDoc.countries[country as keyof typeof placesDoc.countries]?.en;
  const city = countryEn ? placesDoc.cities[countryEn as keyof typeof placesDoc.cities] : undefined;
  return city && city.country === country ? countryEn : undefined;
}

export function cityOptions(items: Incident[], lang: Lang): RegionOption[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.city) counts.set(item.city, (counts.get(item.city) ?? 0) + 1);
    else {
      const city = samePlaceAsCountry(item.country);
      if (city) counts.set(city, (counts.get(city) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([city]) => samePlaceAsCountry(placesDoc.cities[city as keyof typeof placesDoc.cities]?.country) !== city)
    .map(([city, count]) => {
      const slug = citySlug(city);
      const country = placesDoc.cities[city as keyof typeof placesDoc.cities]?.country ?? 'AU';
      const name = cityName(city, lang);
      return {
        id: `region-${slug}`,
        slug,
        count,
        mapView: country.toLowerCase(),
        filter: `city:${slug}`,
        name,
        label: `${name} ${count}`,
        spoken: `${name}, ${chipCount(count, lang)}`,
      };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function countClass(placeId: string, category: string): string {
  const open = placeId === 'region-all';
  if (category === 'all' && open) return 'mc-all';
  if (category === 'all') return `mc-p-${placeId}`;
  if (open) return `mc-c-${category}`;
  return `mc-p-${placeId}-c-${category}`;
}

export function incidentMatches(item: Incident, placeId: string, category: string): boolean {
  if (category !== 'all' && item.category !== category) return false;
  if (placeId === 'region-all') return true;
  const slug = placeId.replace(/^region-/, '');
  if (slug in placesDoc.continents) return continentOf(item.country) === slug;
  if (slug.length === 2) return item.country === slug.toUpperCase();
  return Boolean(item.city) && citySlug(item.city) === slug;
}

export interface CountSpan {
  className: string;
  text: string;
  showing: string;
}

export function countSpans(items: Incident[], universe: Incident[], lang: Lang): CountSpan[] {
  const placeIds = [...regionOptions(universe, lang), ...cityOptions(universe, lang)].map((option) => option.id);
  const cats = ['all', ...categories];
  const seen = new Set<string>();
  const spans: CountSpan[] = [];
  for (const placeId of placeIds) {
    for (const category of cats) {
      const className = countClass(placeId, category);
      if (seen.has(className)) continue;
      seen.add(className);
      const count = items.filter((item) => incidentMatches(item, placeId, category)).length;
      spans.push({
        className,
        text: count === 1 ? t(lang, 'feed.countOne') : t(lang, 'feed.countMany').replace('{n}', String(count)),
        showing: count === 1 ? t(lang, 'feed.showingOne') : t(lang, 'feed.showingMany').replace('{n}', String(count)),
      });
    }
  }
  return spans;
}

export interface FeedDay {
  iso: string;
  items: Incident[];
}
export interface FeedMonth {
  key: string;
  items: Incident[];
  days: FeedDay[];
}
export interface FeedYear {
  year: string;
  months: FeedMonth[];
}

export function groupIncidents(items: Incident[]): FeedYear[] {
  const sorted = [...items].sort((a, b) => b.published.localeCompare(a.published) || a.organisation.localeCompare(b.organisation));
  const years: FeedYear[] = [];
  for (const item of sorted) {
    const year = item.published.slice(0, 4);
    const month = item.published.slice(0, 7);
    let yearGroup = years.find((entry) => entry.year === year);
    if (!yearGroup) {
      yearGroup = { year, months: [] };
      years.push(yearGroup);
    }
    let monthGroup = yearGroup.months.find((entry) => entry.key === month);
    if (!monthGroup) {
      monthGroup = { key: month, items: [], days: [] };
      yearGroup.months.push(monthGroup);
    }
    monthGroup.items.push(item);
    let dayGroup = monthGroup.days.find((entry) => entry.iso === item.published);
    if (!dayGroup) {
      dayGroup = { iso: item.published, items: [] };
      monthGroup.days.push(dayGroup);
    }
    dayGroup.items.push(item);
  }
  return years;
}

export function categoryCount(items: Incident[], category: Category): number {
  return items.filter((item) => item.category === category).length;
}

export function noCityCount(items: Incident[]): number {
  return items.filter((item) => !item.city && !samePlaceAsCountry(item.country)).length;
}

function utcDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day || 1));
}

export function formatDate(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'zh-hant' ? 'zh-Hant-HK' : 'en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate(iso));
}

export function formatMonthChip(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'zh-hant' ? 'zh-Hant-HK' : 'en-AU', {
    month: 'short',
    timeZone: 'UTC',
  }).format(utcDate(iso));
}

export function formatMonthName(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'zh-hant' ? 'zh-Hant-HK' : 'en-AU', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate(iso));
}

export function formatDayHeading(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'zh-hant' ? 'zh-Hant-HK' : 'en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(utcDate(iso));
}

export function formatShortDate(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'zh-hant' ? 'zh-Hant-HK' : 'en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate(iso));
}

export const staticSlugs = ['about', 'methodology', 'ai', 'corrections', 'privacy', 'contact'] as const;
export const protectPhases = ['before', 'during', 'after'] as const;
