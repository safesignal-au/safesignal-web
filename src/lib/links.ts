export interface TextPart {
  text: string;
  href?: string;
}

// URLs and numbers already published in this site's sources or incident text.
const RULES: { re: RegExp; href: string }[] = [
  { re: /Scamwatch/g, href: 'https://www.scamwatch.gov.au/report-a-scam' },
  { re: /ReportCyber/g, href: 'https://www.cyber.gov.au/report-and-recover/report' },
  { re: /IDCARE/g, href: 'https://www.idcare.org/' },
  { re: /1800 595 160/g, href: 'tel:+611800595160' },
  { re: /1800 941 126/g, href: 'tel:+611800941126' },
  { re: /1800 867 025/g, href: 'tel:+611800867025' },
  { re: /1800 867 019/g, href: 'tel:+611800867019' },
];

export function linkifyMentions(text: string): TextPart[] {
  const hits: { start: number; end: number; href: string }[] = [];
  for (const rule of RULES) {
    for (const match of text.matchAll(rule.re)) {
      if (match.index === undefined) continue;
      const start = match.index;
      const end = start + match[0].length;
      if (hits.some((hit) => start < hit.end && end > hit.start)) continue;
      hits.push({ start, end, href: rule.href });
    }
  }
  hits.sort((a, b) => a.start - b.start);
  const parts: TextPart[] = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start < cursor) continue;
    if (hit.start > cursor) parts.push({ text: text.slice(cursor, hit.start) });
    parts.push({ text: text.slice(hit.start, hit.end), href: hit.href });
    cursor = hit.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  if (!parts.length) parts.push({ text });
  return parts;
}
