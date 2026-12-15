import type { APIRoute } from 'astro';
import { incidents, languages, protectPhases, scams, staticSlugs } from '../lib/site';

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL('https://safesignal.au');
  const paths = new Set<string>(['/']);
  for (const lang of languages) {
    paths.add(`/${lang}/`);
    paths.add(`/${lang}/alerts/`);
    paths.add(`/${lang}/check/`);
    paths.add(`/${lang}/scams/`);
    paths.add(`/${lang}/protect/`);
    for (const phase of protectPhases) paths.add(`/${lang}/protect/${phase}/`);
    for (const slug of staticSlugs) paths.add(`/${lang}/${slug}/`);
    for (const item of incidents) paths.add(`/${lang}/alerts/${item.slug}/`);
    for (const item of scams) paths.add(`/${lang}/scams/${item.slug}/`);
  }

  const urls = [...paths].map((path) => {
    const loc = new URL(path, origin).href;
    const en = new URL(path === '/' ? '/en/' : path.replace(/^\/zh-hant\//, '/en/'), origin).href;
    const zh = new URL(path === '/' ? '/zh-hant/' : path.replace(/^\/en\//, '/zh-hant/'), origin).href;
    return `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${en}" />
    <xhtml:link rel="alternate" hreflang="zh-Hant" href="${zh}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${en}" />
  </url>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
