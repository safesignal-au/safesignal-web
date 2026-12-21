import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { gzipSync, gunzipSync } from 'node:zlib';
import { feature } from 'topojson-client';
import { geoContains, geoMercator, geoPath } from 'd3-geo';

// One Web Mercator world, clipped to 58°S–84°N so Greenland and northern Canada
// stay in frame and Antarctica does not. The opening world view uses Natural Earth
// 1:10m for Australia, New Zealand, Hong Kong and their neighbours, and 1:50m
// elsewhere. Each regional zoom loads a 1:10m coastline clipped to that view.
// Natural Earth data is public domain.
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

function simplifyPath(d, epsilon, places, minSpan = 0) {
  const factor = 10 ** places;
  const snap = (value) => Math.round(value * factor) / factor;
  return parseSubpaths(d)
    .map((points) => {
    const kept = rdp(points, epsilon);
    if (kept.length < 3) return '';
    const pieces = [[]];
    for (const point of kept) {
      const piece = pieces[pieces.length - 1];
      const prev = piece[piece.length - 1];
      if (prev && Math.hypot(point[0] - prev[0], point[1] - prev[1]) > JUMP) pieces.push([point]);
      else piece.push(point);
    }
    return pieces
      .filter((piece) => {
        if (piece.length < 3) return false;
        if (!minSpan) return true;
        const xs = piece.map((point) => point[0]);
        const ys = piece.map((point) => point[1]);
        return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) >= minSpan;
      })
      .map((piece) => `M${piece.map(([x, y]) => `${snap(x)},${snap(y)}`).join('L')}Z`)
      .join('');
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

const JUMP = 140;

function geometryParts(geometry) {
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  const parts = [];
  for (const polygon of polygons) {
    const ring = polygon[0];
    if (!ring) continue;
    let chunk = [];
    const flush = () => {
      if (chunk.length < 3) {
        chunk = [];
        return;
      }
      const xs = chunk.map((point) => point[0]);
      const ys = chunk.map((point) => point[1]);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      parts.push({ minX, minY, maxX, maxY, area: Math.max(0, maxX - minX) * Math.max(0, maxY - minY) });
      chunk = [];
    };
    let prev = null;
    for (const [lon, lat] of ring) {
      const point = projection([lon, lat]);
      if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) continue;
      if (prev && Math.hypot(point[0] - prev[0], point[1] - prev[1]) > JUMP) flush();
      chunk.push(point);
      prev = point;
    }
    flush();
  }
  return parts.filter((part) => part.area > 0.05);
}

function unionParts(parts) {
  return parts.reduce(
    (box, part) => ({
      minX: Math.min(box.minX, part.minX),
      minY: Math.min(box.minY, part.minY),
      maxX: Math.max(box.maxX, part.maxX),
      maxY: Math.max(box.maxY, part.maxY),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );
}

/** Fit a country from its largest land mass, ignoring antimeridian jumps and distant scraps. */
function fitGeometry(geometry, pad = 0.16) {
  const parts = geometryParts(geometry);
  if (!parts.length) return null;
  const core = parts.reduce((best, part) => (part.area > best.area ? part : best));
  const selected = [core];
  let grew = true;
  while (grew) {
    grew = false;
    const box = unionParts(selected);
    const reach = Math.max(box.maxX - box.minX, box.maxY - box.minY, 8) * 0.65;
    for (const part of parts) {
      if (selected.includes(part)) continue;
      if (part.area < Math.max(1.2, core.area * 0.004)) continue;
      const cx = (part.minX + part.maxX) / 2;
      const cy = (part.minY + part.maxY) / 2;
      if (cx >= box.minX - reach && cx <= box.maxX + reach && cy >= box.minY - reach && cy <= box.maxY + reach) {
        selected.push(part);
        grew = true;
      }
    }
  }
  const box = unionParts(selected);
  return viewFromBounds(box.minX, box.minY, box.maxX, box.maxY, pad);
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

const auView = fitGeometry(australia.geometry, 0.14);
const hkView = fitGeometry(hongKong.geometry, 0.22);
const nzShape = landInput.find((item) => item.iso === 'NZ');
if (!nzShape) throw new Error('Natural Earth 1:10m New Zealand was not found.');
const nzView = fitGeometry(nzShape.geometry, 0.16);
if (!auView || !hkView || !nzView) throw new Error('Could not fit Australia, Hong Kong, or New Zealand.');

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
function unionViews(views, pad) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const view of views) {
    const [x, y, w, h] = view.viewBox.split(' ').map(Number);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }
  return viewFromBounds(minX, minY, maxX, maxY, pad);
}

const extraViews = { nz: nzView };
for (const [continent] of Object.entries(places.continents)) {
  const fitted = Object.entries(places.countries)
    .filter(([, country]) => country.continent === continent)
    .map(([code]) => geometryFor(code))
    .filter(Boolean)
    .map((geometry) => fitGeometry(geometry, 0.02))
    .filter(Boolean);
  if (fitted.length) extraViews[continent] = unionViews(fitted, 0.06);
}
for (const code of Object.keys(places.countries)) {
  if (code === 'AU' || code === 'HK' || code === 'NZ') continue;
  const geometry = geometryFor(code);
  if (!geometry) continue;
  const fitted = fitGeometry(geometry, 0.18);
  if (fitted) extraViews[code.toLowerCase()] = fitted;
}

const referenceD = path({ type: 'Feature', geometry: australia.geometry });
const land = [];
for (const item of landInput) {
  const drawn = path({ type: 'Feature', geometry: item.geometry });
  if (!drawn) continue;
  const [[x0, y0], [x1, y1]] = path.bounds({ type: 'Feature', geometry: item.geometry });
  const span = Math.max(x1 - x0, y1 - y0);
  const detailed = item.iso === 'AU' || item.iso === 'HK' || item.iso === 'MO';
  // Australia and Hong Kong stay on the 1:10m coast. Every other country keeps
  // enough of the 1:50m line that the default world view is smooth, not blocky.
  const epsilon = detailed
    ? item.iso === 'AU'
      ? 0.22
      : 0.04
    : Math.min(1.05, Math.max(0.42, span * 0.0018));
  const d = simplifyPath(drawn, epsilon, 1, detailed ? 0 : 0.22);
  if (d) land.push({ code: item.code, d });
}

function closeRing(ring) {
  if (!ring.length) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) return ring.concat([[first[0], first[1]]]);
  return ring;
}

function splitAntimeridian(ring) {
  const closed = closeRing(ring);
  const parts = [];
  let chunk = [closed[0]];
  for (let i = 1; i < closed.length; i += 1) {
    const point = closed[i];
    if (Math.abs(point[0] - chunk[chunk.length - 1][0]) > 180) {
      if (chunk.length >= 4) parts.push(closeRing(chunk));
      chunk = [point];
    } else chunk.push(point);
  }
  if (chunk.length >= 4) parts.push(closeRing(chunk));
  return parts;
}

function clipRingToBox(ring, box) {
  let points = closeRing(ring);
  const edges = ['left', 'right', 'bottom', 'top'];
  for (const edge of edges) {
    if (points.length < 4) return [];
    const next = [];
    const inside = (point) => {
      if (edge === 'left') return point[0] >= box.minLon;
      if (edge === 'right') return point[0] <= box.maxLon;
      if (edge === 'bottom') return point[1] >= box.minLat;
      return point[1] <= box.maxLat;
    };
    const cross = (a, b) => {
      const dx = b[0] - a[0] || 1e-12;
      const dy = b[1] - a[1] || 1e-12;
      if (edge === 'left' || edge === 'right') {
        const x = edge === 'left' ? box.minLon : box.maxLon;
        return [x, a[1] + dy * ((x - a[0]) / dx)];
      }
      const y = edge === 'bottom' ? box.minLat : box.maxLat;
      return [a[0] + dx * ((y - a[1]) / dy), y];
    };
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const aIn = inside(a);
      const bIn = inside(b);
      if (aIn && bIn) next.push(a);
      else if (aIn && !bIn) next.push(a, cross(a, b));
      else if (!aIn && bIn) next.push(cross(a, b));
    }
    points = closeRing(next);
  }
  return points.length >= 4 ? points : [];
}

function geometryBounds(geometry) {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  const visit = (coord) => {
    if (typeof coord[0] === 'number') {
      minLon = Math.min(minLon, coord[0]);
      maxLon = Math.max(maxLon, coord[0]);
      minLat = Math.min(minLat, coord[1]);
      maxLat = Math.max(maxLat, coord[1]);
      return;
    }
    for (const child of coord) visit(child);
  };
  visit(geometry.coordinates);
  return { minLon, minLat, maxLon, maxLat };
}

function boundsHit(a, b) {
  return a.minLon <= b.maxLon && b.minLon <= a.maxLon && a.minLat <= b.maxLat && b.minLat <= a.maxLat;
}

function clipGeometryToBox(geometry, box) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  const kept = [];
  for (const polygon of polygons) {
    const outers = [];
    const holes = [];
    polygon.forEach((ring, index) => {
      const target = index === 0 ? outers : holes;
      for (const part of splitAntimeridian(ring)) {
        const clipped = clipRingToBox(part, box);
        if (clipped.length >= 4) target.push(clipped);
      }
    });
    if (outers.length === 1) kept.push([outers[0], ...holes]);
    else outers.forEach((outer) => kept.push([outer]));
  }
  if (!kept.length) return null;
  return kept.length === 1 ? { type: 'Polygon', coordinates: kept[0] } : { type: 'MultiPolygon', coordinates: kept };
}

function viewBoxToLonLat(viewBox) {
  const [x, y, w, h] = viewBox.split(' ').map(Number);
  const padX = w * 0.04;
  const padY = h * 0.04;
  const left = x - padX;
  const right = x + w + padX;
  const top = y - padY;
  const bottom = y + h + padY;
  const corner = (px, py) => {
    const point = projection.invert([px, py]);
    if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
      throw new Error(`Could not invert view ${viewBox}`);
    }
    return point;
  };
  const tl = corner(left, top);
  const tr = corner(right, top);
  const bl = corner(left, bottom);
  const br = corner(right, bottom);
  const minLat = Math.min(tl[1], tr[1], bl[1], br[1]);
  const maxLat = Math.max(tl[1], tr[1], bl[1], br[1]);
  const leftLon = Math.min(tl[0], bl[0]);
  const rightLon = Math.max(tr[0], br[0]);
  // A view that crosses the date line has a left edge east of its right edge.
  if (leftLon <= rightLon) return [{ minLon: leftLon, maxLon: rightLon, minLat, maxLat }];
  return [
    { minLon: leftLon, maxLon: 180, minLat, maxLat },
    { minLon: -180, maxLon: rightLon, minLat, maxLat },
  ];
}

const atlas10 = require('world-atlas/countries-10m.json');
const countries10 = feature(atlas10, atlas10.objects.countries);
// Natural Earth 1:10m draws Singapore as one coarse island. This extract is the
// same view with the islands and the Johor Strait, from geoBoundaries (CC BY 4.0).
const sgCoast = JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/sg-view-coast.json.gz'))));
const hkCoast = JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/hk-view-coast.json.gz'))));
const fineCoast = {
  jp: JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/zoom-jpn.json.gz')))),
  kr: JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/zoom-kor.json.gz')))),
  ie: JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/zoom-irl.json.gz')))),
  no: JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/zoom-nor.json.gz')))),
  nz: JSON.parse(gunzipSync(readFileSync(join(root, 'src/data/zoom-nzl.json.gz')))),
};
const isoByNumeric = new Map();
for (const [iso, numeric] of Object.entries(ISO_NUMERIC)) {
  isoByNumeric.set(String(numeric), iso);
  isoByNumeric.set(String(Number(numeric)), iso);
}
const countriesDetailed = countries10.features
  .filter((item) => item.geometry)
  .map((item) => ({
    iso: isoByNumeric.get(String(item.id)) || '',
    geometry: item.geometry,
    bounds: geometryBounds(item.geometry),
  }));

function clipToBoxes(geometry, boxes) {
  const parts = [];
  for (const box of boxes) {
    const clipped = clipGeometryToBox(geometry, box);
    if (!clipped) continue;
    const polygons = clipped.type === 'Polygon' ? [clipped.coordinates] : clipped.coordinates;
    parts.push(...polygons);
  }
  if (!parts.length) return null;
  return parts.length === 1 ? { type: 'Polygon', coordinates: parts[0] } : { type: 'MultiPolygon', coordinates: parts };
}

function coastForView(name, view) {
  const boxes = viewBoxToLonLat(view.viewBox);
  const digits = view.w < 8 ? 3 : view.w < 40 ? 2 : 1;
  path.digits(digits);
  let epsilon = Math.max(view.w / 900, 0.001);
  let minSpan = view.w / 450;
  let shapes = [];
  for (let attempt = 0; attempt < 5; attempt += 1) {
    shapes = [];
    const fine = fineCoast[name];
    const source = name === 'sg'
      ? sgCoast.features.map((item) => ({ iso: '', geometry: item.geometry, bounds: geometryBounds(item.geometry) }))
      : name === 'hk'
        ? hkCoast.features.map((item) => ({ iso: 'HK-COAST', geometry: item.geometry, bounds: geometryBounds(item.geometry) }))
        : countriesDetailed
            .filter((item) => !fine || item.iso !== name.toUpperCase())
            .concat(
              fine
                ? fine.features.map((item) => ({
                    iso: name.toUpperCase(),
                    geometry: item.geometry,
                    bounds: geometryBounds(item.geometry),
                  }))
                : [],
            );
    const epsilonFloor = name === 'hk' || name === 'sg' ? view.w / 2800 : view.w / 1400;
    if (attempt === 0) {
      epsilon = name === 'hk' ? epsilonFloor : Math.max(epsilonFloor, view.w / 1600);
      if (name === 'hk') minSpan = view.w / 1200;
    }
    for (const item of source) {
      const crossesDateLine = item.bounds.maxLon - item.bounds.minLon > 180;
      if (!crossesDateLine && !boxes.some((box) => boundsHit(item.bounds, box))) continue;
      const clipped = clipToBoxes(item.geometry, boxes);
      if (!clipped) continue;
      const drawn = path({ type: 'Feature', geometry: clipped });
      if (!drawn) continue;
      const d = simplifyPath(drawn, epsilon, digits, minSpan);
      if (!d) continue;
      let code = item.iso === 'AU' || item.iso === 'HK' ? item.iso : '';
      if (item.iso === 'HK-COAST') {
        const ring = item.geometry.type === 'Polygon' ? item.geometry.coordinates[0] : item.geometry.coordinates[0][0];
        let sx = 0;
        let sy = 0;
        const samples = Math.min(ring.length, 24);
        for (let s = 0; s < samples; s += 1) {
          const point = ring[Math.floor((s * ring.length) / samples)];
          sx += point[0];
          sy += point[1];
        }
        code = geoContains({ type: 'Feature', geometry: hongKong.geometry }, [sx / samples, sy / samples]) ? 'HK' : '';
      }
      shapes.push({ code, d });
    }
    const bytes = Buffer.byteLength(JSON.stringify(shapes));
    const limit = name === 'hk' || name === 'sg' ? 160 * 1024 : 100 * 1024;
    if (bytes <= limit || epsilon >= view.w / 500 || attempt === 4) return { shapes, bytes, epsilon, boxes };
    epsilon *= 1.45;
    minSpan *= 1.25;
  }
  return { shapes, bytes: 0, epsilon, boxes };
}

const regionDir = join(root, 'public', 'map-regions');
const regionViews = { au: auView, hk: hkView, ...extraViews };
const menuRegions = ['au', 'hk', 'ca', 'ie', 'jp', 'nz', 'no', 'sg', 'kr', 'tw', 'gb', 'us'];
function publishRegionCoasts() {
  rmSync(regionDir, { recursive: true, force: true });
  mkdirSync(regionDir, { recursive: true });
  rmSync(join(root, 'public', 'map-detail.json'), { force: true });
  const regionReport = {};
  let totalBytes = 0;
  for (const [name, view] of Object.entries(regionViews)) {
    const coast = coastForView(name, view);
    writeFileSync(join(regionDir, `${name}.json`), JSON.stringify(coast.shapes));
    totalBytes += coast.bytes;
    regionReport[name] = {
      shapes: coast.shapes.length,
      bytes: coast.bytes,
      points: coast.shapes.reduce((sum, shape) => sum + parseSubpaths(shape.d).reduce((count, part) => count + part.length, 0), 0),
      parts: coast.shapes.reduce((sum, shape) => sum + parseSubpaths(shape.d).length, 0),
    };
    console.log(`Region ${name}: ${regionReport[name].shapes} shapes, ${regionReport[name].parts} outlines, ${regionReport[name].points} points, ${regionReport[name].bytes} bytes`);
  }
  console.log(`Region files total ${totalBytes} bytes`);
  for (const name of menuRegions) {
  const report = regionReport[name];
  if (!report) throw new Error(`Missing zoomed coastline for ${name}`);
  if (report.points < 150) throw new Error(`${name} coastline has only ${report.points} points`);
  if ((name === 'hk' || name === 'sg') && report.parts < 4) {
    throw new Error(`${name} coastline has only ${report.parts} outlines; islands are missing`);
  }
  const [vx, vy, vw, vh] = regionViews[name].viewBox.split(' ').map(Number);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const shape of JSON.parse(readFileSync(join(regionDir, `${name}.json`), 'utf8'))) {
    for (const part of parseSubpaths(shape.d)) {
      for (const [px, py] of part) {
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
    }
  }
  if (maxX < vx || minX > vx + vw || maxY < vy || minY > vy + vh) {
    throw new Error(`${name} coastline does not overlap its zoom.`);
  }
  }
}
function zoomContains(iso, lon, lat) {
  const view = regionViews[iso.toLowerCase()];
  const item = countriesDetailed.find((entry) => entry.iso === iso);
  const clipped = item && clipToBoxes(item.geometry, viewBoxToLonLat(view.viewBox));
  if (!clipped || !geoContains({ type: 'Feature', geometry: clipped }, [lon, lat])) {
    throw new Error(`${iso} zoomed coastline no longer contains ${lat}, ${lon}.`);
  }
}
zoomContains('HK', 114.15, 22.28);
zoomContains('SG', 103.82, 1.35);
zoomContains('US', -77.04, 38.91);
zoomContains('NZ', 174.78, -41.29);
zoomContains('CA', -79.38, 43.65);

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

function textWidth(text, font) {
  let width = 0;
  for (const char of text) width += char.codePointAt(0) > 255 ? font : font * 0.56;
  return width;
}

function labelTexts(bubble) {
  if (bubble.code) {
    const country = places.countries[bubble.code];
    return [`${country.en} ${bubble.count}`, `${country['zh-hant']} ${bubble.count}`];
  }
  const name = Object.keys(places.cities).find((item) => citySlug(item) === bubble.slug);
  const city = places.cities[name];
  return [`${name} ${bubble.count}`, `${city['zh-hant']} ${bubble.count}`];
}

function labelBox(bubble) {
  const font = bubble.fontSize * 0.85;
  const width = Math.max(...labelTexts(bubble).map((text) => textWidth(text, font)));
  const x = bubble.x + bubble.r + bubble.fontSize * 0.35;
  const y = bubble.y + (bubble.labelDy || 0);
  return { l: x, r: x + width, t: y - font * 0.7, b: y + font * 0.45 };
}

function boxesOverlap(a, b) {
  return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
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
  for (const bubble of bubbles) bubble.labelDy = 0;
  for (let pass = 0; pass < 14; pass += 1) {
    let moved = false;
    for (let i = 0; i < bubbles.length; i += 1) {
      for (let j = i + 1; j < bubbles.length; j += 1) {
        const a = bubbles[i];
        const b = bubbles[j];
        const aLabel = labelBox(a);
        const bLabel = labelBox(b);
        const aCircle = { l: a.x - a.r, r: a.x + a.r, t: a.y - a.r, b: a.y + a.r };
        const bCircle = { l: b.x - b.r, r: b.x + b.r, t: b.y - b.r, b: b.y + b.r };
        if (!boxesOverlap(aLabel, bLabel) && !boxesOverlap(aLabel, bCircle) && !boxesOverlap(bLabel, aCircle)) {
          continue;
        }
        const step = round(Math.max(a.fontSize, b.fontSize) * 1.15);
        const cap = round(Math.max(a.fontSize, b.fontSize) * 3.4);
        const aMid = a.y + a.labelDy;
        const bMid = b.y + b.labelDy;
        if (aMid <= bMid) {
          a.labelDy = Math.max(-cap, round(a.labelDy - step));
          b.labelDy = Math.min(cap, round(b.labelDy + step));
        } else {
          b.labelDy = Math.max(-cap, round(b.labelDy - step));
          a.labelDy = Math.min(cap, round(a.labelDy + step));
        }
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
for (const [key, cityCount] of cityCounts) {
  const [country, name] = key.split(':');
  const city = places.cities[name];
  if (!city) throw new Error(`No coordinates for city ${name}`);
  // Hong Kong the city and Hong Kong the country are the same place. A claim
  // with no city still belongs in that count, so both bubbles use the country total.
  const count = places.countries[country]?.en === name ? countryCounts.get(country) : cityCount;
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

function expandViewForBubbles(view, bubbles) {
  if (!bubbles.length) return view;
  let current = view;
  for (let pass = 0; pass < 8; pass += 1) {
    const [x, y, w, h] = current.viewBox.split(' ').map(Number);
    let left = x;
    let top = y;
    let right = x + w;
    let bottom = y + h;
    let changed = false;
    for (const bubble of bubbles) {
      const t = Math.min(1, Math.log(bubble.count + 1) / Math.log(28));
      const radiusPx = 9 + t * 7;
      const rad = (radiusPx * (right - left)) / 280 + (right - left) * 0.025;
      if (bubble.x - rad < left) { left = bubble.x - rad; changed = true; }
      if (bubble.x + rad > right) { right = bubble.x + rad; changed = true; }
      if (bubble.y - rad < top) { top = bubble.y - rad; changed = true; }
      if (bubble.y + rad > bottom) { bottom = bubble.y + rad; changed = true; }
    }
    current = viewFromBounds(left, top, right, bottom, 0);
    if (!changed) break;
  }
  return current;
}

for (const name of menuRegions) {
  const bubbles = name === 'au'
    ? cityBubbles.filter((bubble) => bubble.country === 'AU')
    : name === 'hk'
      ? cityBubbles.filter((bubble) => bubble.country === 'HK')
      : countryBubbles.filter((bubble) => bubble.code === name.toUpperCase());
  const next = expandViewForBubbles(regionViews[name], bubbles);
  regionViews[name].viewBox = next.viewBox;
  regionViews[name].w = next.w;
  regionViews[name].h = next.h;
  const [x, y, w, h] = next.viewBox.split(' ').map(Number);
  for (const bubble of bubbles) {
    const t = Math.min(1, Math.log(bubble.count + 1) / Math.log(28));
    const rad = ((9 + t * 7) * w) / 280;
    if (bubble.x - rad < x || bubble.x + rad > x + w || bubble.y - rad < y || bubble.y + rad > y + h) {
      throw new Error(`${name} bubble is still outside the zoom.`);
    }
  }
}

publishRegionCoasts();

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
const gzipBytes = gzipSync(payload).length;
const landGzip = gzipSync(JSON.stringify(land)).length;
if (bytes > 600 * 1024) {
  throw new Error(`Map JSON is ${bytes} bytes, above the 600 KB limit.`);
}
if (landGzip > 250 * 1024) {
  throw new Error(`World land is ${landGzip} bytes gzipped, above the 250 KB target.`);
}
function assertInside(label, lon, lat, view) {
  const [x, y] = project(lon, lat);
  const [vx, vy, vw, vh] = view.viewBox.split(' ').map(Number);
  if (x < vx || x > vx + vw || y < vy || y > vy + vh) {
    throw new Error(`${label} (${lon}, ${lat}) is outside its fitted view ${view.viewBox}.`);
  }
  if (vw > worldView.w * 0.95) {
    throw new Error(`${label} view is ${vw} wide, almost the whole world (${worldView.w}).`);
  }
}
assertInside('Australia', 133.8, -25.3, auView);
assertInside('Sydney', 151.21, -33.87, auView);
assertInside('Perth', 115.86, -31.95, auView);
assertInside('Hobart', 147.33, -42.88, auView);
assertInside('Hong Kong', 114.17, 22.32, hkView);
assertInside('Japan', 139.69, 35.69, extraViews.jp);
assertInside('South Korea', 126.98, 37.57, extraViews.kr);
assertInside('United States', -77.04, 38.91, extraViews.us);
assertInside('United Kingdom', -0.13, 51.51, extraViews.gb);
assertInside('Singapore', 103.82, 1.35, extraViews.sg);
for (const [lon, lat] of [
  [133.8, -25.3],
  [114.17, 22.32],
  [139.69, 35.69],
  [126.98, 37.57],
  [-77.04, 38.91],
  [-0.13, 51.51],
  [103.82, 1.35],
]) {
  const [x, y] = project(lon, lat);
  const [vx, vy, vw, vh] = worldView.viewBox.split(' ').map(Number);
  if (x < vx || x > vx + vw || y < vy || y > vy + vh) {
    throw new Error(`World view does not contain ${lon}, ${lat}.`);
  }
}

console.log(`Wrote Mercator world map (${land.length} shapes, ${bytes} bytes, gzip ${gzipBytes}, land gzip ${landGzip}).`);
console.log(`Views: world ${worldView.viewBox}; AU ${auView.viewBox}; HK ${hkView.viewBox}`);
for (const bubble of [...cityBubbles, ...countryBubbles]) {
  console.log(`Bubble ${bubble.slug || bubble.code} ${bubble.x},${bubble.y} r=${bubble.r} font=${bubble.fontSize}`);
}
