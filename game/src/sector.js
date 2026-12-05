// Sector generation: lays out the star systems of the Amber Reach on the
// chart, gives each system its worlds, and hides the survey sites,
// discoveries and Amber Fragments among them. Pure data — no drawing.

import { SYSTEM_NAMES, PLANET_KINDS, SITE_KINDS, DISCOVERIES } from './config.js';
import { range, intRange, pick, shuffled, chance } from './rng.js';

const CHART = { x: 70, y: 90, w: 760, h: 540 };

// The Reach has four named regions, one per chart quadrant, so a
// destination is a place with a name and not just a point: the chart
// prints each name faintly in its quadrant and the navigation
// readout names the region the ship is sitting in. Pure position —
// no extra draws from the seeded stream, so every seed keeps the
// same layout it always had. Anchors are chart fractions; the
// south-west name sits right of the standings board's corner.
export const REGIONS = [
  { name: 'Pale Verge', fx: 0.2, fy: 0.1 },
  { name: 'Cinder Shoals', fx: 0.8, fy: 0.1 },
  { name: 'Low Amber', fx: 0.63, fy: 0.94 },
  { name: 'Quiet Deep', fx: 0.8, fy: 0.9 },
];

export function regionFor(x, y) {
  const east = x >= CHART.x + CHART.w / 2;
  const south = y >= CHART.y + CHART.h / 2;
  if (!east && !south) return REGIONS[0].name;
  if (east && !south) return REGIONS[1].name;
  if (!east && south) return REGIONS[2].name;
  return REGIONS[3].name;
}

export function regionAnchors() {
  return REGIONS.map((region) => ({
    name: region.name,
    x: CHART.x + CHART.w * region.fx,
    y: CHART.y + CHART.h * region.fy,
  }));
}

export function generateSector(rng) {
  const names = shuffled(rng, SYSTEM_NAMES);
  const systems = names.map((name, i) => {
    const angle = (i / names.length) * Math.PI * 2;
    const ring = 0.25 + 0.7 * ((i * 0.618) % 1);
    const x = CHART.x + CHART.w / 2 + Math.cos(angle) * CHART.w * 0.46 * ring + range(rng, -28, 28);
    const y = CHART.y + CHART.h / 2 + Math.sin(angle) * CHART.h * 0.44 * ring + range(rng, -22, 22);
    return makeSystem(rng, i, name, x, y);
  });
  systems[0].name = 'Vesper Gate';
  systems[0].station = true;
  systems[0].charted = true;
  scatterSpecials(rng, systems);
  return { systems, chart: CHART };
}

function makeSystem(rng, id, name, x, y) {
  const planetCount = intRange(rng, 1, 4);
  const planets = [];
  for (let p = 0; p < planetCount; p++) {
    const spec = pick(rng, PLANET_KINDS);
    planets.push({
      id: `${id}-${p}`,
      name: `${name} ${['I', 'II', 'III', 'IV'][p]}`,
      kind: spec.kind,
      label: spec.label,
      color: spec.color,
      yieldName: spec.yield,
      hazard: spec.hazard,
      radius: intRange(rng, 14, 30),
      orbit: 26 + p * 22 + range(rng, -4, 4),
      phase: range(rng, 0, Math.PI * 2),
      scanned: 0,
      surveyed: false,
      sites: [],
    });
  }
  return {
    id, name, x, y,
    region: regionFor(x, y),
    starColor: pick(rng, ['#ffd9a0', '#fff3c4', '#ffb27a', '#cfe4ff', '#ffc9c9']),
    planets,
    station: chance(rng, 0.18),
    charted: false,
    visited: false,
    signal: false,
  };
}

function scatterSpecials(rng, systems) {
  const planets = systems.flatMap((s) => s.planets.map((p) => ({ system: s, planet: p })));
  for (const { planet } of planets) {
    const siteCount = intRange(rng, 1, 3);
    for (let i = 0; i < siteCount; i++) {
      const spec = pick(rng, SITE_KINDS);
      planet.sites.push({
        kind: spec.kind, label: spec.label, sample: spec.sample,
        value: spec.value, fuel: spec.fuel || 0,
        x: range(rng, 0.12, 0.88), y: range(rng, 0.3, 0.85),
        taken: false,
      });
    }
  }
  const far = planets.filter(({ system }) => system.id > 4);
  const fragmentHosts = shuffled(rng, far).slice(0, 5);
  for (const { planet } of fragmentHosts) planet.fragment = true;
  const discoveryHosts = shuffled(rng, far).slice(0, DISCOVERIES.length);
  discoveryHosts.forEach(({ planet }, i) => { planet.discovery = DISCOVERIES[i]; });
  const signalSystem = systems[systems.length - 1];
  signalSystem.signal = true;
  signalSystem.name = 'The Signal Source';
}

export function systemById(sector, id) {
  return sector.systems.find((s) => s.id === id);
}

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) / 10;
}

export function chartedCount(sector) {
  return sector.systems.filter((s) => s.charted).length;
}

export function worldCount(sector) {
  return sector.systems.reduce((n, s) => n + s.planets.length, 0);
}
