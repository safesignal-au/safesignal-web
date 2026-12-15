import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoContains, geoNaturalEarth1, geoPath } from 'd3-geo';

// Country outlines are Natural Earth 1:50m admin-0 (public domain), via world-atlas.
// One world drawing is cropped with a viewBox: Australia (with its neighbours), Hong Kong, or the whole world.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const atlas = require('world-atlas/countries-50m.json');
const countries = feature(atlas, atlas.objects.countries);
const places = JSON.parse(readFileSync(join(root, 'src/data/places.json'), 'utf8'));

const width = 960;
const height = 560;
const landFeatures = countries.features.filter((item) => item.geometry);
const fitFeatures = landFeatures.filter((item) => item.id !== '010');
const projection = geoNaturalEarth1().fitExtent(
  [
    [10, 12],
    [width - 10, height - 36],
  ],
  { type: 'FeatureCollection', features: fitFeatures },
);
const path = geoPath(projection);
path.digits(1);

function round(value) {
  return Math.round(value * 10) / 10;
}

function compactPath(d) {
  return d
    .split(/(?=[MZ])/)
    .map((part) => {
      if (part[0] !== 'M') return '';
      const nums = part.slice(1).trim().split(/[\s,L]+/).filter(Boolean).map(Number);
      const points = [];
      for (let i = 0; i < nums.length; i += 2) points.push([nums[i], nums[i + 1]]);
      if (points.length < 2) return '';
      const span = Math.max(...points.map((point) => point[0])) - Math.min(...points.map((point) => point[0]));
      const minGap = span < 24 ? 0.04 : 0.45;
      const kept = [];
      for (const point of points) {
        const previous = kept[kept.length - 1];
        if (previous && Math.hypot(point[0] - previous[0], point[1] - previous[1]) < minGap) continue;
        kept.push(point);
      }
      if (kept.length < 2) return '';
      return `M${kept.map(([x, y]) => `${x},${y}`).join('L')}Z`;
    })
    .join('');
}

const australia = landFeatures.find((item) => item.id === '036' && item.geometry.type === 'MultiPolygon');
const hongKong = landFeatures.find((item) => item.id === '344');
if (!australia) throw new Error('Natural Earth Australia polygon (id 036) was not found.');
if (!hongKong) throw new Error('Natural Earth Hong Kong polygon (id 344) was not found.');

for (const [name, lon, lat] of [
  ['Sydney', 151.2093, -33.8688],
  ['Melbourne', 144.9631, -37.8136],
  ['Canberra', 149.13, -35.2809],
  ['Perth', 115.8605, -31.9505],
  ['Tasmania', 147.0, -42.0],
  ['Cape York', 142.5, -11.7],
]) {
  if (!geoContains(australia, [lon, lat])) {
    throw new Error(`${name} (${lat}, ${lon}) is not inside the simplified Australia outline.`);
  }
}
if (!geoContains(hongKong, [114.15, 22.28])) {
  throw new Error('Hong Kong Island is not inside the simplified Hong Kong outline.');
}

function project(lon, lat) {
  const point = projection([lon, lat]);
  if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
    throw new Error(`Could not project ${lat}, ${lon}`);
  }
  return [round(point[0]), round(point[1])];
}

function viewContaining(coords) {
  const points = coords.map(([lon, lat]) => projection([lon, lat]));
  let x0 = Math.min(...points.map((point) => point[0]));
  let y0 = Math.min(...points.map((point) => point[1]));
  let x1 = Math.max(...points.map((point) => point[0]));
  let y1 = Math.max(...points.map((point) => point[1]));
  const padX = (x1 - x0) * 0.06;
  const padY = (y1 - y0) * 0.06;
  x0 -= padX;
  x1 += padX;
  y0 -= padY;
  y1 += padY;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  let boxWidth = x1 - x0;
  let boxHeight = y1 - y0;
  const aspect = width / height;
  if (boxWidth / boxHeight < aspect) boxWidth = boxHeight * aspect;
  else boxHeight = boxWidth / aspect;
  return {
    w: round(boxWidth),
    h: round(boxHeight),
    viewBox: `${round(cx - boxWidth / 2)} ${round(cy - boxHeight / 2)} ${round(boxWidth)} ${round(boxHeight)}`,
  };
}

const [[auX0, auY0], [auX1, auY1]] = path.bounds(australia);
const auCorners = [
  projection.invert([auX0, auY0]),
  projection.invert([auX1, auY0]),
  projection.invert([auX0, auY1]),
  projection.invert([auX1, auY1]),
];
const auView = viewContaining([
  ...auCorners,
  [103.8, 1.35],
  [106.85, -6.2],
  [140.7, -2.53],
  [147.18, -9.48],
  [174.76, -36.85],
  [170.5, -45.87],
]);
const hkView = viewContaining([
  [112.4, 21.5],
  [115.4, 21.5],
  [112.4, 23.5],
  [115.4, 23.5],
  [113.54, 22.19],
  [114.17, 22.32],
]);
const worldView = { w: width, h: height, viewBox: `0 0 ${width} ${height}` };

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
  if (item.city) {
    const key = `${item.country}:${item.city}`;
    cityCounts.set(key, (cityCounts.get(key) ?? 0) + 1);
  }
}

function radii(view) {
  return {
    r: round(Math.max(view.w * 0.015, 0.22)),
    hit: round(Math.max(view.w * 0.026, 0.36)),
  };
}
const auRadii = radii(auView);
const hkRadii = radii(hkView);
const worldRadii = radii(worldView);

const cityBubbles = [];
for (const [key, count] of cityCounts) {
  const [country, name] = key.split(':');
  const city = places.cities[name];
  if (!city) throw new Error(`No coordinates for city ${name}`);
  const [x, y] = project(city.lon, city.lat);
  const size = country === 'HK' ? hkRadii : country === 'AU' ? auRadii : worldRadii;
  cityBubbles.push({ slug: citySlug(name), country, count, x, y, ...size });
}

const NUMERIC = {
  AU: '036', HK: '344', NZ: '554', GB: '826', US: '840', CA: '124', SG: '702', JP: '392', KR: '410',
  TW: '158', CN: '156', MO: '446', IN: '356', ID: '360', MY: '458', PH: '608', TH: '764', VN: '704',
  DE: '276', FR: '250', NL: '528', IE: '372', IT: '380', ES: '724', SE: '752', NO: '578', DK: '208',
  FI: '246', CH: '756', BE: '056', AT: '040', PL: '616', PT: '620', GR: '300', CZ: '203', ZA: '710',
  AE: '784', BR: '076', MX: '484', AR: '032',
};
function shapeFor(code) {
  const id = NUMERIC[code];
  if (!id) return null;
  return landFeatures.find((item) => item.id === id && item.geometry.type === 'MultiPolygon')
    ?? landFeatures.find((item) => item.id === id);
}
const countryBubbles = [];
for (const [code, count] of countryCounts) {
  const shape = shapeFor(code);
  if (!shape) throw new Error(`No map shape for country ${code}.`);
  const [x, y] = path.centroid(shape);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`No map position for country ${code}.`);
  countryBubbles.push({ code, count, x: round(x), y: round(y), ...worldRadii });
}

const codeFor = (id) => (id === '036' ? 'AU' : id === '344' ? 'HK' : '');
const land = [];
for (const item of landFeatures) {
  const drawn = path(item);
  const d = drawn ? compactPath(drawn) : '';
  if (d) land.push({ code: codeFor(item.id), d });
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
    hk: cityBubbles.filter((item) => item.country === 'HK'),
  },
};
writeFileSync(join(outDir, 'map.json'), JSON.stringify(map));
const bytes = Buffer.byteLength(JSON.stringify(map));
console.log(`Wrote 1:50m world map (${land.length} shapes, ${bytes} bytes).`);
console.log(`Views: world ${worldView.viewBox}; AU ${auView.viewBox}; HK ${hkView.viewBox}`);
for (const bubble of cityBubbles) {
  console.log(`Pin ${bubble.slug} ${bubble.x},${bubble.y} r=${bubble.r}`);
}
