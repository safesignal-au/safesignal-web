import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoArea, geoContains, geoNaturalEarth1, geoPath } from 'd3-geo';

// Country outlines: Natural Earth, public domain, via the world-atlas package.
// 1:110m is the world silhouette. 1:50m supplies Australia and Hong Kong, which
// 1:110m either simplifies heavily or folds into a neighbour.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const coarse = feature(require('world-atlas/countries-110m.json'), require('world-atlas/countries-110m.json').objects.countries);
const detailed = feature(require('world-atlas/countries-50m.json'), require('world-atlas/countries-50m.json').objects.countries);
const places = JSON.parse(readFileSync(join(root, 'src/data/places.json'), 'utf8'));

const width = 960;
const height = 560;

function largest(features, id) {
  const matches = features.filter((item) => item.id === id && item.geometry);
  if (!matches.length) return null;
  return matches.sort((a, b) => geoArea(b) - geoArea(a))[0];
}

const land110 = coarse.features.filter((item) => item.id !== '010' && item.id !== '036' && item.geometry);
const australia = largest(detailed.features, '036');
const hongKong = largest(detailed.features, '344');
if (!australia) throw new Error('Natural Earth Australia polygon (id 036) was not found.');
if (!hongKong) throw new Error('Natural Earth Hong Kong polygon (id 344) was not found.');

const frame = {
  type: 'FeatureCollection',
  features: coarse.features.filter((item) => item.id !== '010' && item.geometry),
};
const projection = geoNaturalEarth1().fitExtent(
  [
    [8, 8],
    [width - 8, height - 8],
  ],
  frame,
);
const outline = geoPath(projection);
outline.digits(0);
const detail = geoPath(projection);
detail.digits(1);

function round(value) {
  return Math.round(value * 10) / 10;
}

function viewAround(bounds, pad) {
  const [[x0, y0], [x1, y1]] = bounds;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  let bw = Math.max(2, (x1 - x0) * (1 + pad));
  let bh = Math.max(2, (y1 - y0) * (1 + pad));
  const aspect = width / height;
  if (bw / bh < aspect) bw = bh * aspect;
  else bh = bw / aspect;
  return {
    w: round(bw),
    h: round(bh),
    viewBox: `${round(cx - bw / 2)} ${round(cy - bh / 2)} ${round(bw)} ${round(bh)}`,
  };
}

const worldView = { w: width, h: height, viewBox: `0 0 ${width} ${height}` };
const auView = viewAround(detail.bounds(australia), 0.28);
const hkView = viewAround(detail.bounds(hongKong), 6);

function project(lon, lat) {
  const point = projection([lon, lat]);
  if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
    throw new Error(`Could not project ${lat}, ${lon}`);
  }
  return [round(point[0]), round(point[1])];
}

function citySlug(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const incidents = readdirSync(join(root, 'src/data/incidents'))
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join(root, 'src/data/incidents', name), 'utf8')))
  .filter((item) => item.status !== 'draft');

const countryCounts = new Map();
const cityCounts = new Map();
for (const item of incidents) {
  if (!item.country) continue;
  countryCounts.set(item.country, (countryCounts.get(item.country) ?? 0) + 1);
  if (item.city) cityCounts.set(`${item.country}:${item.city}`, (cityCounts.get(`${item.country}:${item.city}`) ?? 0) + 1);
}

const cityBubbles = [];
for (const [key, count] of cityCounts) {
  const [country, name] = key.split(':');
  const city = places.cities[name];
  if (!city) throw new Error(`No coordinates for city ${name}`);
  const [x, y] = project(city.lon, city.lat);
  cityBubbles.push({ slug: citySlug(name), country, count, x, y });
}

function radii(view) {
  return { r: round(Math.max(view.w * 0.032, 0.35)), hit: round(Math.max(view.w * 0.055, 0.6)) };
}

const auRadii = radii(auView);
const hkRadii = radii(hkView);
const worldRadii = radii(worldView);
const minGap = auRadii.hit * 2.1;
for (let index = 0; index < cityBubbles.length; index += 1) {
  const bubble = cityBubbles[index];
  for (let otherIndex = 0; otherIndex < index; otherIndex += 1) {
    const other = cityBubbles[otherIndex];
    if (bubble.country !== other.country) continue;
    const dx = bubble.x - other.x;
    const dy = bubble.y - other.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    if (dist >= minGap) continue;
    const push = (minGap - dist) / 2;
    bubble.x = round(bubble.x + (dx / dist) * push);
    bubble.y = round(bubble.y + (dy / dist) * push);
  }
}

for (const bubble of cityBubbles) {
  const size = bubble.country === 'HK' ? hkRadii : bubble.country === 'AU' ? auRadii : worldRadii;
  bubble.r = size.r;
  bubble.hit = size.hit;
}

function centroidOf(shape) {
  const [x, y] = detail.centroid(shape);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return [round(x), round(y)];
}

const NUMERIC = {
  NZ: '554', GB: '826', US: '840', CA: '124', SG: '702', JP: '392', KR: '410', TW: '158', CN: '156',
  MO: '446', IN: '356', ID: '360', MY: '458', PH: '608', TH: '764', VN: '704', DE: '276', FR: '250',
  NL: '528', IE: '372', IT: '380', ES: '724', SE: '752', NO: '578', DK: '208', FI: '246', CH: '756',
  BE: '056', AT: '040', PL: '616', PT: '620', GR: '300', CZ: '203', ZA: '710', AE: '784', BR: '076',
  MX: '484', AR: '032',
};
function shapeFor(code) {
  if (code === 'AU') return australia;
  if (code === 'HK') return hongKong;
  const id = NUMERIC[code];
  if (!id) return null;
  return largest(detailed.features, id) ?? largest(coarse.features, id);
}
const countryBubbles = [];
for (const [code, count] of countryCounts) {
  const shape = shapeFor(code);
  const point = shape ? centroidOf(shape) : null;
  if (!point) throw new Error(`No map position for country ${code}. Add it to the map script.`);
  countryBubbles.push({ code, count, x: point[0], y: point[1], ...worldRadii });
}

const hkBubbles = cityBubbles
  .filter((item) => item.country === 'HK')
  .map((item) => ({ ...item, ...hkRadii }));

const land = [];
for (const item of land110) {
  const d = outline(item);
  if (d) land.push({ code: '', d });
}
const auPath = detail(australia);
const hkPath = detail(hongKong);
if (!auPath || !hkPath) throw new Error('Could not draw Australia or Hong Kong.');
land.push({ code: 'AU', d: auPath });
land.push({ code: 'HK', d: hkPath });

const [auCx, auCy] = detail.centroid(australia);
for (const bubble of cityBubbles.filter((item) => item.country === 'AU')) {
  let x = bubble.x;
  let y = bubble.y;
  for (let step = 0; step < 24; step += 1) {
    const lonLat = projection.invert([x, y]);
    if (lonLat && geoContains(australia, lonLat)) break;
    x += (auCx - x) * 0.06;
    y += (auCy - y) * 0.06;
  }
  bubble.x = round(x);
  bubble.y = round(y);
}

const outDir = join(root, 'src/generated');
mkdirSync(outDir, { recursive: true });
const map = {
  attribution: 'Natural Earth',
  views: { world: worldView.viewBox, au: auView.viewBox, hk: hkView.viewBox },
  land,
  bubbles: {
    city: cityBubbles.filter((item) => item.country !== 'HK'),
    country: countryBubbles,
    hk: hkBubbles,
  },
};
writeFileSync(join(outDir, 'map.json'), JSON.stringify(map));
console.log(
  `Wrote world map (${land.length} shapes, ${map.bubbles.city.length} city bubbles, ${countryBubbles.length} country bubbles, ${Buffer.byteLength(JSON.stringify(map))} bytes).`,
);
console.log(`Views: world ${worldView.viewBox}; AU ${auView.viewBox}; HK ${hkView.viewBox}`);
