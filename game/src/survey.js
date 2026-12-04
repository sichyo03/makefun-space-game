// Planet survey: the surface half of the game. The rover drives between
// sites on a generated surface, scans them, and brings samples back —
// plus, on the right worlds, an Amber Fragment or a named discovery.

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
    rover: { x: 0.5, y: 0.78, angle: -Math.PI / 2, track: [] },
    scanRing: 0,
    message: '',
    done: false,
  };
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
