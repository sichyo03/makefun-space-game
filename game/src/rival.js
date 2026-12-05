// The rival survey ship RV Duskwings: a second captain working the
// same sector on her own seeded itinerary. She flies between systems,
// surveys one site per stop — a site she claims yields nothing when
// the player lands later — and her heading is always on the chart, so
// every route the player plots is also a race. She never takes the
// last site of a fragment or discovery world, and never works the
// world the player's rover is on: the race pressures the route, it
// cannot lock the expedition out of its own goal.

import { RIVAL } from './config.js';
import { distanceBetween, systemById } from './sector.js';
import { logEntry } from './events.js';
import { intRange } from './rng.js';

export function makeRival(sector, rng) {
  const home = sector.systems[0];
  const far = sector.systems
    .filter((s) => s.id !== home.id && !s.signal)
    .sort((a, b) => distanceBetween(home, b) - distanceBetween(home, a))
    .slice(0, 5);
  const start = far[intRange(rng, 0, far.length - 1)];
  return {
    shipName: RIVAL.ship,
    captain: RIVAL.captain,
    live: true,
    mode: 'survey',
    atSystem: start.id,
    from: start,
    to: null,
    x: start.x, y: start.y, angle: -Math.PI / 2,
    trail: [],
    flight: null,
    surveyTimer: RIVAL.surveySeconds,
    sites: 0,
    systemsWorked: 0,
    lastClaim: null,
  };
}

// Sites the rival may take on one planet: any untaken site while at
// least two remain, or the single site of a plain world. A fragment
// or discovery world always keeps one site for the player.
export function claimableSites(planet) {
  const open = planet.sites.filter((s) => !s.taken);
  if (open.length >= 2) return open;
  if (open.length === 1 && !planet.fragment && !planet.discovery) return open;
  return [];
}

export function systemHasClaim(system, excludePlanet) {
  return system.planets.some((p) => p !== excludePlanet && claimableSites(p).length > 0);
}

// The rival's next stop: one of the three nearest systems that still
// hold a claimable site, chosen on her own seeded stream. The
// player's current system and the Signal Source are never targeted.
export function pickRivalTarget(state, rival, rng) {
  const here = systemById(state.sector, rival.atSystem);
  const excludePlanet = state.surface ? state.surface.planet : null;
  const candidates = state.sector.systems
    .filter((s) => s.id !== rival.atSystem && !s.signal)
    .filter((s) => !state.currentSystem || s.id !== state.currentSystem.id)
    .filter((s) => systemHasClaim(s, excludePlanet))
    .sort((a, b) => distanceBetween(here, a) - distanceBetween(here, b))
    .slice(0, 3);
  if (!candidates.length) return null;
  return candidates[intRange(rng, 0, candidates.length - 1)];
}

// On arrival the rival surveys the richest claimable site in the
// system and takes it off the player's table. Returns the claim so
// the caller can log it; null when nothing here is claimable.
export function claimBestSite(state, rival, system) {
  const excludePlanet = state.surface ? state.surface.planet : null;
  let best = null;
  for (const planet of system.planets) {
    if (planet === excludePlanet) continue;
    for (const site of claimableSites(planet)) {
      if (!best || site.value > best.site.value) best = { planet, site };
    }
  }
  if (!best) return null;
  best.site.taken = true;
  best.site.rivalClaimed = true;
  rival.sites++;
  rival.systemsWorked++;
  rival.lastClaim = { planetName: best.planet.name, siteLabel: best.site.label, day: state.day };
  return rival.lastClaim;
}

export function rivalHeading(rival) {
  if (rival.mode === 'flight' && rival.to) return rival.to;
  return null;
}

// One frame of the rival's working day: pause to survey, then fly to
// the next system at a touch under the player's own cruise speed.
// Stepped only while the chart is up, so a long surface survey never
// hands her the sector.
export function stepRival(state, rival, rng, dt) {
  if (!rival.live) return;
  if (rival.mode === 'survey') {
    rival.surveyTimer -= dt;
    if (rival.surveyTimer > 0) return;
    const target = pickRivalTarget(state, rival, rng);
    if (!target) {
      rival.surveyTimer = RIVAL.surveySeconds;
      return;
    }
    const from = systemById(state.sector, rival.atSystem);
    const distance = distanceBetween(from, target);
    rival.from = from;
    rival.to = target;
    rival.mode = 'flight';
    rival.flight = {
      t: 0,
      duration: Math.max(1.6, distance / 6) / RIVAL.speedFactor,
      sx: rival.x, sy: rival.y,
    };
    return;
  }
  const flight = rival.flight;
  flight.t += dt / flight.duration;
  const t = Math.min(1, flight.t);
  const ease = t * t * (3 - 2 * t);
  const nx = flight.sx + (rival.to.x - flight.sx) * ease;
  const ny = flight.sy + (rival.to.y - flight.sy) * ease;
  if (Math.abs(nx - rival.x) + Math.abs(ny - rival.y) > 0.01) {
    rival.angle = Math.atan2(ny - rival.y, nx - rival.x);
  }
  rival.x = nx;
  rival.y = ny;
  rival.trail.push({ x: rival.x, y: rival.y });
  if (rival.trail.length > 22) rival.trail.shift();
  if (t < 1) return;
  rival.atSystem = rival.to.id;
  rival.mode = 'survey';
  rival.surveyTimer = RIVAL.surveySeconds;
  rival.flight = null;
  const claim = claimBestSite(state, rival, rival.to);
  if (claim) {
    logEntry(state.log, state.day, `Rival claim — ${rival.shipName}`,
      `${rival.captain} surveyed the ${claim.siteLabel.toLowerCase()} on ${claim.planetName} first.`, 'rival');
  }
  rival.to = null;
}
