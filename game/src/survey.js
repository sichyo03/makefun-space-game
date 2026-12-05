// Planet survey: the surface half of the game. The rover drives between
// sites on a generated surface, scans them, and brings samples back —
// plus, on the right worlds, an Amber Fragment or a named discovery.
// Every world kind grows its own terrain (makeTerrain): wave bands and
// islands on oceans, lava flows on volcanic worlds, crystal clusters
// on crystal worlds — so a landing reads as its kind in one frame.

import { range, intRange } from './rng.js';

export function makeSurface(rng, planet) {
  const rocks = [];
  for (let i = 0; i < 80; i++) {
    rocks.push({ x: range(rng, 0.02, 0.98), y: range(rng, 0.34, 0.96), r: range(rng, 3, 12) });
  }
  const dunes = [];
  for (let i = 0; i < 7; i++) {
    dunes.push({ x: range(rng, 0, 1), y: range(rng, 0.3, 0.92), w: range(rng, 0.12, 0.3) });
  }
  return {
    planet,
    rocks,
    dunes,
    terrain: makeTerrain(rng, planet.kind),
    rover: { x: 0.5, y: 0.78, angle: -Math.PI / 2, track: [] },
    scanRing: 0,
    message: '',
    done: false,
  };
}

// Per-kind terrain: the shapes that make a surface read as its world.
// Positions are normalized surface coordinates from the seeded stream,
// so a seed always lands on the same shore, flow or ruin field.
export function makeTerrain(rng, kind) {
  const features = [];
  const scatter = (type, count, make) => {
    for (let i = 0; i < count; i++) features.push({ type, ...make() });
  };
  if (kind === 'ocean') {
    scatter('island', 3, () => ({ x: range(rng, 0.08, 0.62), y: range(rng, 0.4, 0.88), w: range(rng, 0.045, 0.09), h: range(rng, 0.014, 0.028) }));
    scatter('wave', 14, () => ({ x: range(rng, 0.03, 0.66), y: range(rng, 0.36, 0.95), w: range(rng, 0.04, 0.1), phase: range(rng, 0, 6.28) }));
    scatter('foam', 10, () => ({ x: range(rng, 0.03, 0.66), y: range(rng, 0.36, 0.95), w: range(rng, 0.02, 0.05) }));
  } else if (kind === 'desert') {
    scatter('ridge', 5, () => ({ x: range(rng, 0.02, 0.5), y: range(rng, 0.38, 0.9), w: range(rng, 0.18, 0.34) }));
    scatter('mesa', 3, () => ({ x: range(rng, 0.06, 0.58), y: range(rng, 0.36, 0.6), w: range(rng, 0.08, 0.16), h: range(rng, 0.05, 0.1) }));
  } else if (kind === 'ice') {
    scatter('crack', 4, () => ({ pts: makePath(rng, 6, range(rng, 0.4, 0.85), 0.05) }));
    scatter('shard', 8, () => ({ x: range(rng, 0.04, 0.64), y: range(rng, 0.38, 0.94), s: range(rng, 0.012, 0.03), rot: range(rng, 0, 3.14) }));
  } else if (kind === 'jungle') {
    scatter('river', 1, () => ({ pts: makePath(rng, 7, range(rng, 0.5, 0.7), 0.09), w: range(rng, 0.03, 0.05) }));
    scatter('canopy', 10, () => ({ x: range(rng, 0.03, 0.66), y: range(rng, 0.36, 0.95), r: range(rng, 0.025, 0.055) }));
  } else if (kind === 'volcanic') {
    scatter('cone', 2, () => ({ x: range(rng, 0.1, 0.55), y: range(rng, 0.34, 0.5), w: range(rng, 0.09, 0.15), h: range(rng, 0.07, 0.12) }));
    scatter('flow', 3, () => ({ pts: makePath(rng, 7, range(rng, 0.45, 0.8), 0.07) }));
    scatter('ember', 12, () => ({ x: range(rng, 0.03, 0.66), y: range(rng, 0.38, 0.95), r: range(rng, 0.002, 0.005), phase: range(rng, 0, 6.28) }));
  } else if (kind === 'crystal') {
    scatter('cluster', 6, () => ({ x: range(rng, 0.05, 0.63), y: range(rng, 0.4, 0.92), s: range(rng, 0.02, 0.045) }));
    scatter('facet', 8, () => ({ x: range(rng, 0.04, 0.65), y: range(rng, 0.38, 0.95), s: range(rng, 0.008, 0.02), rot: range(rng, 0, 3.14) }));
  } else if (kind === 'gas') {
    scatter('band', 6, () => ({ x: range(rng, 0.05, 0.4), y: range(rng, 0.36, 0.92), w: range(rng, 0.2, 0.45), h: range(rng, 0.025, 0.05) }));
    scatter('storm', 1, () => ({ x: range(rng, 0.2, 0.5), y: range(rng, 0.45, 0.7), r: range(rng, 0.05, 0.08) }));
  } else {
    scatter('wall', 4, () => ({ x: range(rng, 0.05, 0.55), y: range(rng, 0.4, 0.85), w: range(rng, 0.06, 0.14), h: range(rng, 0.03, 0.07) }));
    scatter('column', 5, () => ({ x: range(rng, 0.05, 0.62), y: range(rng, 0.42, 0.9), h: range(rng, 0.04, 0.09) }));
    scatter('rubble', 10, () => ({ x: range(rng, 0.04, 0.65), y: range(rng, 0.38, 0.95), s: range(rng, 0.008, 0.02), rot: range(rng, 0, 3.14) }));
  }
  return features;
}

// A short wandering path across the surface, for cracks, lava flows
// and rivers: starts at the left edge and steps right with jitter.
function makePath(rng, steps, yBase, jitter) {
  const pts = [];
  let y = yBase;
  for (let i = 0; i < steps; i++) {
    pts.push([0.03 + (0.64 * i) / (steps - 1), y]);
    y = clamp(y + range(rng, -jitter, jitter), 0.34, 0.96);
  }
  return pts;
}

export function driveRover(surface, keys, dt) {
  const rover = surface.rover;
  const speed = 0.34 * dt;
  let dx = 0;
  let dy = 0;
  if (keys.has('ArrowLeft') || keys.has('a')) dx -= 1;
  if (keys.has('ArrowRight') || keys.has('d')) dx += 1;
  if (keys.has('ArrowUp') || keys.has('w')) dy -= 1;
  if (keys.has('ArrowDown') || keys.has('s')) dy += 1;
  if (dx === 0 && dy === 0) return;
  const len = Math.hypot(dx, dy);
  rover.x = clamp(rover.x + (dx / len) * speed, 0.03, 0.97);
  rover.y = clamp(rover.y + (dy / len) * speed, 0.32, 0.96);
  rover.angle = Math.atan2(dy, dx);
  rover.track.push({ x: rover.x, y: rover.y });
  if (rover.track.length > 90) rover.track.shift();
}

export function nearestSite(surface) {
  const rover = surface.rover;
  let best = null;
  let bestDist = 0.055;
  for (const site of surface.planet.sites) {
    if (site.taken) continue;
    const d = Math.hypot(site.x - rover.x, site.y - rover.y);
    if (d < bestDist) { best = site; bestDist = d; }
  }
  return best;
}

export function collectSite(surface, site) {
  site.taken = true;
  surface.scanRing = 1;
  surface.message = `${site.label}: ${site.sample} secured.`;
  return { name: site.sample, value: site.value, fuel: site.fuel };
}

export function surfaceProgress(surface) {
  const total = surface.planet.sites.length;
  const taken = surface.planet.sites.filter((s) => s.taken).length;
  return { taken, total };
}

export function scanPlanet(planet, deepScanner) {
  planet.scanned = Math.min(3, planet.scanned + 1);
  const facts = [`${planet.label}`, `yield: ${planet.yieldName}`];
  if (planet.scanned >= 2) facts.push(`${planet.sites.length} survey sites`);
  if (planet.scanned >= 3 || deepScanner) facts.push(`hazard class ${planet.hazard}`);
  if (planet.fragment && planet.scanned >= 2) facts.push('amber resonance detected');
  return facts;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function surfacePalette(planet) {
  const palettes = {
    ocean: ['#123c5e', '#1d5f8a', '#7fc4e8'],
    desert: ['#6e4a22', '#a5713a', '#e8c07a'],
    ice: ['#33566e', '#6f9db8', '#e6f4fb'],
    jungle: ['#173d24', '#2c6b3d', '#8fd694'],
    volcanic: ['#3d1710', '#7a2c18', '#ff9a5c'],
    crystal: ['#2c1e4a', '#5a3d8a', '#c9a8ff'],
    gas: ['#5e4a1e', '#a8843a', '#ffe9a8'],
    ruins: ['#3a352a', '#6b6152', '#d8cbb0'],
  };
  return palettes[planet.kind] || palettes.desert;
}

export function sampleCount(rng) {
  return intRange(rng, 2, 4);
}
