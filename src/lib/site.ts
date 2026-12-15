import enUi from '../i18n/en.json';
import zhUi from '../i18n/zh-hant.json';
import protectDoc from '../data/protect.json';
import staticDoc from '../data/static-pages.json';
import dataTypes from '../data/data-types.json';
import placesDoc from '../data/places.json';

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

export interface Scam {
  order: number;
  slug: string;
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
  .sort((a, b) => a.order - b.order);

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

export function countryName(code: string, lang: Lang): string {
  const country = places.countries[code];
  if (!country) return code;
  return lang === 'zh-hant' ? country['zh-hant'] : country.en;
}

export function organisationName(item: Incident, lang: Lang): string {
  return lang === 'zh-hant' && item.organisationZh ? item.organisationZh : item.organisation;
}

/** Place shown on a feed row or incident page: city and country, country, or the region when no country is known. */
export function placeName(item: Incident, lang: Lang): string {
  if (!item.country) return item.region === 'World' ? t(lang, 'feed.world') : item.region;
  const country = countryName(item.country, lang);
  if (!item.city) return country;
  return `${cityName(item.city, lang)} · ${country}`;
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

export interface PlaceChip {
  id: string;
  count: number;
  mapView: 'au' | 'hk' | 'world';
  label: string;
  spoken: string;
}

export interface CountryGroup {
  code: string;
  chip: PlaceChip;
  cities: PlaceChip[];
}

function chipCount(count: number, lang: Lang): string {
  return count === 1 ? t(lang, 'feed.countOne') : t(lang, 'feed.countMany').replace('{n}', String(count));
}

export function placeChips(items: Incident[], lang: Lang): { all: PlaceChip; world: PlaceChip; groups: CountryGroup[] } {
  const countryCounts = new Map<string, number>();
  const cityCounts = new Map<string, number>();
  for (const item of items) {
    if (!item.country) continue;
    countryCounts.set(item.country, (countryCounts.get(item.country) ?? 0) + 1);
    if (item.city) cityCounts.set(`${item.country}:${item.city}`, (cityCounts.get(`${item.country}:${item.city}`) ?? 0) + 1);
  }
  const codes = new Set<string>(['AU', 'HK']);
  for (const code of countryCounts.keys()) codes.add(code);
  const ordered = [...codes].sort((a, b) => {
    if (a === 'AU') return -1;
    if (b === 'AU') return 1;
    if (a === 'HK') return -1;
    if (b === 'HK') return 1;
    return countryName(a, 'en').localeCompare(countryName(b, 'en'));
  });
  const viewFor = (code: string): 'au' | 'hk' | 'world' => (code === 'HK' ? 'hk' : code === 'AU' ? 'au' : 'world');
  const groups = ordered.map((code) => {
    const count = countryCounts.get(code) ?? 0;
    const name = countryName(code, lang);
    const cities = [...cityCounts.entries()]
      .filter(([key]) => key.startsWith(`${code}:`))
      .map(([key, cityCount]) => {
        const city = key.slice(code.length + 1);
        const slug = citySlug(city);
        const label = cityName(city, lang);
        return {
          id: `filter-city-${slug}`,
          count: cityCount,
          mapView: viewFor(code),
          label: `${label} ${cityCount}`,
          spoken: `${label}, ${chipCount(cityCount, lang)}`,
        };
      })
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return {
      code,
      chip: {
        id: `filter-country-${code.toLowerCase()}`,
        count,
        mapView: viewFor(code),
        label: `${name} ${count}`,
        spoken: `${name}, ${chipCount(count, lang)}`,
      },
      cities,
    };
  });
  const total = items.length;
  return {
    all: {
      id: 'filter-all',
      count: total,
      mapView: 'au',
      label: `${t(lang, 'feed.all')} ${total}`,
      spoken: `${t(lang, 'feed.all')}, ${chipCount(total, lang)}`,
    },
    world: {
      id: 'filter-world',
      count: total,
      mapView: 'world',
      label: `${t(lang, 'feed.world')} ${total}`,
      spoken: `${t(lang, 'feed.world')}, ${chipCount(total, lang)}`,
    },
    groups,
  };
}

export function countClass(placeId: string, category: string): string {
  const open = placeId === 'filter-all' || placeId === 'filter-world';
  if (category === 'all' && open) return 'mc-all';
  if (category === 'all') return `mc-p-${placeId.replace(/^filter-/, '')}`;
  if (open) return `mc-c-${category}`;
  return `mc-p-${placeId.replace(/^filter-/, '')}-c-${category}`;
}

export function incidentMatches(item: Incident, placeId: string, category: string): boolean {
  if (category !== 'all' && item.category !== category) return false;
  if (placeId === 'filter-all' || placeId === 'filter-world') return true;
  if (placeId.startsWith('filter-country-')) return item.country === placeId.slice('filter-country-'.length).toUpperCase();
  if (placeId.startsWith('filter-city-')) return Boolean(item.city) && citySlug(item.city) === placeId.slice('filter-city-'.length);
  return true;
}

export interface CountSpan {
  className: string;
  text: string;
  showing: string;
}

export function countSpans(items: Incident[], universe: Incident[], lang: Lang): CountSpan[] {
  const chips = placeChips(universe, lang);
  const placeIds = [chips.all.id, chips.world.id, ...chips.groups.flatMap((group) => [group.chip.id, ...group.cities.map((city) => city.id)])];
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
  return items.filter((item) => !item.city).length;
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
