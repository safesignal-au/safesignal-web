import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoContains, geoMercator, geoPath } from 'd3-geo';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const world = require('world-atlas/countries-50m.json');
const countries = feature(world, world.objects.countries);
const australia = countries.features.find((item) => item.id === '036');

if (!australia) {
  throw new Error('Natural Earth Australia polygon (id 036) was not found.');
}

const width = 800;
const height = 620;
const projection = geoMercator().fitExtent(
  [
    [32, 24],
    [width - 32, height - 28],
  ],
  australia,
);
const outline = geoPath(projection)(australia);

if (!outline) {
  throw new Error('Could not project the Australia outline.');
}

const incidentsDir = join(root, 'src/data/incidents');
let pins = [];
try {
  pins = readdirSync(incidentsDir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(readFileSync(join(incidentsDir, name), 'utf8')))
    .filter((item) => item.status !== 'draft')
    .map((item) => {
      const [x, y] = projection([item.pin.lon, item.pin.lat]);
      return { slug: item.slug, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

function onLand(x, y) {
  const lonLat = projection.invert([x, y]);
  return Boolean(lonLat && geoContains(australia, lonLat));
}

const nudged = [];
for (const pin of pins) {
  let placed = null;
  for (let radius = 0; radius <= 220 && !placed; radius += 16) {
    const samples = radius === 0 ? [[0, 0]] : [];
    if (radius > 0) {
      const count = Math.max(10, Math.round((2 * Math.PI * radius) / 16));
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2;
        samples.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
      }
    }
    for (const [dx, dy] of samples) {
      const x = pin.x + dx;
      const y = pin.y + dy;
      if (!onLand(x, y)) continue;
      if (nudged.some((other) => Math.hypot(other.x - x, other.y - y) < 22)) continue;
      placed = {
        ...pin,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      };
      break;
    }
  }
  nudged.push(placed ?? { ...pin, x: pin.x, y: pin.y });
}

const outDir = join(root, 'src/generated');
mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, 'map.json'),
  JSON.stringify({
    viewBox: `0 0 ${width} ${height}`,
    australia: outline,
    pins: nudged,
    attribution: 'Natural Earth',
  }),
);
console.log(`Wrote Australia map with ${nudged.length} pin(s).`);
