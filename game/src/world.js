// The Lantern Isles: a seeded archipelago, its town, lighthouse and runway.
// Everything the renderer and physics need to agree on lives here.

import { mulberry, clamp, dist2d } from './config.js';

// Hand-placed hero islands first (town, airfield, lighthouse, peaks),
// then seeded scatter so the horizon is never empty.
export const ISLANDS = [
  { x: 0,     z: 1500,  r: 780, h: 150, name: 'Port Lantern', town: true },
  { x: -350,  z: 2650,  r: 700, h: 95,  name: 'Kestrel Field', field: true },
  { x: 1250,  z: 2300,  r: 520, h: 260, name: 'Widow Peak', peak: true },
  { x: -1500, z: 900,   r: 600, h: 210, name: 'Gullspire', peak: true },
  { x: 900,   z: 350,   r: 430, h: 90,  name: 'Brine Cay' },
  { x: -950,  z: -350,  r: 520, h: 130, name: 'Moth Island' },
  { x: 1750,  z: 900,   r: 380, h: 70,  name: 'Tidepool' },
  { x: -2100, z: 2100,  r: 650, h: 300, name: 'Old Ember', peak: true },
  { x: 400,   z: 3600,  r: 720, h: 240, name: 'Northwatch', peak: true },
  { x: 2100,  z: 3300,  r: 560, h: 160, name: 'Saffron Isle' },
  { x: -600,  z: -1300, r: 680, h: 180, name: 'South Lantern' },
  { x: 1500,  z: -900,  r: 500, h: 120, name: 'Pale Reef' },
  { x: -2600, z: -600,  r: 760, h: 330, name: 'Storm Sister', peak: true },
  { x: 2800,  z: 1600,  r: 700, h: 280, name: 'Far Ember', peak: true },
  { x: 0,     z: 4900,  r: 900, h: 380, name: 'Aurora Crown', peak: true },
  { x: -3200, z: 3600,  r: 820, h: 340, name: 'West Crown', peak: true },
  { x: 3400,  z: 4400,  r: 860, h: 360, name: 'East Crown', peak: true },
];

// Kestrel Field runway: threshold at the south end, heading north (010°).
export const RUNWAY = {
  x: -350, z: 2400, heading: 10, length: 760, width: 64, alt: 62,
  name: 'KESTREL FIELD · RWY 01',
};
export const LIGHTHOUSE = { x: 560, z: 980, baseAlt: 30, height: 195 };
export const HARBOUR = { x: 430, z: 1080 };

// Smooth island height field: a raised cosine dome per island.
export function terrainHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const d = dist2d(x, z, isl.x, isl.z);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      h = Math.max(h, isl.h * Math.pow(Math.sin(t * Math.PI * 0.5), 1.6));
    }
  }
  // Flatten the airfield plateau so the runway sits on honest ground.
  const rd = dist2d(x, z, RUNWAY.x, RUNWAY.z + RUNWAY.length / 2);
  if (rd < 620) h = h * clamp((rd - 330) / 290, 0, 1) + RUNWAY.alt * clamp(1 - (rd - 330) / 290, 0, 1);
  return h;
}

export const isWater = (x, z) => terrainHeight(x, z) < 3;

// --- Seeded dressing: trees, houses, boats, clouds, birds -----------------
const rng = mulberry(20261219);

export const TREES = [];
for (const isl of ISLANDS) {
  const n = Math.round(isl.r / 16);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = isl.r * (0.25 + rng() * 0.62);
    const x = isl.x + Math.sin(a) * d, z = isl.z + Math.cos(a) * d;
    const y = terrainHeight(x, z);
    if (y < 8 || y > isl.h * 0.72) continue;
    if (dist2d(x, z, RUNWAY.x, RUNWAY.z + 380) < 300) continue;
    TREES.push({ x, z, y, s: 0.8 + rng() * 0.9, hue: rng() });
  }
}

export const HOUSES = [];
{
  // Port Lantern town: rows of lit cottages climbing from the harbour.
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2, d = 90 + rng() * 430;
    const x = Math.sin(a) * d * 1.15, z = 1500 + Math.cos(a) * d - 120;
    const y = terrainHeight(x, z);
    if (y < 6 || y > 120) continue;
    HOUSES.push({ x, z, y, w: 16 + rng() * 14, h: 12 + rng() * 16, rot: rng() * Math.PI, lit: 0.5 + rng() * 0.5 });
  }
  // A hamlet by the airfield and one on Saffron Isle.
  for (const [cx, cz] of [[-720, 2520], [2100, 3180], [-950, -300]]) {
    for (let i = 0; i < 22; i++) {
      const x = cx + (rng() - 0.5) * 420, z = cz + (rng() - 0.5) * 420;
      const y = terrainHeight(x, z);
      if (y < 6) continue;
      HOUSES.push({ x, z, y, w: 15 + rng() * 12, h: 11 + rng() * 13, rot: rng() * Math.PI, lit: 0.4 + rng() * 0.6 });
    }
  }
}

export const BOATS = Array.from({ length: 14 }, () => {
  let x = 0, z = 0, guard = 0;
  do { x = (rng() - 0.5) * 5200; z = rng() * 4200 - 600; } while (!isWater(x, z) && ++guard < 60);
  return { x, z, rot: rng() * Math.PI * 2, sail: rng() > 0.35 };
});

export const CLOUDS = Array.from({ length: 46 }, () => ({
  x: (rng() - 0.5) * 7000, z: rng() * 6400 - 1400,
  y: 420 + rng() * 520, s: 130 + rng() * 260, puffs: 4 + Math.floor(rng() * 4), seed: rng() * 100,
}));

export const BIRDS = Array.from({ length: 5 }, (_, i) => ({
  cx: -500 + i * 420, cz: 700 + i * 260, r: 180 + rng() * 160,
  y: 240 + rng() * 140, phase: rng() * Math.PI * 2, n: 5 + Math.floor(rng() * 4),
}));
