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
  const srcs = scriptTags.map((tag) => {
    const open = '<script src="';
    const close = '"></script>';
    if (!tag.startsWith(open) || !tag.endsWith(close)) return '';
    return tag.slice(open.length, tag.length - close.length);
  });
  const is404 = rel.endsWith('/404.html');
  const usesSite = rel.startsWith('/en/') || rel.startsWith('/zh-hant/');
  const feedPage = /^\/(en|zh-hant)\/index\.html$/.test(rel) || /^\/(en|zh-hant)\/alerts\/index\.html$/.test(rel);
  const checkPage = /^\/(en|zh-hant)\/check\/index\.html$/.test(rel);
  if (srcs.some((src) => !src)) problems.push(`${rel} contains a script`);
  if (is404) {
    if (srcs.length !== 1 || srcs[0] !== '/404-lang.js') problems.push(`${rel} is missing its language script`);
  } else if (!usesSite) {
    if (srcs.length) problems.push(`${rel} contains a script`);
  } else {
    if (!srcs.includes('/region.js')) problems.push(`${rel} is missing the region script`);
    const extra = srcs.filter((src) => src !== '/region.js' && src !== '/feed.js' && src !== '/check.js');
    if (extra.length) problems.push(`${rel} contains a script`);
    if (!feedPage && srcs.includes('/feed.js')) problems.push(`${rel} contains a script`);
    if (!checkPage && srcs.includes('/check.js')) problems.push(`${rel} contains a script`);
  }
  if (feedPage && !srcs.includes('/feed.js')) {
    problems.push(`${rel} is missing the map script`);
  }
  if (checkPage && !srcs.includes('/check.js')) {
    problems.push(`${rel} is missing the check script`);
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
  'region.js',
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
