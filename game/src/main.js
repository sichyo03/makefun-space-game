// Amber Reach — game entry point and state machine. Owns the expedition
// state (sector, ship, clock, log), routes input to the right system,
// and runs the frame loop. Deterministic ?shot= scenes live in shots.js.

import { VIEW, MISSION_DAYS, FRAGMENTS_TO_WIN, UPGRADES } from './config.js';
import { makeRng, dailySeed, expeditionCode, seedFromExpeditionCode } from './rng.js';
import { generateSector, systemById } from './sector.js';
import { makeShip, planRoute, planReachable, beginFlight, stepFlight, addCargo, sellCargo, buyUpgrade } from './ship.js';
import { makeSurface, driveRover, nearestSite, collectSite, surfaceProgress, scanPlanet } from './survey.js';
import { makeLog, logEntry, rollVoyageEvent, recordDiscovery, recordFragment, recordArrival, recordSurvey, applyDiscoveryEffect } from './events.js';
import { drawBackdrop, drawChart, drawPlanetOrbit, drawPlanetOrbits, drawSurface, drawSectorOverview, drawTitle, drawEnd, drawDiscoveryCard, makeStars } from './render.js';
import { drawHud, drawControlsHint, drawBanner } from './hud.js';
import { makeInput, takeClicks, takePresses } from './input.js';
import { scanPing, discoveryChime, thrustHum, warningBuzz, collectBlip, arrivalChord } from './audio.js';
import { makeRival, stepRival } from './rival.js';
import { makeContracts, noteSiteCollected, noteSystemCharted } from './contracts.js';
import { rollDistress, resolveDistressOnArrival, expireDistress } from './distress.js';
import { rollStorm, expireStorm } from './storms.js';
import { makeFeats, checkFeats, FEAT_SCORE } from './feats.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
// Seed resolution, most explicit first: a shared expedition code
// (?expedition=AR-20261204), then a raw seed (?seed=7 — the screenshot
// scenes pin seed 7 so their frames never move), then today's daily
// expedition, so a bare visit always flies the day's sector.
const expeditionParam = params.get('expedition');
const seedParam = params.get('seed');
const codedSeed = expeditionParam ? seedFromExpeditionCode(expeditionParam) : null;
const daily = codedSeed === null && seedParam === null;
const seed = codedSeed !== null ? codedSeed : seedParam !== null ? Number(seedParam) || 7 : dailySeed(new Date());
const expedition = expeditionCode(seed);
const rng = makeRng(seed);
// The rival flies her own seeded stream, so her itinerary never
// perturbs the sector, surface or event draws of the main stream.
const rivalRng = makeRng((seed ^ 0x9e3779b9) >>> 0);
// The guild's contract board deals from its own seeded stream too:
// the contracts a seed offers are part of that seed's sector.
const contractRng = makeRng((seed ^ 0x85ebca6b) >>> 0);
// Distress beacons likewise: which freighter calls, and what the
// answer pays, belongs to the seed — never to the main stream.
const distressRng = makeRng((seed ^ 0x27d4eb2d) >>> 0);
// Storm cells likewise: where the weather sits, and when it
// clears, belongs to the seed — never to the main stream.
const stormRng = makeRng((seed ^ 0x51ed270b) >>> 0);

const state = freshState();

function freshState() {
  const sector = generateSector(rng);
  const home = sector.systems[0];
  const ship = makeShip(home);
  return {
    mode: 'title',
    seed,
    expedition,
    daily,
    sector,
    ship,
    rival: makeRival(sector, rivalRng),
    contracts: makeContracts(contractRng, sector),
    feats: makeFeats(),
    day: 1,
    log: makeLog(),
    currentSystem: home,
    routeTarget: null,
    route: null,
    flight: null,
    selectedPlanet: null,
    planetFacts: [],
    surface: null,
    scanPulse: 0,
    banner: null,
    bannerUntil: 0,
    discoveryCard: null,
    distress: null,
    storm: null,
    stats: { charted: 1, surveyed: 0, samples: 0, discoveries: 0, rescues: 0, reachedSignal: false, score: 0 },
    endReason: '',
    time: 0,
  };
}

const stars = makeStars(rng);
logEntry(state.log, 1, 'Expedition begins', `Kestrel-9 departs Vesper Gate on expedition ${expedition}${daily ? ' (daily)' : ''}. Find the Amber Signal.`, 'signal');
logEntry(state.log, 1, 'Rival in the Reach', `${state.rival.shipName} (${state.rival.captain}) is surveying the same sector. A site she claims first pays nothing.`, 'rival');
logEntry(state.log, 1, 'Guild contracts posted', 'The cartographers\' guild pays credits for named survey work. Two contracts stand open.', 'contract');
if (params.get('shot')) applyShot(state, params.get('shot'), rng);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt) {
  const clicks = takeClicks(input);
  const presses = takePresses(input);
  // Staged ?shot= frames are frozen moments: their scan pulses hold
  // the staged phase instead of decaying before the shutter. Live
  // play (no ?shot=) decays exactly as before.
  if (!params.get('shot')) {
    if (state.scanPulse > 0) state.scanPulse = Math.max(0, state.scanPulse - dt * 0.9);
    if (state.surface && state.surface.scanRing > 0) state.surface.scanRing = Math.max(0, state.surface.scanRing - dt * 0.9);
  }
  // The rival works while the chart is up — including under way —
  // and holds her position while the rover is down, so a careful
  // surface survey is never punished from off-screen.
  if (state.mode === 'chart') stepRival(state, state.rival, rivalRng, dt);

  if (state.mode === 'title') {
    if (presses.includes('Enter') || clicks.length) startExpedition();
    return;
  }
  if (state.mode === 'end') {
    if (presses.includes('Enter')) location.reload();
    return;
  }
  if (state.discoveryCard) {
    if (presses.includes('Enter') || presses.includes('Escape') || clicks.length) state.discoveryCard = null;
    return;
  }
  if (state.flight) {
    const arrived = stepFlight(state.ship, state.flight, dt);
    if (arrived) arrive();
    return;
  }
  if (state.mode === 'chart') updateChart(clicks, presses);
  else if (state.mode === 'surface') updateSurface(presses, dt);
}

function startExpedition() {
  state.mode = 'chart';
  status.textContent = 'Expedition started. Click a system to plot a route.';
}

function updateChart(clicks, presses) {
  for (const click of clicks) {
    const system = nearestSystem(click);
    if (system && system.id !== state.ship.atSystem) {
      const from = systemById(state.sector, state.ship.atSystem);
      const plan = planRoute(state.ship, state.sector, from, system, state.storm ? state.storm.systemId : null);
      state.routeTarget = system;
      state.route = { cost: plan.direct.cost, affordable: plan.direct.affordable, plan };
      // Plotting a route means "travel next": clear any planet pick so
      // Enter engages the drive (or leg one of the plan) instead of
      // landing on a planet selected earlier.
      state.selectedPlanet = null;
      state.planetFacts = [];
      if (!planReachable(plan)) warningBuzz();
    }
    const planet = nearestPlanet(click);
    if (planet) {
      state.selectedPlanet = planet;
      state.planetFacts = planet.scanned ? scanFacts(planet) : [];
    }
  }
  for (const key of presses) {
    if (key === 'Enter' && state.selectedPlanet && state.currentSystem) landOn(state.selectedPlanet);
    else if (key === 'Enter' && state.routeTarget && state.route && state.route.plan && planReachable(state.route.plan)) launch();
    else if (key === 'e' || key === 'E') scanSelected();
    else if ((key === 'f' || key === 'F') && state.currentSystem && state.currentSystem.station) refuel();
    else if ((key === 'r' || key === 'R') && state.currentSystem && state.currentSystem.station) repair();
    else if (['1', '2', '3', '4', '5', '6'].includes(key) && state.currentSystem && state.currentSystem.station) {
      const upgrade = UPGRADES[Number(key) - 1];
      if (buyUpgrade(state.ship, upgrade)) logEntry(state.log, state.day, 'Upgrade installed', `${upgrade.label} fitted at ${state.currentSystem.name}.`, 'find');
    }
  }
}

function nearestSystem(point) {
  let best = null;
  let bestDist = 26;
  for (const system of state.sector.systems) {
    const d = Math.hypot(system.x - point.x, system.y - point.y);
    if (d < bestDist) { best = system; bestDist = d; }
  }
  return best;
}

function nearestPlanet(point) {
  if (!state.currentSystem) return null;
  for (const planet of state.currentSystem.planets) {
    if (planet._sx === undefined) continue;
    if (Math.hypot(planet._sx - point.x, planet._sy - point.y) < (planet._sr || planet.radius) + 8) return planet;
  }
  return null;
}

function launch() {
  const from = systemById(state.sector, state.ship.atSystem);
  const plan = state.route.plan;
  if (plan && !plan.direct.affordable && plan.via) {
    // Two-hop plan: fly leg one to the refuel stop now; the captain
    // refuels there and plots leg two to the final target on arrival.
    state.flight = beginFlight(state.ship, from, plan.via.stop, plan.via.leg1);
    state.day += plan.via.leg1.days;
    state.selectedPlanet = null;
    thrustHum();
    logEntry(state.log, state.day, `Leg 1 of 2 — via ${plan.via.stop.name}`,
      `Refuel at ${plan.via.stop.name} (~${plan.via.refuelCost} cr), then on to ${state.routeTarget.name}.`, 'info');
    rollVoyageEvent(rng, state.ship, state.day, state.log);
    expireDistress(state);
    rollDistress(state, distressRng);
    expireStorm(state);
    rollStorm(state, stormRng);
    checkEnd();
    return;
  }
  state.flight = beginFlight(state.ship, from, state.routeTarget, state.route.cost);
  state.day += state.route.cost.days;
  state.selectedPlanet = null;
  thrustHum();
  rollVoyageEvent(rng, state.ship, state.day, state.log);
  expireDistress(state);
  rollDistress(state, distressRng);
  expireStorm(state);
  rollStorm(state, stormRng);
  checkEnd();
}

function arrive() {
  const system = state.flight.to;
  state.flight = null;
  state.currentSystem = system;
  state.routeTarget = null;
  state.route = null;
  const firstVisit = !system.visited;
  system.visited = true;
  system.charted = true;
  state.stats.charted = state.sector.systems.filter((s) => s.charted).length;
  recordArrival(state.log, state.day, system);
  if (firstVisit) noteSystemCharted(state, contractRng);
  if (system.signal) state.stats.reachedSignal = true;
  if (firstVisit) arrivalChord();
  if (system.station) {
    const sold = sellCargo(state.ship);
    if (sold > 0) logEntry(state.log, state.day, 'Cargo sold', `Samples sold for ${sold} cr at ${system.name}.`, 'find');
  }
  resolveDistressOnArrival(state, system);
  expireDistress(state);
  expireStorm(state);
  status.textContent = `Arrived at ${system.name}.`;
}

function scanSelected() {
  const planet = state.selectedPlanet;
  if (!planet) return;
  state.scanPulse = 1;
  state.planetFacts = scanFacts(planet, true);
  scanPing();
  if (planet.fragment && planet.scanned >= 2) showBanner('AMBER RESONANCE', `${planet.name} hums at the Signal's pitch. Land and survey it.`);
}

function scanFacts(planet, advance = false) {
  if (advance) return scanPlanet(planet, state.ship.upgrades.has('scanner'));
  const facts = [`${planet.label}`, `yield: ${planet.yieldName}`];
  if (planet.scanned >= 2) facts.push(`${planet.sites.length} survey sites`);
  if (planet.scanned >= 3) facts.push(`hazard class ${planet.hazard}`);
  return facts;
}

function landOn(planet) {
  state.mode = 'surface';
  state.surface = makeSurface(rng, planet);
  state.day += 1;
  logEntry(state.log, state.day, `Touchdown — ${planet.name}`, 'Rover deployed. Drive to the marked sites.', 'info');
}

function updateSurface(presses, dt) {
  const surface = state.surface;
  driveRover(surface, input.keys, dt);
  for (const key of presses) {
    if (key === 'e' || key === 'E') {
      const site = nearestSite(surface);
      if (site) {
        const sample = collectSite(surface, site);
        collectBlip();
        if (sample.fuel) {
          state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + sample.fuel);
          surface.message = `${site.label}: +${sample.fuel} fuel cells loaded.`;
        } else if (addCargo(state.ship, sample)) {
          state.stats.samples++;
        } else {
          surface.message = 'Cargo hold full — sell at a station.';
        }
        const finished = noteSiteCollected(state, contractRng, surface.planet, site);
        if (finished) surface.message = `Contract complete — ${finished.title}: +${finished.reward} cr.`;
      } else {
        surface.scanRing = 1;
        scanPing();
      }
    }
    if (key === 'Enter' || key === 'Escape') leaveSurface();
  }
}

function leaveSurface() {
  const surface = state.surface;
  const planet = surface.planet;
  const progress = surfaceProgress(surface);
  planet.surveyed = progress.taken > 0;
  if (planet.surveyed) state.stats.surveyed++;
  recordSurvey(state.log, state.day, planet, progress.taken);
  let card = null;
  if (planet.fragment && !planet.fragmentTaken && progress.taken >= 1) {
    planet.fragmentTaken = true;
    state.ship.fragments++;
    recordFragment(state.log, state.day, state.ship.fragments, FRAGMENTS_TO_WIN);
    discoveryChime();
    const pips = '●'.repeat(state.ship.fragments) + '○'.repeat(FRAGMENTS_TO_WIN - state.ship.fragments);
    card = {
      kind: 'fragment',
      motif: 'fragment',
      title: 'Amber Fragment',
      text: 'A shard of amber light, warm from the ground. The pulse grows clearer.',
      effectText: `Fragment ${state.ship.fragments} of ${FRAGMENTS_TO_WIN} ${pips} — the Signal bearing sharpens.`,
      day: state.day,
    };
  }
  if (planet.discovery && !planet.discoverySeen && progress.taken >= 1) {
    planet.discoverySeen = true;
    state.stats.discoveries++;
    recordDiscovery(state.log, state.day, planet.discovery);
    discoveryChime();
    const chartedBefore = state.stats.charted;
    const effectSummary = applyDiscoveryEffect(state, planet.discovery);
    if (state.stats.charted > chartedBefore) noteSystemCharted(state, contractRng);
    card = {
      kind: 'discovery',
      motif: planet.discovery.id,
      title: planet.discovery.title,
      text: planet.discovery.text,
      effectText: card ? `${card.effectText} ${effectSummary}` : effectSummary,
      day: state.day,
    };
  }
  if (card) {
    card.footer = `Discoveries ${state.stats.discoveries} / 8 · Fragments ${state.ship.fragments} / ${FRAGMENTS_TO_WIN} · ENTER or click — return to the chart`;
    state.discoveryCard = card;
  }
  state.surface = null;
  state.mode = 'chart';
  checkEnd();
}

function refuel() {
  const missing = state.ship.maxFuel - state.ship.fuel;
  const cost = Math.ceil(missing * 1.2);
  if (state.ship.credits < cost) { warningBuzz(); return; }
  state.ship.credits -= cost;
  state.ship.fuel = state.ship.maxFuel;
  logEntry(state.log, state.day, 'Refuelled', `Tanks full for ${cost} cr.`, 'info');
}

function repair() {
  const missing = state.ship.maxHull - state.ship.hull;
  const cost = Math.ceil(missing * 1.5);
  if (state.ship.credits < cost) { warningBuzz(); return; }
  state.ship.credits -= cost;
  state.ship.hull = state.ship.maxHull;
  logEntry(state.log, state.day, 'Hull repaired', `Plating restored for ${cost} cr.`, 'info');
}

function showBanner(text, subtext) {
  state.banner = { text, subtext };
  state.bannerUntil = state.time + 4.5;
}

function checkEnd() {
  // Feats land the moment their numbers do: each new milestone is
  // written into the log before the score is totalled, so the
  // record and the score never disagree.
  for (const feat of checkFeats(state)) {
    logEntry(state.log, state.day, `Feat earned — ${feat.name}`, `${feat.note}. The guild records it against Kestrel-9.`, 'feat');
  }
  state.stats.score = computeScore();
  if (state.ship.fragments >= FRAGMENTS_TO_WIN && state.stats.reachedSignal) {
    endExpedition(true);
  } else if (state.ship.hull <= 0) {
    state.endReason = 'Hull failure in deep space. Kestrel-9 drifts silent.';
    endExpedition(false);
  } else if (state.day > MISSION_DAYS) {
    state.endReason = `Day ${MISSION_DAYS} came and went. The expedition window closed.`;
    endExpedition(false);
  } else if (state.ship.fuel <= 0 && !state.currentSystem.station) {
    state.endReason = 'Stranded: tanks dry, no station in reach.';
    endExpedition(false);
  }
}

function computeScore() {
  return state.stats.charted * 40 + state.stats.surveyed * 60 + state.stats.samples * 15
    + state.stats.discoveries * 120 + state.ship.fragments * 250 + state.ship.credits
    + (state.contracts ? state.contracts.completed * 50 : 0) + state.stats.rescues * 75
    + (state.feats ? state.feats.earned.length * FEAT_SCORE : 0);
}

function endExpedition(won) {
  state.mode = 'end';
  state.won = won;
  const outSurveyed = state.stats.samples > state.rival.sites ? 150 : 0;
  state.stats.score = computeScore() + (won ? 1000 : 0) + outSurveyed;
  status.textContent = won ? 'Expedition complete: the Signal answers.' : 'Expedition lost.';
}

function draw() {
  if (state.mode === 'title') {
    drawTitle(ctx, stars, state.time, state.sector, state.expedition, state.daily);
    return;
  }
  if (state.mode === 'surface' && state.surface) {
    drawSurface(ctx, state.surface, state.time);
    drawSectorOverview(ctx, state, state.time);
    drawHud(ctx, state);
    const progress = surfaceProgress(state.surface);
    drawControlsHint(ctx, `SURVEY ${state.surface.planet.name} · sites ${progress.taken}/${progress.total} · WASD/arrows drive · E collect · ENTER lift off${state.surface.message ? ' · ' + state.surface.message : ''}`);
  } else {
    drawBackdrop(ctx, stars, state.time);
    if (state.currentSystem && !state.flight) drawPlanetOrbits(ctx, state.currentSystem);
    drawChart(ctx, state.sector, state, state.time);
    if (state.currentSystem && !state.flight) drawPlanetOrbit(ctx, state.currentSystem, state.time, state.sector);
    drawHud(ctx, state);
    drawControlsHint(ctx, state.flight
      ? `EN ROUTE to ${state.flight.to.name} · ${state.flight.cost.fuel.toFixed(1)} fuel · ${state.flight.cost.days} days`
      : 'Click a system to plot a route · ENTER engage drive · click a planet, E scan, ENTER land · F refuel · R repair');
  }
  if (state.banner && state.time < state.bannerUntil) drawBanner(ctx, state.banner.text, state.banner.subtext);
  if (state.discoveryCard) drawDiscoveryCard(ctx, state.discoveryCard, state.time);
  if (state.mode === 'end') drawEnd(ctx, state, state.won);
}
