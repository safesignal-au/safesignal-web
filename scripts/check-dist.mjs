import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(process.cwd(), 'dist');
const htmlFiles = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.html')) htmlFiles.push(path);
  }
}

walk(root);
const problems = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const rel = file.slice(root.length);
  const scriptTags = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
  const allowed = rel.endsWith('/404.html') ? '/404-lang.js' : '/feed.js';
  const scriptOk =
    scriptTags.length === 0 ||
    (scriptTags.length === 1 && new RegExp(`^<script\\s+src="${allowed}"><\\/script>$`).test(scriptTags[0]));
  if (!scriptOk) problems.push(`${rel} contains a script`);
  if (rel.endsWith('/404.html') && scriptTags.length !== 1) problems.push(`${rel} is missing its language script`);
  const feedPage = /^\/(en|zh-hant)\/index\.html$/.test(rel) || /^\/(en|zh-hant)\/alerts\/index\.html$/.test(rel);
  if (feedPage && !html.includes('<script src="/feed.js"></script>')) {
    problems.push(`${rel} is missing the map script`);
  }
  if (/\sstyle\s*=/i.test(html)) problems.push(`${rel} contains an inline style`);
  if (/\son[a-z]+\s*=/i.test(html)) problems.push(`${rel} contains an inline event handler`);
  const blockedName = ['Win', 'son'].join('');
  if (new RegExp(blockedName, 'i').test(html)) problems.push(`${rel} names the site owner`);
  if (/<script\b[^>]*cloudflareinsights\.com/i.test(html)) {
    problems.push(`${rel} loads analytics before a token is configured`);
  }
  if (!html.includes('rel="alternate"')) problems.push(`${rel} is missing hreflang`);
}

const required = [
  'en/index.html',
  'zh-hant/index.html',
  'en/alerts/index.html',
  'zh-hant/alerts/index.html',
  'en/scams/index.html',
  'zh-hant/scams/index.html',
  'en/protect/index.html',
  'en/protect/before/index.html',
  'en/protect/during/index.html',
  'en/protect/after/index.html',
  'zh-hant/protect/before/index.html',
  'zh-hant/protect/during/index.html',
  'zh-hant/protect/after/index.html',
  'sitemap.xml',
  'robots.txt',
  '_headers',
  '_redirects',
  'feed.js',
];
for (const rel of required) {
  try {
    statSync(join(root, rel));
  } catch {
    problems.push(`missing ${rel}`);
  }
}

if (problems.length) {
  console.error(problems.map((item) => `- ${item}`).join('\n'));
  process.exit(1);
}
console.log(`Dist OK: ${htmlFiles.length} HTML files, no inline scripts.`);
