// Distress beacons: the Reach's one priced interruption. A freighter
// in trouble lights a beacon at a charted system; answering it costs
// the fuel and days of the detour and pays guild credits on arrival,
// ignoring it lets the signal fade. The beacon rides the chart as a
// pulsing ring and the navigation panel as a priced line, so the
// next route is plotted against a decision, not just a destination.
// One beacon at a time; it deals from its own seeded stream.

import { DISTRESS } from './config.js';
import { chance, intRange, pick } from './rng.js';
import { logEntry } from './events.js';

// Roll for a new beacon on departure. Only charted systems can call
// for aid — an uncharted star has no name to call from — and never
// the system the ship is leaving or the Signal Source itself.
export function rollDistress(state, rng) {
  if (state.distress) return null;
  if (!chance(rng, DISTRESS.spawnChance)) return null;
  const candidates = state.sector.systems.filter(
    (system) => system.charted && !system.signal && system.id !== state.ship.atSystem,
  );
  if (!candidates.length) return null;
  const host = pick(rng, candidates);
  const beacon = {
    systemId: host.id,
    reward: intRange(rng, DISTRESS.rewardMin, DISTRESS.rewardMax),
    expiresDay: state.day + DISTRESS.lifetimeDays,
  };
  state.distress = beacon;
  logEntry(state.log, state.day, `Distress beacon — ${host.name}`,
    `A freighter is calling for aid. Answer before day ${beacon.expiresDay} for ${beacon.reward} cr.`, 'distress');
  return beacon;
}

// Arrival at the beacon's system answers the call: the crew is safe
// and the guild pays the posted reward. Returns the reward paid, or
// null when the arrival was somewhere else.
export function resolveDistressOnArrival(state, system) {
  const beacon = state.distress;
  if (!beacon || beacon.systemId !== system.id) return null;
  state.distress = null;
  state.ship.credits += beacon.reward;
  state.stats.rescues++;
  logEntry(state.log, state.day, `Rescue complete — ${system.name}`,
    `Crew safe aboard. The guild pays ${beacon.reward} cr for the answer.`, 'distress');
  return beacon.reward;
}

// A beacon left unanswered past its day fades: the signal is gone
// and the Reach moves on. Returns true when a beacon faded.
export function expireDistress(state) {
  const beacon = state.distress;
  if (!beacon || state.day <= beacon.expiresDay) return false;
  const host = state.sector.systems.find((system) => system.id === beacon.systemId);
  state.distress = null;
  logEntry(state.log, state.day, `Distress beacon faded — ${host ? host.name : 'the deep Reach'}`,
    'No answer came in time. The signal is gone.', 'distress');
  return true;
}

// The one-line navigation readout: where the call is, what answering
// pays, and the day it fades — the decision in a single line.
export function distressLine(state) {
  const beacon = state.distress;
  if (!beacon) return null;
  const host = state.sector.systems.find((system) => system.id === beacon.systemId);
  if (!host) return null;
  return `⚠ DISTRESS — ${host.name}: answer for ${beacon.reward} cr · fades day ${beacon.expiresDay}`;
}
