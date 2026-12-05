// Guild contracts: the cartographers' guild posts named survey work
// and pays credits when it is done. Two contracts stand open at a
// time, each with its own count and reward, and a finished one is
// replaced at once — so wherever the captain flies next, the route
// already has a price on it. Contracts draw from their own seeded
// stream, so the board a seed deals is the board every captain
// flying that seed is offered.

import { CONTRACT_TEMPLATES } from './config.js';
import { pick } from './rng.js';
import { logEntry } from './events.js';

export const ACTIVE_CONTRACTS = 2;

export function makeContracts(rng, sector) {
  const contracts = { active: [], completed: 0 };
  while (contracts.active.length < ACTIVE_CONTRACTS) {
    const next = nextContract(rng, sector, contracts.active);
    if (!next) break;
    contracts.active.push(next);
  }
  return contracts;
}

// Deal one fresh contract from the templates not already open and
// still finishable in this sector: a contract whose work has run
// out — every ice site taken, every system charted — is never
// posted, so an open contract can always be completed.
export function nextContract(rng, sector, active) {
  const open = new Set(active.map((contract) => contract.id));
  const offers = CONTRACT_TEMPLATES.filter(
    (template) => !open.has(template.id) && contractFeasible(sector, template),
  );
  if (!offers.length) return null;
  return { ...pick(rng, offers), progress: 0 };
}

export function contractFeasible(sector, template) {
  if (template.kind === 'chart') {
    return sector.systems.filter((system) => !system.charted).length >= template.count;
  }
  let remaining = 0;
  for (const system of sector.systems) {
    for (const planet of system.planets) {
      for (const site of planet.sites) {
        if (site.taken) continue;
        if (template.kind === 'samples') remaining++;
        else if (template.kind === 'planetKind' && planet.kind === template.target) remaining++;
        else if (template.kind === 'siteKind' && site.kind === template.target) remaining++;
      }
    }
  }
  return remaining >= template.count;
}

// Advance every open contract the event counts toward. A contract
// that reaches its count pays its reward into the ship's credits,
// writes the payment into the discovery log, and is replaced by a
// fresh posting before the captain plots the next route. Returns
// the contract just completed, if any, so the surface can say so.
function advanceContracts(state, rng, countsToward) {
  const contracts = state.contracts;
  if (!contracts) return null;
  let completed = null;
  for (const contract of [...contracts.active]) {
    if (!countsToward(contract)) continue;
    contract.progress++;
    if (contract.progress < contract.count) continue;
    state.ship.credits += contract.reward;
    const standingBefore = guildStanding(contracts.completed);
    contracts.completed++;
    logEntry(state.log, state.day, `Contract complete — ${contract.title}`,
      `The guild pays ${contract.reward} cr. A new contract is posted.`, 'contract');
    const standingAfter = guildStanding(contracts.completed);
    if (standingAfter !== standingBefore) {
      logEntry(state.log, state.day, `Guild standing — ${standingAfter}`,
        `The cartographers' guild now counts the Kestrel-9 ${standingAfter}.`, 'contract');
    }
    completed = contract;
    const replacement = nextContract(rng, state.sector, contracts.active);
    contracts.active = contracts.active.filter((open) => open !== contract);
    if (replacement) contracts.active.push(replacement);
  }
  return completed;
}

export function noteSiteCollected(state, rng, planet, site) {
  return advanceContracts(state, rng, (contract) =>
    contract.kind === 'samples'
    || (contract.kind === 'planetKind' && planet.kind === contract.target)
    || (contract.kind === 'siteKind' && site.kind === contract.target));
}

export function noteSystemCharted(state, rng) {
  return advanceContracts(state, rng, (contract) => contract.kind === 'chart');
}

// The one line the HUD prints per open contract: its name, how far
// the work has come, and what finishing it pays.
export function contractLine(contract) {
  return `${contract.title} ${contract.progress}/${contract.count} · ${contract.reward} cr`;
}

// The guild keeps a standing for every captain who flies its work:
// paid contracts move the Kestrel-9 up a short ladder of trust, and
// the ladder is printed on the board itself, so the captain always
// knows how the guild counts her before choosing the next route.
const STANDING_TIERS = [
  [8, 'Master'],
  [5, 'Chartered'],
  [3, 'Trusted'],
  [1, 'Known'],
  [0, 'Unproven'],
];

export function guildStanding(completed) {
  for (const [floor, name] of STANDING_TIERS) {
    if (completed >= floor) return name;
  }
  return 'Unproven';
}

// The standing as the board prints it, on the GUILD CONTRACTS
// header line: the tier the paid work has earned, and the count
// that earned it.
export function standingLine(contracts) {
  if (!contracts) return '';
  return `standing: ${guildStanding(contracts.completed)} · ${contracts.completed} paid`;
}
