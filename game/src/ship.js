// The survey ship Kestrel-9: its state (fuel, hull, cargo, credits, clock),
// the cost of a route between systems, and the thrust-and-drift flight
// that carries it across the chart.

import { START_FUEL, START_HULL, START_CREDITS, FUEL_PER_UNIT, DAYS_PER_UNIT } from './config.js';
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

export function routeCost(ship, from, to) {
  const distance = distanceBetween(from, to);
  const engineFactor = ship.upgrades.has('engine') ? 0.75 : 1;
  return {
    distance,
    fuel: Math.ceil(distance * FUEL_PER_UNIT * engineFactor * 10) / 10,
    days: Math.ceil(distance * DAYS_PER_UNIT),
  };
}

export function canAffordRoute(ship, cost) {
  return ship.fuel >= cost.fuel;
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

export function sellCargo(ship) {
  const labFactor = ship.upgrades.has('lab') ? 1.5 : 1;
  const total = ship.cargo.reduce((sum, item) => sum + Math.round(item.value * labFactor), 0);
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
