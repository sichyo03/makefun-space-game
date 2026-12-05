// Storm cells: the Reach's priced weather. A solar storm cell
// sits over one charted system at a time; every leg with that
// system at either end burns extra fuel pushing through the cell,
// and the route planner prices the surcharge into each leg — so
// the cheapest route is sometimes the one that goes around. The
// cell rides the chart as a swirling ring and the navigation
// panel as a priced line, so the weather is weighed in fuel
// before the drive engages, never discovered after. One cell at
// a time; it deals from its own seeded stream.

import { STORM } from './config.js';
import { chance, pick } from './rng.js';
import { logEntry } from './events.js';

// Roll for a new cell on departure. Only charted systems can sit
// under a named cell — the weather over an uncharted star has no
// name to price — and never the system the ship is leaving or
// the Signal Source itself.
export function rollStorm(state, rng) {
  if (state.storm) return null;
  if (!chance(rng, STORM.spawnChance)) return null;
  const candidates = state.sector.systems.filter(
    (system) => system.charted && !system.signal && system.id !== state.ship.atSystem,
  );
  if (!candidates.length) return null;
  const host = pick(rng, candidates);
  const cell = {
    systemId: host.id,
    expiresDay: state.day + STORM.lifetimeDays,
  };
  state.storm = cell;
  logEntry(state.log, state.day, `Storm cell — ${host.name}`,
    `A solar storm cell sits over ${host.name}. Legs to or from it burn +${STORM.surcharge.toFixed(1)} fuel until day ${cell.expiresDay}.`, 'storm');
  return cell;
}

// A cell past its day clears: the weather moves on and legs
// through the system price clean again. Returns true when a
// cell cleared.
export function expireStorm(state) {
  const cell = state.storm;
  if (!cell || state.day <= cell.expiresDay) return false;
  const host = state.sector.systems.find((system) => system.id === cell.systemId);
  state.storm = null;
  logEntry(state.log, state.day, `Storm cell cleared — ${host ? host.name : 'the deep Reach'}`,
    'The weather has moved on. Legs price clean again.', 'storm');
  return true;
}

// The system under the cell, or null when the Reach is clear.
export function stormSystem(state) {
  if (!state.storm) return null;
  return state.sector.systems.find((system) => system.id === state.storm.systemId) || null;
}

// The one-line navigation readout: where the cell sits, what a
// leg through it costs, and the day it clears — the weather in
// a single line.
export function stormLine(state) {
  const host = stormSystem(state);
  if (!host) return null;
  return `STORM CELL — ${host.name}: legs +${STORM.surcharge.toFixed(1)} fuel · clears day ${state.storm.expiresDay}`;
}
