// Voyage events and the discovery log: the things that happen between
// systems and on surfaces, written into the ship's log so every find
// changes what the player does next.

import { EVENT_KINDS } from './config.js';
import { pick, chance } from './rng.js';
import { applyHazard } from './ship.js';
import { distanceBetween } from './sector.js';

export function makeLog() {
  return [];
}

export function logEntry(log, day, title, text, kind = 'info') {
  log.unshift({ day, title, text, kind });
  if (log.length > 40) log.pop();
}

export function rollVoyageEvent(rng, ship, day, log) {
  if (!chance(rng, 0.45)) return null;
  const event = pick(rng, EVENT_KINDS);
  if (event.id === 'storm' || event.id === 'drift') {
    const damage = applyHazard(ship, 2);
    logEntry(log, day, event.title, `${event.text} Hull −${damage}.`, 'hazard');
  } else if (event.id === 'derelict') {
    const salvage = 60;
    ship.credits += salvage;
    logEntry(log, day, event.title, `${event.text} Salvage sold for ${salvage} cr.`, 'find');
  } else if (event.id === 'comet') {
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 12);
    logEntry(log, day, event.title, `${event.text} Refined +12 fuel.`, 'find');
  } else if (event.id === 'signal') {
    logEntry(log, day, event.title, event.text, 'signal');
  }
  return event;
}

export function recordDiscovery(log, day, discovery) {
  logEntry(log, day, `Discovery — ${discovery.title}`, discovery.text, 'discovery');
}

// A discovery changes the next move: each one pays out in credits, fuel,
// hull, or a freshly charted system, and the card the player reads says
// exactly what changed. Returns the one-line summary for that card.
export function applyDiscoveryEffect(state, discovery) {
  const { ship, sector } = state;
  if (discovery.effect === 'credits') {
    ship.credits += discovery.amount;
    return `${discovery.effectText}: +${discovery.amount} cr.`;
  }
  if (discovery.effect === 'fuel') {
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + discovery.amount);
    return `${discovery.effectText}: +${discovery.amount} fuel.`;
  }
  if (discovery.effect === 'hull') {
    ship.hull = Math.min(ship.maxHull, ship.hull + discovery.amount);
    return `${discovery.effectText}: +${discovery.amount} hull.`;
  }
  if (discovery.effect === 'reveal') {
    const here = sector.systems.find((s) => s.id === ship.atSystem);
    const uncharted = sector.systems.filter((s) => !s.charted && s.id !== ship.atSystem);
    if (here && uncharted.length) {
      uncharted.sort((a, b) => distanceBetween(here, a) - distanceBetween(here, b));
      const found = uncharted[0];
      found.charted = true;
      state.stats.charted = sector.systems.filter((s) => s.charted).length;
      return `${discovery.effectText}: ${found.name} is charted.`;
    }
    ship.credits += 40;
    return `${discovery.effectText}: the guild pays 40 cr for the bearing.`;
  }
  return discovery.effectText || '';
}

export function recordFragment(log, day, count, needed) {
  logEntry(log, day, 'Amber Fragment recovered', `Fragment ${count} of ${needed}. The pulse grows clearer.`, 'fragment');
}

export function recordArrival(log, day, system) {
  logEntry(log, day, `Arrived — ${system.name}`, `${system.planets.length} world${system.planets.length === 1 ? '' : 's'} in reach${system.station ? ' · station services open' : ''}.`, 'info');
}

export function recordSurvey(log, day, planet, samples) {
  logEntry(log, day, `Survey complete — ${planet.name}`, `${samples} sample${samples === 1 ? '' : 's'} aboard. Yield: ${planet.yieldName}.`, 'find');
}
