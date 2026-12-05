// Deterministic screenshot scenes: ?shot=title|chart|survey|discovery|signal
// puts the game into a fixed, seeded moment so the entry's screenshots are
// real renders of the game's own code, identical on every load.

import { logEntry } from './events.js';
import { makeSurface } from './survey.js';
import { planRoute } from './ship.js';
import { systemById } from './sector.js';
import { CONTRACT_TEMPLATES } from './config.js';

export function applyShot(state, shot, rng) {
  if (shot === 'title') {
    state.mode = 'title';
    return;
  }
  state.mode = 'chart';
  seedExpedition(state);
  if (shot === 'chart') chartScene(state);
  else if (shot === 'survey') surveyScene(state, rng);
  else if (shot === 'discovery') discoveryScene(state);
  else if (shot === 'signal') signalScene(state);
  else if (shot === 'end') endScene(state);
}

function seedExpedition(state) {
  const { sector, ship } = state;
  state.day = 34;
  ship.fuel = 20;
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
  // Seeded oldest-first: logEntry prepends, so the panel reads
  // newest-first (day 31 on top) exactly as a live log would.
  logEntry(state.log, 21, 'Arrived — Ostra', '3 world(s) in reach.', 'info');
  logEntry(state.log, 24, 'Solar storm', 'A flare front crosses the route. Hull −8.', 'hazard');
  logEntry(state.log, 26, 'Survey complete — Ostra II', '3 sample(s) aboard. Yield: resonant crystal.', 'find');
  logEntry(state.log, 28, 'Amber Fragment recovered', 'Fragment 2 of 5. The pulse grows clearer.', 'fragment');
  logEntry(state.log, 31, 'Discovery — The Glass Garden', 'A valley of crystal trees humming at one shared note.', 'discovery');
  stageRival(state);
  stageContracts(state);
  stageStorm(state);
  stageDistress(state);
  stageFeats(state);
}

// The guild board at day 34: two contracts already paid out, one
// half done, one fresh off the board. Staged by template id so the
// frames never move with the contract stream's draws.
function stageContracts(state) {
  const byId = (id) => CONTRACT_TEMPLATES.find((template) => template.id === id);
  state.contracts = {
    active: [
      { ...byId('ice-cores'), progress: 1 },
      { ...byId('wreck-salvage'), progress: 0 },
    ],
    completed: 2,
  };
}

// The rival at day 34: seven sites claimed, caught mid-flight from
// Sorrel toward Vigil — the same system the captain is plotting for.
// Frozen (live: false) so every screenshot frame is identical.
function stageRival(state) {
  const rival = state.rival;
  const from = state.sector.systems.find((s) => s.name === 'Sorrel') || state.sector.systems[12];
  const to = state.sector.systems.find((s) => s.name === 'Vigil') || state.sector.systems[11];
  rival.live = false;
  rival.sites = 7;
  rival.systemsWorked = 6;
  rival.from = from;
  rival.to = to;
  rival.atSystem = from.id;
  rival.mode = 'flight';
  rival.x = from.x + (to.x - from.x) * 0.5;
  rival.y = from.y + (to.y - from.y) * 0.5;
  rival.angle = Math.atan2(to.y - from.y, to.x - from.x);
  rival.trail = [];
  for (let i = 1; i <= 14; i++) {
    rival.trail.push({
      x: rival.x - Math.cos(rival.angle) * i * 4.2,
      y: rival.y - Math.sin(rival.angle) * i * 4.2,
    });
  }
  rival.lastClaim = { planetName: 'Sorrel II', siteLabel: 'Derelict wreck', day: 33 };
  logEntry(state.log, 33, 'Rival claim — RV DUSKWING', 'Capt. I. Marsh surveyed the derelict wreck on Sorrel II first.', 'rival');
}

// An open distress call at day 34: a freighter at Halcyon (charted,
// a station, clear of the plotted Vigil route) paying 130 cr to
// whoever answers before day 47 — the detour decision riding the
// same frames as the route it competes with.
function stageDistress(state) {
  const host = state.sector.systems.find((system) => system.name === 'Halcyon' && system.charted)
    || state.sector.systems.find((system) => system.charted && system.id !== state.ship.atSystem && !system.signal);
  if (!host) return;
  state.distress = { systemId: host.id, reward: 130, expiresDay: 47 };
  logEntry(state.log, 34, `Distress beacon — ${host.name}`,
    'A freighter is calling for aid. Answer before day 47 for 130 cr.', 'distress');
}

// A storm cell at day 34: solar weather sitting over Umbral Post
// (charted, no station, clear of the plotted Vigil route, of the
// Halcyon distress call and of every second-line label) until
// day 48 — priced weather riding the same frames as the routes
// it could reroute, without moving a single staged price. Logged
// on day 33, before the day-34 distress call is staged, so the
// panel still reads newest-first.
function stageStorm(state) {
  const host = state.sector.systems.find((system) => system.name === 'Umbral Post' && system.charted)
    || state.sector.systems.find((system) => system.charted && !system.station && !system.signal
      && system.id !== state.ship.atSystem
      && (!state.distress || system.id !== state.distress.systemId));
  if (!host) return;
  state.storm = { systemId: host.id, expiresDay: 48 };
  logEntry(state.log, 33, `Storm cell — ${host.name}`,
    `A solar storm cell sits over ${host.name}. Legs to or from it burn +3.0 fuel until day 48.`, 'storm');
}

// The feats on record at day 34, earned by the staged numbers
// themselves (7 charted, 9 samples, 2 contracts paid, 9 sites to
// the rival's 7) — staged as earned ids so the top bar reads the
// same in every frame without re-running the checks.
function stageFeats(state) {
  state.feats = { earned: ['first-chart', 'sample-haul', 'guild-friend', 'ahead-of-duskwang'] };
}

// The home world's three staged sites, shared by the chart and
// survey scenes: the chart frame prints the count in its planet
// facts and the survey frame lands on the same world, so both
// screenshots must name the same number or the frames disagree
// about one planet. One taken beside the rover's track, one
// waiting, one already claimed by the rival.
export function stagedHomeSites() {
  return [
    { kind: 'ruins', label: 'Amber ruins', sample: 'etched tablet', value: 65, fuel: 0, x: 0.28, y: 0.54, taken: true },
    { kind: 'wreck', label: 'Derelict wreck', sample: 'salvaged parts', value: 42, fuel: 0, x: 0.52, y: 0.46, taken: false },
    // The geyser field is already gone: the rival surveyed it first,
    // which is what her magenta claim label on the surface means.
    { kind: 'geyser', label: 'Geyser field', sample: 'mineral sample', value: 18, fuel: 0, x: 0.44, y: 0.84, taken: true, rivalClaimed: true },
  ];
}

function chartScene(state) {
  const from = systemById(state.sector, state.ship.atSystem);
  // Vigil is out of direct range on 20 fuel; the planner answers with a
  // two-hop refuel chain, which is the chart shot's whole point.
  const target = state.sector.systems.find((s) => s.name === 'Vigil') || state.sector.systems[9];
  const plan = planRoute(state.ship, state.sector, from, target, state.storm ? state.storm.systemId : null);
  state.routeTarget = target;
  state.route = { cost: plan.direct.cost, affordable: plan.direct.affordable, plan };
  const planet = from.planets[0];
  planet.sites = stagedHomeSites();
  planet.scanned = 3;
  state.selectedPlanet = planet;
  state.planetFacts = [
    `${planet.label}`,
    `yield: ${planet.yieldName}`,
    `${planet.sites.length} survey sites`,
    `hazard class ${planet.hazard}`,
  ];
  state.scanPulse = 0.65;
  state.ship.angle = -0.45;
  // Caught just after departure, still drifting out of the home system:
  // the velocity vector ahead of the nose reads thrust-and-drift in the
  // cover frame, and the trail behind agrees with it. The hull sits a
  // short run out along its own velocity — clear of the home star's
  // glow and name label — so the silhouette reads as a ship under way
  // rather than a mark stamped over the star it just left.
  state.ship.vx = 6.5;
  state.ship.vy = -3.2;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const ux = state.ship.vx / speed;
  const uy = state.ship.vy / speed;
  state.ship.x += ux * 38;
  state.ship.y += uy * 38;
  state.ship.trail = [];
  for (let i = 0; i < 14; i++) {
    state.ship.trail.push({ x: state.ship.x - ux * i * 7.5, y: state.ship.y - uy * i * 7.5 });
  }
}

function surveyScene(state, rng) {
  const system = state.currentSystem;
  const planet = system.planets[0];
  // Stage three sites inside the visible frame (the side panel covers
  // x > 0.68): one already collected beside the rover's track, two
  // still waiting — the survey loop mid-action on an ocean shore.
  // The same staged list the chart scene prints, so the two frames
  // agree on this world's site count.
  planet.sites = stagedHomeSites();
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
  surface.scanRing = 0.75;
  surface.message = `${planet.sites[0] ? planet.sites[0].label : 'Site'}: sample secured.`;
  logEntry(state.log, 34, `Touchdown — ${planet.name}`, 'Rover deployed. Drive to the marked sites.', 'info');
}

function discoveryScene(state) {
  state.stats.discoveries = 3;
  state.ship.credits = 441;
  logEntry(state.log, 34, 'Discovery — The Glass Garden', 'A valley of crystal trees humming at one shared note.', 'discovery');
  state.discoveryCard = {
    kind: 'discovery',
    motif: 'garden',
    title: 'The Glass Garden',
    text: 'A valley of crystal trees humming at one shared note.',
    effectText: 'Crystal cuttings crated for the guild: +55 cr.',
    footer: 'Discoveries 3 / 8 · Fragments 2 / 5 · ENTER or click — return to the chart',
    day: 34,
  };
}

function signalScene(state) {
  state.ship.fragments = 4;
  state.feats.earned.push('fragment-bearer');
  state.stats.discoveries = 3;
  state.banner = { text: 'AMBER FRAGMENT RECOVERED', subtext: '4 of 5 — the pulse grows clearer.' };
  state.bannerUntil = 9999;
  logEntry(state.log, 34, 'Amber Fragment recovered', 'Fragment 4 of 5. The pulse grows clearer.', 'fragment');
  logEntry(state.log, 33, 'Discovery — The Ninth Door', 'A freestanding door in vacuum. It is warm to the touch.', 'discovery');
  // Docked at a station for the final push: the market board prices
  // the three samples in the hold and lists all six upgrades (the
  // deep scanner already fitted), with the last hop to the Signal
  // Source plotted from the dock.
  const dock = state.sector.systems.find((s) => s.name === 'Tallow Prime' && s.station)
    || state.sector.systems.find((s) => s.station && s.id !== state.ship.atSystem)
    || systemById(state.sector, state.ship.atSystem);
  dock.charted = true;
  dock.visited = true;
  state.ship.x = dock.x;
  state.ship.y = dock.y;
  state.ship.atSystem = dock.id;
  state.currentSystem = dock;
  state.selectedPlanet = null;
  state.planetFacts = [];
  logEntry(state.log, 34, `Docked — ${dock.name}`, 'Station services open; manifest priced.', 'info');
  const from = systemById(state.sector, state.ship.atSystem);
  const target = state.sector.systems[state.sector.systems.length - 1];
  const plan = planRoute(state.ship, state.sector, from, target, state.storm ? state.storm.systemId : null);
  state.routeTarget = target;
  state.route = { cost: plan.direct.cost, affordable: plan.direct.affordable, plan };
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
  state.stats.rescues = 3;
  state.stats.score = 5210;
  state.ship.credits = 1240;
  state.rival.sites = 23;
  if (state.contracts) state.contracts.completed = 9;
  state.stats.reachedSignal = true;
  state.ship.upgrades.add('tank');
  state.feats = { earned: ['first-chart', 'deep-reach', 'sample-haul', 'rich-haul', 'fragment-bearer', 'signal-found', 'discovery-keeper', 'guild-friend', 'rescuer', 'ahead-of-duskwang', 'station-regular'] };
}
