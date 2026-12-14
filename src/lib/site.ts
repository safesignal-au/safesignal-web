import enUi from '../i18n/en.json';
import zhUi from '../i18n/zh-hant.json';
import protectDoc from '../data/protect.json';
import staticDoc from '../data/static-pages.json';
import dataTypes from '../data/data-types.json';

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

export interface Incident {
  slug: string;
  published: string;
  updated: string;
  /** Omitted or "published" is public. "draft" stays out of pages until it is switched on. */
  status?: 'published' | 'draft';
  tag: 'officially-confirmed' | 'media-reported' | 'hacker-claim-unverified' | 'clarified-false';
  risk: 'high' | 'medium';
  pin: { lat: number; lon: number };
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
  sources: Source[];
}

export interface Scam {
  order: number;
  slug: string;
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

export function latestHighRisk(): Incident {
  const match = incidents.find((item) => item.risk === 'high');
  if (!match) throw new Error('No high-risk incident to show on the homepage');
  return match;
}

export function formatDate(iso: string, lang: Lang): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(lang === 'zh-hant' ? 'zh-Hant-HK' : 'en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export const staticSlugs = ['about', 'methodology', 'ai', 'corrections', 'privacy', 'contact'] as const;
export const protectPhases = ['before', 'during', 'after'] as const;
