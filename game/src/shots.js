// Deterministic screenshot scenes: ?shot=title|chart|survey|signal puts
// the game into a fixed, seeded moment so the entry's screenshots are
// real renders of the game's own code, identical on every load.

import { logEntry } from './events.js';
import { makeSurface } from './survey.js';
import { routeCost } from './ship.js';
import { systemById } from './sector.js';

export function applyShot(state, shot, rng) {
  if (shot === 'title') {
    state.mode = 'title';
    return;
  }
  state.mode = 'chart';
  seedExpedition(state);
  if (shot === 'chart') chartScene(state);
  else if (shot === 'survey') surveyScene(state, rng);
  else if (shot === 'signal') signalScene(state);
  else if (shot === 'end') endScene(state);
}

function seedExpedition(state) {
  const { sector, ship } = state;
  state.day = 34;
  ship.fuel = 62;
  ship.hull = 84;
  ship.credits = 386;
  ship.fragments = 2;
  ship.cargo = [
    { name: 'etched tablet', value: 65 },
    { name: 'resonant crystal', value: 55 },
    { name: 'isotope sample', value: 38 },
  ];
  ship.upgrades.add('scanner');
  const visited = sector.systems.slice(0, 7);
  for (const system of visited) {
    system.charted = true;
    system.visited = true;
  }
  const home = sector.systems[2];
  ship.x = home.x;
  ship.y = home.y;
  ship.atSystem = home.id;
  state.currentSystem = home;
  state.stats.charted = 7;
  state.stats.surveyed = 5;
  state.stats.samples = 9;
  state.stats.discoveries = 2;
  logEntry(state.log, 31, 'Discovery — The Glass Garden', 'A valley of crystal trees humming at one shared note.', 'discovery');
  logEntry(state.log, 28, 'Amber Fragment recovered', 'Fragment 2 of 5. The pulse grows clearer.', 'fragment');
  logEntry(state.log, 26, 'Survey complete — Ostra II', '3 sample(s) aboard. Yield: resonant crystal.', 'find');
  logEntry(state.log, 24, 'Solar storm', 'A flare front crosses the route. Hull −8.', 'hazard');
  logEntry(state.log, 21, 'Arrived — Ostra', '3 world(s) in reach.', 'info');
}

function chartScene(state) {
  const from = systemById(state.sector, state.ship.atSystem);
  const target = state.sector.systems[9];
  const cost = routeCost(state.ship, from, target);
  state.routeTarget = target;
  state.route = { cost, affordable: true };
  const planet = from.planets[0];
  planet.scanned = 3;
  state.selectedPlanet = planet;
  state.planetFacts = [
    `${planet.label}`,
    `yield: ${planet.yieldName}`,
    `${planet.sites.length} survey sites`,
    `hazard class ${planet.hazard}`,
  ];
  state.scanPulse = 0.55;
  state.ship.trail = [];
  for (let i = 0; i < 18; i++) {
    state.ship.trail.push({ x: state.ship.x - i * 4.5, y: state.ship.y + i * 2.2 });
  }
  state.ship.angle = -0.45;
}

function surveyScene(state, rng) {
  const system = state.currentSystem;
  const planet = system.planets[0];
  const extraSites = [
    { kind: 'crystals', label: 'Crystal spires', sample: 'resonant crystal', value: 55, fuel: 0, x: 0.24, y: 0.55, taken: false },
    { kind: 'wreck', label: 'Derelict wreck', sample: 'salvaged parts', value: 42, fuel: 0, x: 0.6, y: 0.48, taken: false },
    { kind: 'geyser', label: 'Geyser field', sample: 'mineral sample', value: 18, fuel: 0, x: 0.52, y: 0.84, taken: false },
  ];
  while (planet.sites.length < 3) planet.sites.push(extraSites[planet.sites.length]);
  planet.scanned = 3;
  state.selectedPlanet = planet;
  state.planetFacts = [`${planet.label}`, `yield: ${planet.yieldName}`, `${planet.sites.length} survey sites`, `hazard class ${planet.hazard}`];
  state.surface = makeSurface(rng, planet);
  state.mode = 'surface';
  const surface = state.surface;
  surface.rover.x = 0.42;
  surface.rover.y = 0.66;
  surface.rover.angle = -0.7;
  surface.rover.track = [];
  for (let i = 0; i < 40; i++) {
    surface.rover.track.push({ x: 0.5 - i * 0.002, y: 0.78 - i * 0.003 });
  }
  if (planet.sites[0]) planet.sites[0].taken = true;
  surface.scanRing = 0.6;
  surface.message = `${planet.sites[0] ? planet.sites[0].label : 'Site'}: sample secured.`;
  logEntry(state.log, 34, `Touchdown — ${planet.name}`, 'Rover deployed. Drive to the marked sites.', 'info');
}

function signalScene(state) {
  state.ship.fragments = 4;
  state.stats.discoveries = 3;
  state.banner = { text: 'AMBER FRAGMENT RECOVERED', subtext: '4 of 5 — the pulse grows clearer.' };
  state.bannerUntil = 9999;
  logEntry(state.log, 34, 'Amber Fragment recovered', 'Fragment 4 of 5. The pulse grows clearer.', 'fragment');
  logEntry(state.log, 33, 'Discovery — The Ninth Door', 'A freestanding door in vacuum. It is warm to the touch.', 'discovery');
  const from = systemById(state.sector, state.ship.atSystem);
  const target = state.sector.systems[state.sector.systems.length - 1];
  const cost = routeCost(state.ship, from, target);
  state.routeTarget = target;
  state.route = { cost, affordable: state.ship.fuel >= cost.fuel };
}

function endScene(state) {
  state.mode = 'end';
  state.won = true;
  state.day = 96;
  state.ship.fragments = 5;
  state.stats.charted = 21;
  state.stats.surveyed = 17;
  state.stats.samples = 41;
  state.stats.discoveries = 6;
  state.stats.score = 5210;
  state.ship.credits = 1240;
}
