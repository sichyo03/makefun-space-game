// The survey ship Kestrel-9: its state (fuel, hull, cargo, credits, clock),
// the cost of a route between systems, and the thrust-and-drift flight
// that carries it across the chart.

import { START_FUEL, START_HULL, START_CREDITS, FUEL_PER_UNIT, DAYS_PER_UNIT, LANE_FUEL_FACTOR, STORM } from './config.js';
import { distanceBetween } from './sector.js';

export function makeShip(home) {
  return {
    x: home.x, y: home.y, vx: 0, vy: 0, angle: -Math.PI / 2,
    atSystem: home.id,
    fuel: START_FUEL, maxFuel: START_FUEL,
    hull: START_HULL, maxHull: START_HULL,
    credits: START_CREDITS,
    cargo: [], cargoMax: 10,
    upgrades: new Set(),
    fragments: 0,
    trail: [],
  };
}

// The storm surcharge on one leg: a leg with the storm cell's
// system at either end burns the flat surcharge pushing through
// the weather. Pure pricing — the cell itself lives in storms.js.
export function stormFuelFor(from, to, stormId) {
  if (stormId === null || stormId === undefined) return 0;
  return (from.id === stormId || to.id === stormId) ? STORM.surcharge : 0;
}

export function routeCost(ship, from, to, stormId = null) {
  const distance = distanceBetween(from, to);
  const engineFactor = ship.upgrades.has('engine') ? 0.75 : 1;
  // A charted lane — both ends surveyed — burns less fuel: the
  // currents are known and the bearings are beaconed, so the same
  // jump costs 15% less than a blind one. Charting a system is
  // therefore also an investment in every future route through it.
  const lane = Boolean(from.charted && to.charted);
  const laneFactor = lane ? LANE_FUEL_FACTOR : 1;
  // A storm cell over either end adds its flat surcharge after the
  // lane and engine discounts: weather is weather, whatever the
  // bearings say. The planner names it per leg, so a captain can
  // price going around instead of through.
  const stormFuel = stormFuelFor(from, to, stormId);
  const baseFuel = Math.ceil(distance * FUEL_PER_UNIT * engineFactor * laneFactor * 10) / 10;
  return {
    distance,
    fuel: Math.round((baseFuel + stormFuel) * 10) / 10,
    days: Math.ceil(distance * DAYS_PER_UNIT),
    lane,
    storm: stormFuel > 0,
    stormFuel,
  };
}

export function canAffordRoute(ship, cost) {
  return ship.fuel >= cost.fuel;
}

// The route planner: prices the direct leg and, alongside it, the best
// two-hop alternative through a station — leg one on the fuel already
// aboard, a refuel at the stop (priced at the station's rate), then leg
// two on a full tank. A far system the tanks cannot reach directly can
// still be reached in two hops, and the planner shows both prices so
// the captain chooses with the numbers in front of them.
export function planRoute(ship, sector, from, to, stormId = null) {
  const directCost = routeCost(ship, from, to, stormId);
  const direct = { cost: directCost, affordable: canAffordRoute(ship, directCost) };
  let via = null;
  for (const stop of sector.systems) {
    if (!stop.station || stop.id === from.id || stop.id === to.id) continue;
    const leg1 = routeCost(ship, from, stop, stormId);
    const leg2 = routeCost(ship, stop, to, stormId);
    if (leg1.fuel > ship.fuel || leg2.fuel > ship.maxFuel) continue;
    const totalFuel = Math.round((leg1.fuel + leg2.fuel) * 10) / 10;
    const totalDays = leg1.days + leg2.days;
    if (!via || totalFuel < via.totalFuel || (totalFuel === via.totalFuel && totalDays < via.totalDays)) {
      const fuelAfterLeg1 = ship.fuel - leg1.fuel;
      via = {
        stop, leg1, leg2, totalFuel, totalDays,
        refuelCost: Math.ceil((ship.maxFuel - fuelAfterLeg1) * 1.2),
      };
    }
  }
  return { direct, via };
}

export function planReachable(plan) {
  return plan.direct.affordable || plan.via !== null;
}

// The fuel reserve: the cheapest direct leg from here to a station —
// the fuel that must stay in the tanks if the captain is ever to
// refuel again — priced exactly as the planner prices it, lane,
// engine and storm included, so the reserve and the plotted legs
// can never disagree. Spare is what sits above the reserve: the
// fuel the next decision may actually spend. A negative spare is
// the stranding warning read before the burn, not after it: tanks
// dry away from a station ends the expedition. Docked at a station
// the reserve is zero and the whole tank is spare.
export function fuelReserve(ship, sector, from, stormId = null) {
  if (!from) return null;
  if (from.station) {
    return { reserve: 0, spare: Math.round(ship.fuel * 10) / 10, station: from };
  }
  let best = null;
  for (const stop of sector.systems) {
    if (!stop.station || stop.id === from.id) continue;
    const cost = routeCost(ship, from, stop, stormId);
    if (!best || cost.fuel < best.reserve) best = { reserve: cost.fuel, station: stop };
  }
  if (!best) return null;
  return {
    reserve: best.reserve,
    spare: Math.round((ship.fuel - best.reserve) * 10) / 10,
    station: best.station,
  };
}

// The direct reach: how many other systems the fuel aboard can
// reach in one leg from here — the choice set the next burn is
// picked from — priced by routeCost exactly as plotted legs are,
// lane, engine and storm included, so the count and the planner
// can never disagree. Refuel hops reach further and the planner
// prices those per target; this counts only what the tanks
// already hold. Beside the fuel reserve it brackets the burn:
// the reserve is what must stay, the reach is what may go.
export function systemsInReach(ship, sector, from, stormId = null) {
  if (!from) return null;
  let count = 0;
  for (const system of sector.systems) {
    if (system.id === from.id) continue;
    if (canAffordRoute(ship, routeCost(ship, from, system, stormId))) count++;
  }
  return { count, total: sector.systems.length - 1 };
}

// Reach ring radius in chart px: one leg on the fuel aboard, blind rate.
export function reachRadiusPx(ship) {
  const engineFactor = ship.upgrades.has('engine') ? 0.75 : 1;
  return (ship.fuel / (FUEL_PER_UNIT * engineFactor)) * 10;
}

export function beginFlight(ship, from, to, cost) {
  ship.fuel = Math.max(0, ship.fuel - cost.fuel);
  ship.atSystem = null;
  return {
    from, to, cost,
    t: 0,
    duration: Math.max(1.2, cost.distance / 6),
    sx: ship.x, sy: ship.y,
  };
}

export function stepFlight(ship, flight, dt) {
  flight.t += dt / flight.duration;
  const t = Math.min(1, flight.t);
  const ease = t * t * (3 - 2 * t);
  const nx = flight.sx + (flight.to.x - flight.sx) * ease;
  const ny = flight.sy + (flight.to.y - flight.sy) * ease;
  ship.vx = nx - ship.x;
  ship.vy = ny - ship.y;
  ship.x = nx;
  ship.y = ny;
  if (Math.abs(ship.vx) + Math.abs(ship.vy) > 0.01) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  if (t >= 1) {
    ship.atSystem = flight.to.id;
    ship.vx = 0;
    ship.vy = 0;
    return true;
  }
  return false;
}

export function addCargo(ship, item) {
  if (ship.cargo.length >= ship.cargoMax) return false;
  ship.cargo.push(item);
  return true;
}

// What the hold is worth at a station market right now: face value
// per sample, or 1.5× with the survey lab fitted. The station panel
// prints this as the cargo manifest, so the price of the next sale
// is known before the captain commits to the route.
export function cargoValue(ship) {
  const labFactor = ship.upgrades.has('lab') ? 1.5 : 1;
  return ship.cargo.reduce((sum, item) => sum + Math.round(item.value * labFactor), 0);
}

export function sellCargo(ship) {
  const total = cargoValue(ship);
  ship.credits += total;
  ship.cargo = [];
  return total;
}

export function applyHazard(ship, hazard) {
  const shieldFactor = ship.upgrades.has('shield') ? 0.5 : 1;
  const damage = Math.round(hazard * 4 * shieldFactor);
  ship.hull = Math.max(0, ship.hull - damage);
  return damage;
}

export function buyUpgrade(ship, upgrade) {
  if (ship.upgrades.has(upgrade.id) || ship.credits < upgrade.cost) return false;
  ship.credits -= upgrade.cost;
  ship.upgrades.add(upgrade.id);
  if (upgrade.id === 'tank') { ship.maxFuel += 40; ship.fuel += 40; }
  if (upgrade.id === 'cargo') ship.cargoMax += 8;
  return true;
}
