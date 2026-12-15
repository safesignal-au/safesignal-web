import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(process.cwd(), 'dist');
const allowlist = JSON.parse(readFileSync(join(process.cwd(), 'scripts/verified-external.json'), 'utf8'));
const verified = new Set();
const allowedDomains = [];

for (const item of allowlist) {
  const url = item && typeof item.url === 'string' ? item.url : '';
  const domain = item && typeof item.domain === 'string' ? item.domain.trim().toLowerCase() : '';
  if (!url && !domain) {
    console.error(`verified-external.json entry has neither url nor domain: ${JSON.stringify(item)}`);
    process.exit(1);
  }
  if (url) verified.add(url.split('#')[0]);
  if (domain) allowedDomains.push(domain);
}

function onAllowedDomain(url) {
  let hostname;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return allowedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (name.endsWith('.html')) files.push(path);
  }
  return files;
}

const htmlFiles = walk(root);
const internal = new Set();
const external = new Set();
const hrefRe = /(?:href|content)="([^"]+)"/g;
const origin = 'https://safesignal.au';

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  for (const match of html.matchAll(hrefRe)) {
    const href = match[1];
    if (href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) continue;
    if (href.startsWith('http://')) {
      console.error(`Insecure link: ${href}`);
      process.exit(1);
    }
    const absolute = href.startsWith(origin) ? href.slice(origin.length) || '/' : null;
    if (absolute) {
      internal.add(absolute.split('#')[0].split('?')[0] || '/');
      continue;
    }
    if (href.startsWith('https://')) external.add(href.split('#')[0]);
    else if (href.startsWith('/')) internal.add(href.split('#')[0].split('?')[0]);
  }
}

const missing = [];
for (const href of internal) {
  const path = href.endsWith('/') ? join(root, href, 'index.html') : join(root, href);
  try {
    statSync(path);
  } catch {
    missing.push(href);
  }
}
if (missing.length) {
  console.error(missing.map((item) => `- missing internal ${item}`).join('\n'));
  process.exit(1);
}

async function statusOf(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent':
          'Mozilla/5.0 (compatible; SafeSignalLinkCheck/1.0; +https://safesignal.au)',
        accept: 'text/html,application/pdf,*/*',
      },
    });
    return response.status;
  } catch {
    return 0;
  } finally {
    clearTimeout(timer);
  }
}

const queue = [...external];
const failures = [];
let cursor = 0;

async function worker() {
  while (cursor < queue.length) {
    const url = queue[cursor];
    cursor += 1;
    if (onAllowedDomain(url)) {
      console.log(`VERIFIED (domain allowlist) ${url}`);
      continue;
    }
    const status = await statusOf(url);
    const ok = status >= 200 && status < 400;
    if (ok) {
      console.log(`OK ${status} ${url}`);
      continue;
    }
    if (verified.has(url) && (status === 0 || status === 402 || status === 403 || status === 401 || status === 429)) {
      console.log(`VERIFIED (bot response ${status}) ${url}`);
      continue;
    }
    // Instagram answers the link checker with 429. The profile URL is the one we publish.
    if (status === 429 && url.startsWith('https://www.instagram.com/')) {
      console.log(`RATE LIMITED (bot response 429) ${url}`);
      continue;
    }
    failures.push(`${status || 'timeout'} ${url}`);
  }
}

await Promise.all(Array.from({ length: 6 }, () => worker()));
if (failures.length) {
  console.error(failures.map((item) => `- ${item}`).join('\n'));
  process.exit(1);
}
console.log(`Links OK: ${internal.size} internal, ${external.size} external.`);
