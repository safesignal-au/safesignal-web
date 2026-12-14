import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';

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
    .map((item) => {
      const [x, y] = projection([item.pin.lon, item.pin.lat]);
      return { slug: item.slug, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const nudged = [];
for (const pin of pins) {
  let { x, y } = pin;
  while (nudged.some((other) => Math.hypot(other.x - x, other.y - y) < 28)) {
    x -= 16;
    y += 10;
  }
  nudged.push({ ...pin, x, y });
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
