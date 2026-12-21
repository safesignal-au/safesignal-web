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
    // Drop the body so an unread response cannot keep the process alive after the check finishes.
    try {
      await response.body?.cancel();
    } catch {
      // The status is already known; a failed cancel does not change the result.
    }
    return response.status;
  } catch {
    return 0;
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isOk(status) {
  return status >= 200 && status < 400;
}

function isExempt(url, status) {
  if (verified.has(url) && (status === 0 || status === 402 || status === 403 || status === 401 || status === 429)) {
    return `VERIFIED (bot response ${status}) ${url}`;
  }
  // Instagram answers the link checker with 429. The profile URL is the one we publish.
  if (status === 429 && url.startsWith('https://www.instagram.com/')) {
    return `RATE LIMITED (bot response 429) ${url}`;
  }
  return '';
}

const queue = [...external];
const warnings = [];
let cursor = 0;

async function worker() {
  while (cursor < queue.length) {
    const url = queue[cursor];
    cursor += 1;
    if (onAllowedDomain(url)) {
      console.log(`VERIFIED (domain allowlist) ${url}`);
      continue;
    }
    let status = await statusOf(url);
    if (!isOk(status)) {
      await sleep(1500);
      status = await statusOf(url);
    }
    if (isOk(status)) {
      console.log(`OK ${status} ${url}`);
      continue;
    }
    const exempt = isExempt(url, status);
    if (exempt) {
      console.log(exempt);
      continue;
    }
    const label = status || 'timeout';
    console.warn(`WARN ${label} ${url}`);
    warnings.push(`${label} ${url}`);
  }
}

await Promise.all(Array.from({ length: 6 }, () => worker()));
console.log(`Links OK: ${internal.size} internal, ${external.size} external.`);
if (warnings.length) {
  console.log(`External link warnings: ${warnings.length}`);
}
