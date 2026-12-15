import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (message) => errors.push(message);

const TAGS = new Set([
  'officially-confirmed',
  'media-reported',
  'hacker-claim-unverified',
  'clarified-false',
]);
const LEVELS = new Set(['exposed', 'partial', 'not-accessed', 'not-reported']);
const TACTICS = new Set(['urgency', 'authority', 'fear', 'familiarity', 'reward']);
const CATEGORIES = new Set([
  'data-breach',
  'network-intrusion',
  'ransomware',
  'service-outage',
  'scam-impersonation',
]);
const LEAK_HOSTS = ['breachforums', 'raidforums', 'onion'];
const places = readJson(join(root, 'src/data/places.json'));

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function files(dir) {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => join(dir, name));
}

function walkStrings(value, lang, bucket) {
  if (typeof value === 'string') {
    bucket.push(value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => walkStrings(item, lang, bucket));
    return;
  }
  if (value && typeof value === 'object') {
    if (typeof value[lang] === 'string') bucket.push(value[lang]);
    for (const [key, child] of Object.entries(value)) {
      if (key === 'en' || key === 'zh-hant' || key === 'url' || key === 'slug') continue;
      walkStrings(child, lang, bucket);
    }
  }
}

function bilingual(value, path) {
  if (!value || typeof value.en !== 'string' || typeof value['zh-hant'] !== 'string') {
    fail(`${path} needs en and zh-hant strings`);
    return;
  }
  if (!value.en.trim() || !value['zh-hant'].trim()) {
    fail(`${path} has an empty language string`);
  }
}

function figures(text) {
  return [...text.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+|\d{2,}/g)].map((match) => match[0]);
}

function collectLang(value, lang, bucket) {
  if (!value || typeof value !== 'object') return;
  if (typeof value[lang] === 'string') bucket.push(value[lang]);
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') collectLang(child, lang, bucket);
  }
}

function assertLangPair(doc, label) {
  const en = [];
  const zh = [];
  collectLang(doc, 'en', en);
  collectLang(doc, 'zh-hant', zh);
  const zhText = zh.join('\n');
  const enText = en.join('\n');
  if (/[\u4e00-\u9fff]/.test(enText)) {
    fail(`${label}: English text contains Chinese characters`);
  }
  for (const figure of new Set(figures(enText))) {
    if (!zhText.includes(figure)) {
      fail(`${label}: figure "${figure}" is missing from Traditional Chinese`);
    }
  }
  for (const name of doc.keep ?? []) {
    if (!zhText.includes(name)) {
      fail(`${label}: kept name "${name}" is missing from Traditional Chinese`);
    }
  }
}

function coordinatePin(pin) {
  if (!pin || typeof pin !== 'object' || Array.isArray(pin)) return false;
  const keys = Object.keys(pin);
  if (keys.length !== 2 || !keys.includes('lat') || !keys.includes('lon')) return false;
  const latOk = typeof pin.lat === 'number' && Number.isFinite(pin.lat) && pin.lat >= -90 && pin.lat <= 90;
  const lonOk = typeof pin.lon === 'number' && Number.isFinite(pin.lon) && pin.lon >= -180 && pin.lon <= 180;
  return latOk && lonOk;
}

function assertSources(sources, label) {
  if (!Array.isArray(sources) || sources.length === 0) {
    fail(`${label}: needs sources`);
    return;
  }
  let tier1 = 0;
  let tier2 = 0;
  for (const source of sources) {
    for (const field of ['publisher', 'title', 'url', 'accessed']) {
      if (!source[field]) fail(`${label}: source missing ${field}`);
    }
    if (![1, 2].includes(source.tier)) fail(`${label}: source tier must be 1 or 2`);
    if (!source.publisherZh || !source.publisherZh.trim()) fail(`${label}: source needs a Chinese publisher description`);
    if (source.tier === 1) tier1 += 1;
    if (source.tier === 2) tier2 += 1;
    if (!/^https:\/\//.test(source.url ?? '')) fail(`${label}: source URL must be https`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(source.accessed ?? '')) {
      fail(`${label}: accessed date must be YYYY-MM-DD`);
    }
    const host = (source.url ?? '').toLowerCase();
    if (LEAK_HOSTS.some((word) => host.includes(word))) {
      fail(`${label}: source looks like a leak site`);
    }
  }
  if (tier1 < 1 && tier2 < 2) {
    fail(`${label}: needs one Tier 1 source or two independent Tier 2 sources`);
  }
}

const dataTypes = readJson(join(root, 'src/data/data-types.json'));
for (const [type, template] of Object.entries(dataTypes)) {
  if (!Array.isArray(template.steps) || template.steps.length !== 3) {
    fail(`data type ${type} needs exactly 3 checklist steps`);
  }
}

const incidents = files(join(root, 'src/data/incidents')).map((path) => ({
  path,
  data: readJson(path),
}));
if (incidents.length < 1) fail('No incidents found');

const slugs = new Set();
for (const { path, data } of incidents) {
  const label = `incident ${data.slug ?? path}`;
  if (!data.slug || slugs.has(data.slug)) fail(`${label}: slug missing or duplicated`);
  slugs.add(data.slug);
  if (data.status !== undefined && data.status !== 'published' && data.status !== 'draft') {
    fail(`${label}: status must be published or draft`);
  }
  if (!TAGS.has(data.tag)) fail(`${label}: invalid tag`);
  if (!['high', 'medium'].includes(data.risk)) fail(`${label}: invalid risk`);
  // A claim-only entry may leave the country out. It is then counted under its region (for example "World").
  const claimOnly = data.tag === 'hacker-claim-unverified';
  const noCountry = data.country === undefined || data.country === null;
  if (noCountry && claimOnly) {
    if (typeof data.region !== 'string' || !data.region.trim()) {
      fail(`${label}: a claim-only entry without a country needs a region`);
    }
  } else {
    if (!/^[A-Z]{2}$/.test(data.country ?? '') || !places.countries[data.country]) {
      fail(`${label}: country must be an ISO code listed in src/data/places.json`);
    }
    if (data.country === 'AU' && data.region !== 'AU') fail(`${label}: Australian incidents use region AU`);
    else if (data.country === 'HK' && data.region !== 'HK') fail(`${label}: Hong Kong incidents use region HK`);
    else if (data.country !== 'AU' && data.country !== 'HK' && data.region !== data.country) {
      fail(`${label}: region must be AU, HK, or the same ISO code as country`);
    }
  }
  if (claimOnly) {
    // Claim-only entries have no map pin. Null is allowed; coordinates are not.
    if (data.pin !== undefined && data.pin !== null) {
      fail(`${label}: pin is only allowed (as null) on Hacker claim, unverified entries`);
    }
  } else if (data.pin !== undefined && !coordinatePin(data.pin)) {
    // Confirmed incidents may carry the coordinates published with the entry. City bubbles still come from places.json.
    fail(`${label}: pin must be { lat, lon } when present`);
  }
  if (claimOnly && data.city !== undefined && data.city !== null && data.city !== '') {
    fail(`${label}: Hacker claim, unverified entries have no map pin, so city must be omitted or null`);
  }
  if (data.city !== undefined && data.city !== null && data.city !== '') {
    const city = places.cities[data.city];
    if (!city) fail(`${label}: city ${data.city} is not in src/data/places.json`);
    else if (city.country !== data.country) {
      fail(`${label}: city ${data.city} is in ${city.country}, not ${data.country}`);
    }
  }
  if (!CATEGORIES.has(data.category)) fail(`${label}: invalid category`);
  if (!data.organisation || typeof data.organisation !== 'string') fail(`${label}: organisation required`);
  if (data.title?.en && data.organisation && !data.title.en.startsWith(`${data.organisation} — `)) {
    fail(`${label}: English title must start with the organisation name`);
  }
  if (data.organisationZh !== undefined && (typeof data.organisationZh !== 'string' || !data.organisationZh.trim())) {
    fail(`${label}: organisationZh must be a non-empty string`);
  }
  if (data.aliases !== undefined) {
    if (!Array.isArray(data.aliases) || data.aliases.length === 0 || data.aliases.some((name) => typeof name !== 'string' || !name.trim())) {
      fail(`${label}: aliases must be a non-empty list of names`);
    }
  }
  const organisationZh = data.organisationZh ?? data.organisation;
  if (data.title?.['zh-hant'] && organisationZh && !data.title['zh-hant'].startsWith(`${organisationZh} — `)) {
    fail(`${label}: Chinese title must start with the organisation name`);
  }
  bilingual(data.line, `${label} line`);
  if (data.line?.en && (data.line.en.length > 180 || data.line.en.includes('\n'))) {
    fail(`${label}: one-line summary must be a single line under 180 characters`);
  }
  if (data.line?.['zh-hant'] && (data.line['zh-hant'].length > 180 || data.line['zh-hant'].includes('\n'))) {
    fail(`${label}: Chinese one-line summary must be a single line under 180 characters`);
  }
  if (!Array.isArray(data.dataTypes) || data.dataTypes.length === 0) {
    fail(`${label}: dataTypes required`);
  }
  for (const type of data.dataTypes ?? []) {
    if (!dataTypes[type]) fail(`${label}: no checklist template for data type ${type}`);
  }
  if (data.dataTypes.includes('not-stated') && data.dataTypes.length !== 1) {
    fail(`${label}: not-stated must be the only data type when no exposed data is confirmed`);
  }
  if (!Array.isArray(data.steps) || data.steps.length !== 3) {
    fail(`${label}: visible checklist must be exactly 3 steps`);
  }
  bilingual(data.title, `${label} title`);
  bilingual(data.summary, `${label} summary`);
  for (const card of data.exposure ?? []) {
    if (!LEVELS.has(card.level)) fail(`${label}: bad exposure level`);
    bilingual(card.title, `${label} exposure`);
    bilingual(card.detail, `${label} exposure detail`);
  }
  for (const step of data.steps ?? []) {
    bilingual(step.title, `${label} step`);
    bilingual(step.body, `${label} step body`);
  }
  if (data.attribution !== undefined) {
    if (!claimOnly) fail(`${label}: attribution is only for Hacker claim, unverified entries`);
    bilingual(data.attribution, `${label} attribution`);
    const attributionText = `${data.attribution?.en ?? ''} ${data.attribution?.['zh-hant'] ?? ''}`;
    if (/https?:|www\.|\.(com|hk|au|org|net)\b/i.test(attributionText)) {
      fail(`${label}: attribution must be generic text without links`);
    }
  }
  const attributionOnly = claimOnly && data.attribution !== undefined && Array.isArray(data.sources) && data.sources.length === 0;
  if (!attributionOnly) assertSources(data.sources, label);
  if (data.claim !== undefined) bilingual(data.claim, `${label} claim`);
  assertLangPair(data, label);
  if (data.claim) {
    const claimText = `${data.claim.en} ${data.claim['zh-hant']}`.toLowerCase();
    if (!/not confirmed|not been verified|尚未確認|尚未核實/.test(claimText)) {
      fail(`${label}: unverified claim must say it has not been confirmed`);
    }
  }
  if (data.tag === 'hacker-claim-unverified') {
    const en = [];
    walkStrings(data, 'en', en);
    const text = en.join(' ').toLowerCase();
    if (!text.includes('has not confirmed') && !text.includes('not confirmed')) {
      fail(`${label}: unverified claim must say the organisation has not confirmed it`);
    }
  }
}

const SCAM_CATEGORIES = new Set([
  'impersonation',
  'shopping-delivery-refunds',
  'investment-crypto',
  'jobs-task-scams',
  'romance',
  'remote-access-tech-support',
  'other',
]);
const scams = files(join(root, 'src/data/scams')).map((path) => readJson(path));
if (scams.length < 6 || scams.length > 24) {
  fail(`Expected 6 to 24 scam patterns, found ${scams.length}`);
}
for (const scam of scams) {
  const label = `scam ${scam.slug}`;
  if (scam.scamCategory != null && scam.scamCategory !== '' && !SCAM_CATEGORIES.has(scam.scamCategory)) {
    fail(`${label}: scamCategory must be one of ${[...SCAM_CATEGORIES].join(', ')}`);
  }
  bilingual(scam.title, `${label} title`);
  bilingual(scam.summary, `${label} summary`);
  if (!Array.isArray(scam.whereCommon) || scam.whereCommon.length < 1) {
    fail(`${label}: whereCommon must list at least one country or region code`);
  }
  for (const code of scam.whereCommon ?? []) {
    if (!places.countries[code]) fail(`${label}: whereCommon code ${code} is not in src/data/places.json`);
  }
  bilingual(scam.exampleFrom, `${label} example from`);
  bilingual(scam.exampleBody, `${label} example body`);
  if (!Array.isArray(scam.tactics) || scam.tactics.some((item) => !TACTICS.has(item))) {
    fail(`${label}: tactics must use the known set`);
  }
  if (!Array.isArray(scam.flags) || scam.flags.length < 3) fail(`${label}: needs at least 3 red-flag notes`);
  for (const flag of scam.flags ?? []) {
    bilingual(flag.title, `${label} flag`);
    bilingual(flag.body, `${label} flag body`);
  }
  if (!/example/i.test(scam.exampleBody.en) && !scam.exampleBody.en.includes('.example')) {
    fail(`${label}: example message must use an .example address or the word example`);
  }
  assertSources(scam.sources, label);
  assertLangPair(scam, label);
}

const uiEn = readJson(join(root, 'src/i18n/en.json'));
const uiZh = readJson(join(root, 'src/i18n/zh-hant.json'));
function keys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, value]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === 'object' ? keys(value, next) : [next];
  });
}
const enKeys = new Set(keys(uiEn));
const zhKeys = new Set(keys(uiZh));
for (const key of enKeys) if (!zhKeys.has(key)) fail(`UI key missing in zh-hant: ${key}`);
for (const key of zhKeys) if (!enKeys.has(key)) fail(`UI key missing in en: ${key}`);
const zhUi = JSON.stringify(uiZh);
if (/"[^"]*[A-Za-z]{4,}[^"]*"/.test(zhUi)) {
  // Company names and URLs are allowed inside strings. Mixed sentences are checked below.
}
const zhValues = [];
walkStrings(uiZh, 'zh-hant', zhValues);
// ui files are flat language files, not {en, zh-hant} pairs. Check raw values.
function rawStrings(value, bucket) {
  if (typeof value === 'string') bucket.push(value);
  else if (Array.isArray(value)) value.forEach((item) => rawStrings(item, bucket));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => rawStrings(item, bucket));
}
const enUiStrings = [];
const zhUiStrings = [];
rawStrings(uiEn, enUiStrings);
rawStrings(uiZh, zhUiStrings);
if (enUiStrings.some((text) => /[\u4e00-\u9fff]/.test(text))) {
  fail('English UI contains Chinese characters');
}
if (zhUiStrings.some((text) => /\b(the|and|with|your|from)\b/i.test(text))) {
  fail('Traditional Chinese UI contains English function words');
}

for (const file of ['protect.json', 'static-pages.json']) {
  const doc = readJson(join(root, 'src/data', file));
  assertLangPair(doc, file);
}

if (errors.length) {
  console.error(errors.map((item) => `- ${item}`).join('\n'));
  process.exit(1);
}
console.log(`Content OK: ${incidents.length} incidents, ${scams.length} scam patterns.`);
statSync(join(root, 'src/data/data-types.json'));
