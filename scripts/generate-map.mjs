import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { gunzipSync } from 'node:zlib';
import { feature } from 'topojson-client';
import { geoContains, geoMercator, geoPath } from 'd3-geo';

// One Web Mercator world, clipped to 58°S–84°N so Greenland and northern Canada
// stay in frame and Antarctica does not. Australia, New Zealand, Hong Kong and
// their neighbours use Natural Earth 1:10m. The rest of the world uses 1:50m.
// Views only change the SVG viewBox. Natural Earth data is public domain.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const width = 960;
const height = 560;
const SOUTH = -58;
const NORTH = 84;

const FOCUS_ID = {
  '036': 'AU',
  '554': 'NZ',
  '598': 'PG',
  '360': 'ID',
  '626': 'TL',
  '458': 'MY',
  '702': 'SG',
  '096': 'BN',
  '608': 'PH',
  '090': 'SB',
  '548': 'VU',
  '540': 'NC',
  '242': 'FJ',
  '344': 'HK',
  '446': 'MO',
  '156': 'CN',
  '158': 'TW',
  '764': 'TH',
  '704': 'VN',
};

// ISO 3166-1 alpha-2 to numeric, for matching world-atlas 1:50m country ids.
const ISO_NUMERIC = {
  AU: '036', NZ: '554', GB: '826', US: '840', CA: '124', SG: '702', JP: '392', KR: '410',
  TW: '158', CN: '156', HK: '344', MO: '446', IN: '356', ID: '360', MY: '458', PH: '608',
  TH: '764', VN: '704', DE: '276', FR: '250', NL: '528', IE: '372', IT: '380', ES: '724',
  SE: '752', NO: '578', DK: '208', FI: '246', CH: '756', BE: '056', AT: '040', PL: '616',
  PT: '620', GR: '300', CZ: '203', ZA: '710', AE: '784', BR: '076', MX: '484', AR: '032',
};
const atlas = require('world-atlas/countries-50m.json');
const countries50 = feature(atlas, atlas.objects.countries);
const focus = JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/ne-10m-focus.json.gz'))));
const places = JSON.parse(readFileSync(join(root, 'src/data/places.json'), 'utf8'));

function clipRing(ring, limit, keepAbove) {
  if (!ring || ring.length < 2) return [];
  const inside = (point) => (keepAbove ? point[1] >= limit : point[1] <= limit);
  const crossing = (a, b) => {
    const dy = b[1] - a[1] || 1e-12;
    const t = (limit - a[1]) / dy;
    return [a[0] + (b[0] - a[0]) * t, limit];
  };
  const out = [];
  for (let i = 0; i < ring.length - 1; i += 1) {
    const a = ring[i];
    const b = ring[i + 1];
    const aIn = inside(a);
    const bIn = inside(b);
    if (aIn && bIn) out.push(a);
    else if (aIn && !bIn) out.push(a, crossing(a, b));
    else if (!aIn && bIn) out.push(crossing(a, b));
  }
  if (out.length < 3) return [];
  const first = out[0];
  const last = out[out.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) out.push([first[0], first[1]]);
  return out;
}

function clipGeometry(geometry) {
  const clipOne = (ring) => clipRing(clipRing(ring, SOUTH, true), NORTH, false);
  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates.map(clipOne).filter((ring) => ring.length >= 4);
    return rings.length ? { type: 'Polygon', coordinates: rings } : null;
  }
  if (geometry.type === 'MultiPolygon') {
    const polygons = [];
    for (const polygon of geometry.coordinates) {
      const rings = polygon.map(clipOne).filter((ring) => ring.length >= 4);
      if (rings.length) polygons.push(rings);
    }
    return polygons.length ? { type: 'MultiPolygon', coordinates: polygons } : null;
  }
  return null;
}

const detailed = new Map(focus.features.map((item) => [item.properties.iso, item]));
const landInput = [];
for (const item of countries50.features) {
  if (!item.geometry || FOCUS_ID[String(item.id)]) continue;
  const geometry = clipGeometry(item.geometry);
  if (geometry) landInput.push({ code: '', focus: false, geometry });
}
for (const item of focus.features) {
  const geometry = clipGeometry(item.geometry);
  if (!geometry) continue;
  const iso = item.properties.iso;
  landInput.push({ code: iso === 'AU' || iso === 'HK' ? iso : '', focus: true, iso, geometry });
}

const projection = geoMercator().scale(1).translate([0, 0]);
const x0 = projection([-180, 0])[0];
const x1 = projection([180, 0])[0];
const yNorth = projection([0, NORTH])[1];
const ySouth = projection([0, SOUTH])[1];
const scale = Math.min((width - 16) / (x1 - x0), (height - 16) / (ySouth - yNorth));
projection.scale(scale).translate([width / 2 - scale * (x0 + x1) / 2, height / 2 - scale * (yNorth + ySouth) / 2]);

const path = geoPath(projection);
path.digits(2);

function round(value) {
  return Math.round(value * 10) / 10;
}

function parseSubpaths(d) {
  const subpaths = [];
  for (const part of d.split(/(?=[MZ])/)) {
    if (part[0] !== 'M') continue;
    const nums = part.slice(1).trim().split(/[\s,L]+/).filter(Boolean).map(Number);
    const points = [];
    for (let i = 0; i < nums.length; i += 2) {
      if (Number.isFinite(nums[i]) && Number.isFinite(nums[i + 1])) points.push([nums[i], nums[i + 1]]);
    }
    if (points.length >= 2) subpaths.push(points);
  }
  return subpaths;
}

function rdp(points, epsilon) {
  if (points.length <= 3) return points.slice();
  const keep = new Array(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  const limit = epsilon * epsilon;
  while (stack.length) {
    const [start, end] = stack.pop();
    const [x1, y1] = points[start];
    const [x2, y2] = points[end];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length2 = dx * dx + dy * dy || 1;
    let max = 0;
    let index = -1;
    for (let i = start + 1; i < end; i += 1) {
      const [x, y] = points[i];
      const t = ((x - x1) * dx + (y - y1) * dy) / length2;
      const px = x1 + t * dx;
      const py = y1 + t * dy;
      const dist = (x - px) ** 2 + (y - py) ** 2;
      if (dist > max) {
        max = dist;
        index = i;
      }
    }
    if (max > limit && index !== -1) {
      keep[index] = true;
      stack.push([start, index], [index, end]);
    }
  }
  return points.filter((_, index) => keep[index]);
}

function simplifyPath(d, epsilon, places) {
  const factor = 10 ** places;
  const snap = (value) => Math.round(value * factor) / factor;
  return parseSubpaths(d)
    .map((points) => {
      const span = Math.max(...points.map((point) => point[0])) - Math.min(...points.map((point) => point[0]));
      const tolerance = span < 18 ? Math.min(epsilon, 0.05) : epsilon;
      const kept = rdp(points, tolerance);
      if (kept.length < 3) return '';
      return `M${kept.map(([x, y]) => `${snap(x)},${snap(y)}`).join('L')}Z`;
    })
    .join('');
}

function eastmost(geometry, lat, window = 0.35) {
  let best = -Infinity;
  const visit = (coord) => {
    if (typeof coord[0] !== 'number') {
      coord.forEach(visit);
      return;
    }
    const [lon, pointLat] = coord;
    if (Math.abs(pointLat - lat) <= window && lon > best) best = lon;
  };
  visit(geometry.coordinates);
  return best;
}

const australia = landInput.find((item) => item.iso === 'AU');
if (!australia) throw new Error('Natural Earth 1:10m Australia was not found.');
const hongKong = landInput.find((item) => item.iso === 'HK');
if (!hongKong) throw new Error('Natural Earth 1:10m Hong Kong was not found.');

const queensland = [
  ['Cairns', -16.92, 145.9],
  ['Townsville', -19.26, 147.4],
  ['Mackay', -21.14, 149.2],
  ['Rockhampton', -23.38, 151.0],
  ['Brisbane', -27.47, 153.4],
];
for (const [name, lat, minEast] of queensland) {
  const east = eastmost(australia.geometry, lat);
  if (east < minEast) {
    throw new Error(`${name}: the Natural Earth coast only reaches ${east.toFixed(2)}°E, expected at least ${minEast}°E.`);
  }
}
for (const [name, lon, lat] of [
  ['behind Cairns', 145.55, -16.95],
  ['behind Townsville', 146.6, -19.3],
  ['behind Mackay', 148.9, -21.2],
  ['behind Rockhampton', 150.2, -23.4],
  ['behind Brisbane', 152.7, -27.5],
]) {
  if (!geoContains({ type: 'Feature', geometry: australia.geometry }, [lon, lat])) {
    throw new Error(`${name} has fallen outside the Australia polygon.`);
  }
}
for (const [name, lon, lat] of [
  ['Gulf of Carpentaria', 139.8, -15.2],
  ['Great Australian Bight', 128.5, -33.6],
  ['West of Shark Bay', 112.2, -25.8],
]) {
  if (geoContains({ type: 'Feature', geometry: australia.geometry }, [lon, lat])) {
    throw new Error(`${name} is filled in. The coastline has been cut across.`);
  }
}
if (!geoContains({ type: 'Feature', geometry: australia.geometry }, [147.0, -42.0])) {
  throw new Error('Tasmania is missing from the Australia polygon.');
}
if (!geoContains({ type: 'Feature', geometry: hongKong.geometry }, [114.15, 22.28])) {
  throw new Error('Hong Kong Island is missing from the Hong Kong polygon.');
}

function project(lon, lat) {
  const point = projection([lon, lat]);
  if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
    throw new Error(`Could not project ${lat}, ${lon}`);
  }
  return [round(point[0]), round(point[1])];
}

function viewFromBounds(left, top, right, bottom, pad) {
  const padX = (right - left) * pad;
  const padY = (bottom - top) * pad;
  left -= padX;
  right += padX;
  top -= padY;
  bottom += padY;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  let boxWidth = right - left;
  let boxHeight = bottom - top;
  if (boxWidth / boxHeight < frameAspect) boxWidth = boxHeight * frameAspect;
  else boxHeight = boxWidth / frameAspect;
  return {
    w: round(boxWidth),
    h: round(boxHeight),
    viewBox: `${round(cx - boxWidth / 2)} ${round(cy - boxHeight / 2)} ${round(boxWidth)} ${round(boxHeight)}`,
  };
}

function viewContaining(coords) {
  const points = coords.map(([lon, lat]) => projection([lon, lat]));
  return viewFromBounds(
    Math.min(...points.map((point) => point[0])),
    Math.min(...points.map((point) => point[1])),
    Math.max(...points.map((point) => point[0])),
    Math.max(...points.map((point) => point[1])),
    0.05,
  );
}

const landCollection = {
  type: 'FeatureCollection',
  features: landInput.map((item) => ({ type: 'Feature', properties: {}, geometry: item.geometry })),
};
const [[landLeft, landTop], [landRight, landBottom]] = path.bounds(landCollection);
const frameAspect = (landRight - landLeft) / (landBottom - landTop);
const worldView = viewFromBounds(landLeft, landTop, landRight, landBottom, 0.015);

for (const [name, lon, lat] of [
  ['northern Greenland', -40, 83.2],
  ['northern Canada', -80, 82.5],
  ['Scandinavia', 25, 71],
  ['Alaska', -156, 71],
  ['Cape Horn', -67.2, -55.9],
  ['New Zealand', 174.7, -41.3],
]) {
  const [x, y] = project(lon, lat);
  const [vx, vy, vw, vh] = worldView.viewBox.split(' ').map(Number);
  if (x < vx || x > vx + vw || y < vy || y > vy + vh) {
    throw new Error(`${name} is outside the world view.`);
  }
}

const [[auLeft, auTop], [auRight, auBottom]] = path.bounds({ type: 'Feature', geometry: australia.geometry });
const auView = viewContaining([
  projection.invert([auLeft, auTop]),
  projection.invert([auRight, auTop]),
  projection.invert([auLeft, auBottom]),
  projection.invert([auRight, auBottom]),
  [103.8, 1.35],
  [106.85, -6.2],
  [140.7, -2.5],
  [147.2, -9.5],
  [174.76, -36.85],
  [170.5, -45.87],
]);
const hkView = viewContaining([
  [113.82, 22.08],
  [114.48, 22.08],
  [113.82, 22.62],
  [114.48, 22.62],
]);
const nzShape = landInput.find((item) => item.iso === 'NZ');
if (!nzShape) throw new Error('Natural Earth 1:10m New Zealand was not found.');
const [[nzLeft, nzTop], [nzRight, nzBottom]] = path.bounds({ type: 'Feature', geometry: nzShape.geometry });
const nzView = viewFromBounds(nzLeft, nzTop, nzRight, nzBottom, 0.08);

const ISO_NUM = {
  AU: '036', HK: '344', NZ: '554', GB: '826', US: '840', CA: '124', SG: '702', JP: '392', KR: '410',
  TW: '158', CN: '156', MO: '446', IN: '356', ID: '360', MY: '458', PH: '608', TH: '764', VN: '704',
  DE: '276', FR: '250', NL: '528', IE: '372', IT: '380', ES: '724', SE: '752', NO: '578', DK: '208',
  FI: '246', CH: '756', BE: '056', AT: '040', PL: '616', PT: '620', GR: '300', CZ: '203', ZA: '710',
  AE: '784', BR: '076', MX: '484', AR: '032',
};
function geometryFor(code) {
  const detailed = landInput.find((item) => item.iso === code);
  if (detailed) return detailed.geometry;
  const id = ISO_NUM[code];
  const coarse = countries50.features.find((item) => String(item.id) === id);
  return coarse ? clipGeometry(coarse.geometry) : null;
}
const extraViews = { nz: nzView };
for (const [continent, meta] of Object.entries(places.continents)) {
  const codes = Object.entries(places.countries)
    .filter(([, country]) => country.continent === continent)
    .map(([code]) => code);
  const features = codes.map(geometryFor).filter(Boolean).map((geometry) => ({ type: 'Feature', properties: {}, geometry }));
  if (!features.length) continue;
  const [[left, top], [right, bottom]] = path.bounds({ type: 'FeatureCollection', features });
  extraViews[continent] = viewFromBounds(left, top, right, bottom, 0.04);
}
for (const code of Object.keys(places.countries)) {
  if (code === 'AU' || code === 'HK' || code === 'NZ') continue;
  const geometry = geometryFor(code);
  if (!geometry) continue;
  const [[left, top], [right, bottom]] = path.bounds({ type: 'Feature', properties: {}, geometry });
  extraViews[code.toLowerCase()] = viewFromBounds(left, top, right, bottom, 0.12);
}

const referenceD = path({ type: 'Feature', geometry: australia.geometry });
const land = [];
for (const item of landInput) {
  const drawn = path({ type: 'Feature', geometry: item.geometry });
  if (!drawn) continue;
  const epsilon = item.iso === 'HK' || item.iso === 'MO' ? 0.004 : item.iso === 'CN' ? 0.008 : item.focus ? 0.12 : 0.85;
  const d = simplifyPath(drawn, epsilon, item.focus ? 2 : 1);
  if (d) land.push({ code: item.code, d });
}

function pathEast(d, lat) {
  let best = -Infinity;
  for (const points of parseSubpaths(d)) {
    for (const point of points) {
      const coord = projection.invert(point);
      if (!coord) continue;
      if (Math.abs(coord[1] - lat) <= 0.35 && coord[0] > best) best = coord[0];
    }
  }
  return best;
}

const australiaPath = land.filter((item) => item.code === 'AU').map((item) => item.d).join('');
for (const [name, lat, minEast] of queensland) {
  const east = pathEast(australiaPath, lat);
  const source = eastmost(australia.geometry, lat);
  if (east < minEast || source - east > 0.35) {
    throw new Error(
      `${name}: drawn coast reaches ${east.toFixed(2)}°E but the Natural Earth coast reaches ${source.toFixed(2)}°E.`,
    );
  }
}

function citySlug(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function bubbleMetrics(count, font, minRadius = 0) {
  const digits = String(count).length;
  const textWidth = font * (0.62 * digits + 0.28);
  let radius = Math.max(textWidth, font * 1.05) / 2 + font * 0.42;
  let size = font;
  if (radius < minRadius) {
    size *= minRadius / radius;
    radius = minRadius;
  }
  const r = round(radius);
  return { r, fontSize: round(size), hit: r };
}

function separate(bubbles) {
  for (let pass = 0; pass < 60; pass += 1) {
    let moved = false;
    for (let i = 0; i < bubbles.length; i += 1) {
      for (let j = i + 1; j < bubbles.length; j += 1) {
        const a = bubbles[i];
        const b = bubbles[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const need = a.r + b.r + Math.max(a.fontSize, b.fontSize) * 0.55;
        if (dist >= need) continue;
        const push = (need - dist) / 2;
        dx /= dist;
        dy /= dist;
        a.x = round(a.x - dx * push);
        a.y = round(a.y - dy * push);
        b.x = round(b.x + dx * push);
        b.y = round(b.y + dy * push);
        moved = true;
      }
    }
    if (!moved) break;
  }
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

const cityFont = round(auView.w / 42);
const worldFont = round(worldView.w / 62);
const hkFont = round(hkView.w / 18);
const cityBubbles = [];
for (const [key, count] of cityCounts) {
  const [country, name] = key.split(':');
  const city = places.cities[name];
  if (!city) throw new Error(`No coordinates for city ${name}`);
  const [x, y] = project(city.lon, city.lat);
  const font = country === 'HK' ? hkFont : cityFont;
  const minRadius = country === 'HK' ? hkView.w * 0.07 : 0;
  cityBubbles.push({ slug: citySlug(name), country, count, x, y, ...bubbleMetrics(count, font, minRadius) });
}
separate(cityBubbles.filter((item) => item.country === 'AU'));
separate(cityBubbles.filter((item) => item.country === 'HK'));

const countryBubbles = [];
for (const [code, count] of countryCounts) {
  const numeric = ISO_NUMERIC[code];
  const shape =
    code === 'AU'
      ? australia.geometry
      : code === 'HK'
        ? hongKong.geometry
        : detailed.get(code)?.geometry ?? countries50.features.find((item) => String(item.id) === numeric)?.geometry ?? null;
  if (!shape) throw new Error(`No map shape for country ${code}.`);
  const [x, y] = path.centroid({ type: 'Feature', geometry: shape });
  countryBubbles.push({ code, count, x: round(x), y: round(y), ...bubbleMetrics(count, worldFont) });
}
separate(countryBubbles);

const outDir = join(root, 'src/generated');
mkdirSync(outDir, { recursive: true });
const map = {
  attribution: 'Natural Earth',
  projection: 'mercator',
  views: {
    world: worldView.viewBox,
    au: auView.viewBox,
    hk: hkView.viewBox,
    ...Object.fromEntries(Object.entries(extraViews).map(([key, view]) => [key, view.viewBox])),
  },
  land,
  bubbles: {
    city: cityBubbles.filter((item) => item.country !== 'HK'),
    country: countryBubbles,
    hk: cityBubbles.filter((item) => item.country === 'HK'),
  },
};
const payload = JSON.stringify(map);
writeFileSync(join(outDir, 'map.json'), payload);
writeFileSync(join(outDir, 'map-frame.css'), `.map-canvas { aspect-ratio: ${worldView.w} / ${worldView.h}; }\n`);
const markers = [
  ['Cairns', 145.7781, -16.9186],
  ['Townsville', 146.8169, -19.259],
  ['Mackay', 149.1868, -21.1411],
  ['Rockhampton', 150.5117, -23.3791],
  ['Brisbane', 153.0251, -27.4698],
  ['Sydney', 151.2093, -33.8688],
  ['Canberra', 149.13, -35.2809],
  ['Melbourne', 144.9631, -37.8136],
].map(([name, lon, lat]) => {
  const [x, y] = project(lon, lat);
  return { name, x, y };
});
writeFileSync(
  join(outDir, 'map-reference.json'),
  JSON.stringify({
    viewBox: auView.viewBox,
    hkView: hkView.viewBox,
    width,
    height,
    australia: referenceD,
    site: australiaPath,
    markers,
  }),
);
const bytes = Buffer.byteLength(payload);
if (bytes > 600 * 1024) {
  throw new Error(`Map JSON is ${bytes} bytes, above the 600 KB limit.`);
}
console.log(`Wrote Mercator world map (${land.length} shapes, ${bytes} bytes).`);
console.log(`Views: world ${worldView.viewBox}; AU ${auView.viewBox}; HK ${hkView.viewBox}`);
for (const bubble of [...cityBubbles, ...countryBubbles]) {
  console.log(`Bubble ${bubble.slug || bubble.code} ${bubble.x},${bubble.y} r=${bubble.r} font=${bubble.fontSize}`);
}
