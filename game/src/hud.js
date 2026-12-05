// The heads-up display: ship gauges (fuel, hull, credits, day, cargo),
// the selected-system readout with route costs, mission objectives, and
// the discovery log — the numbers a captain steers by, always on screen.

import { VIEW, MISSION_DAYS, FRAGMENTS_TO_WIN, UPGRADES } from './config.js';
import { panel, INK, DIM, AMBER } from './render.js';
import { chartedCount, worldCount } from './sector.js';
import { contractLine, standingLine } from './contracts.js';
import { distressLine } from './distress.js';
import { stormLine } from './storms.js';
import { cargoValue, fuelReserve, systemsInReach } from './ship.js';
import { featsSummary } from './feats.js';

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
}

function drawTopBar(ctx, state) {
  const { ship } = state;
  panel(ctx, 14, 10, VIEW.width - 28, 56);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('AMBER REACH', 28, 34);
  ctx.fillStyle = DIM;
  ctx.font = '11px system-ui, sans-serif';
  const feats = featsSummary(state);
  ctx.fillText(`SSV KESTREL-9 · EXPEDITION ${state.expedition}${state.daily ? ' · DAILY' : ''} · FEATS ${feats.earned}/${feats.total}`, 28, 52);
  gauge(ctx, 290, 22, 104, 'FUEL', ship.fuel, ship.maxFuel, '#ffb347');
  gauge(ctx, 452, 22, 104, 'HULL', ship.hull, ship.maxHull, '#7fe0a8');
  stat(ctx, 628, 34, 'CREDITS', `${ship.credits} cr`);
  stat(ctx, 748, 34, 'DAY', `${state.day} / ${MISSION_DAYS}`);
  stat(ctx, 856, 34, 'CARGO', `${ship.cargo.length} / ${ship.cargoMax}`);
  stat(ctx, 962, 34, 'FRAGMENTS', `${ship.fragments} / ${FRAGMENTS_TO_WIN}`);
  stat(ctx, 1086, 34, 'CHARTED', `${chartedCount(state.sector)} / ${state.sector.systems.length}`);
}

function gauge(ctx, x, y, w, name, value, max, color) {
  ctx.fillStyle = DIM;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(name, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y + 5, w, 9);
  const frac = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = frac < 0.22 ? '#ff6b5e' : color;
  ctx.fillRect(x, y + 5, w * frac, 9);
  ctx.fillStyle = INK;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`${Math.round(value)} / ${max}`, x + w + 6, y + 13);
}

function stat(ctx, x, y, name, value) {
  ctx.fillStyle = DIM;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(name, x, y - 8);
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(value, x, y + 12);
}

function drawSidePanel(ctx, state) {
  const x = 872;
  const y = 80;
  const w = 394;
  panel(ctx, x, y, w, 585);
  let cy = y + 26;
  cy = drawObjectives(ctx, state, x, cy, w);
  cy = drawContracts(ctx, state, x, cy, w);
  cy = drawSelection(ctx, state, x, cy, w);
  drawLog(ctx, state, x, cy, w, y + 585);
}

function drawObjectives(ctx, state, x, cy, w) {
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('MISSION OBJECTIVES', x + 16, cy);
  // The expedition code rides the same baseline, right-aligned, so the
  // daily sector is named in every frame without costing the log a line.
  ctx.textAlign = 'right';
  ctx.fillText(`${state.expedition}${state.daily ? ' · DAILY' : ''}`, x + w - 16, cy);
  ctx.textAlign = 'left';
  cy += 18;
  const rival = state.rival;
  const heading = rival && rival.mode === 'flight' && rival.to ? ` → ${rival.to.name}` : '';
  // The deadline objective carries the time budget — days left in
  // the window — so a plotted route's days are weighed against
  // what remains, not only against the fuel aboard.
  const objectives = [
    { text: `Recover Amber Fragments (${state.ship.fragments}/${FRAGMENTS_TO_WIN})`, done: state.ship.fragments >= FRAGMENTS_TO_WIN },
    { text: `Chart the sector (${chartedCount(state.sector)}/26 systems)`, done: chartedCount(state.sector) >= 26 },
    { text: `Log discoveries (${state.stats.discoveries}/8)`, done: state.stats.discoveries >= 8 },
    { text: `Reach the Signal Source`, done: state.stats.reachedSignal },
    { text: `Return before day ${MISSION_DAYS} · ${Math.max(0, MISSION_DAYS - state.day)} days left`, done: false },
    { text: `Race: you ${state.stats.samples} · DUSKWING ${rival ? rival.sites : 0}${heading}`, race: true, ahead: rival ? state.stats.samples > rival.sites : false },
  ];
  ctx.font = '12.5px system-ui, sans-serif';
  for (const objective of objectives) {
    if (objective.race) {
      ctx.fillStyle = objective.ahead ? '#7fe0a8' : '#f0a8ec';
      ctx.fillText(`⚑ ${objective.text}`, x + 16, cy);
    } else {
      ctx.fillStyle = objective.done ? '#7fe0a8' : INK;
      ctx.fillText(`${objective.done ? '☑' : '☐'} ${objective.text}`, x + 16, cy);
    }
    cy += 14;
  }
  return cy + 6;
}

// The guild's open contracts, between the objectives and the route
// readout: each line names the work, the progress and the reward,
// so the next route is plotted against a price, not a hunch.
function drawContracts(ctx, state, x, cy, w) {
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('GUILD CONTRACTS', x + 16, cy);
  // The captain's guild standing rides the same baseline,
  // right-aligned, so the tier the paid work has earned costs the
  // panel no extra line.
  const standing = standingLine(state.contracts);
  if (standing) {
    ctx.fillStyle = '#9fd0ff';
    ctx.font = '12.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(standing, x + w - 16, cy);
    ctx.textAlign = 'left';
  }
  cy += 16;
  ctx.font = '12.5px system-ui, sans-serif';
  const active = state.contracts ? state.contracts.active : [];
  if (!active.length) {
    ctx.fillStyle = DIM;
    ctx.fillText('No contracts open — the guild rests.', x + 16, cy);
    cy += 14;
  }
  for (const contract of active) {
    ctx.fillStyle = '#9fd0ff';
    ctx.fillText(`▸ ${contractLine(contract)}`, x + 16, cy);
    cy += 14;
  }
  return cy + 6;
}

function drawSelection(ctx, state, x, cy, w) {
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('NAVIGATION', x + 16, cy);
  // The fuel reserve rides the header baseline, right-aligned: the
  // cheapest leg back to a station and the spare above it, priced
  // by the planner's own routeCost, so the burn-or-keep decision
  // stands in every frame at no extra panel line. Under way it
  // reads from the destination — the spare waiting on arrival.
  const reserveFrom = state.flight ? state.flight.to : state.currentSystem;
  const reserve = fuelReserve(state.ship, state.sector, reserveFrom, state.storm ? state.storm.systemId : null);
  if (reserve) {
    ctx.fillStyle = reserve.spare >= 0 ? '#7fe0a8' : '#ff6b5e';
    ctx.font = '12.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(reserve.spare >= 0
      ? `fuel reserve ${reserve.reserve.toFixed(1)} · spare ${reserve.spare.toFixed(1)}`
      : `fuel reserve ${reserve.reserve.toFixed(1)} · short ${Math.abs(reserve.spare).toFixed(1)}`, x + w - 16, cy);
    ctx.textAlign = 'left';
  }
  cy += 20;
  ctx.font = '12.5px system-ui, sans-serif';
  // An open distress call leads the readout: the detour's price
  // (reward and fade day) sits above the plotted route it competes
  // with, so the captain weighs both before engaging the drive.
  const distress = distressLine(state);
  if (distress) {
    ctx.fillStyle = '#ff9d5c';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(distress, x + 16, cy);
    ctx.font = '12.5px system-ui, sans-serif';
    cy += 16;
  }
  // The storm cell prices second: where the weather sits and what
  // a leg through it costs, above the route it may reroute.
  const storm = stormLine(state);
  if (storm) {
    ctx.fillStyle = '#a8b8ff';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(storm, x + 16, cy);
    ctx.font = '12.5px system-ui, sans-serif';
    cy += 16;
  }
  const here = state.currentSystem;
  if (here) {
    ctx.fillStyle = INK;
    ctx.fillText(`At: ${here.name}${here.station ? ' · station' : ''}${here.region ? ` · ${here.region}` : ''}`, x + 16, cy);
    cy += 16;
    ctx.fillStyle = DIM;
    // The direct reach rides the worlds line: how many other
    // systems one leg on the fuel aboard can reach from here,
    // priced by the planner's own routeCost, so the choice set
    // stands in every frame at no extra panel line.
    const reach = systemsInReach(state.ship, state.sector, here, state.storm ? state.storm.systemId : null);
    ctx.fillText(`${here.planets.length} world(s) · ${worldCount(state.sector)} in the Reach${reach ? ` · ${reach.count}/${reach.total} in direct reach` : ''}`, x + 16, cy);
    cy += 16;
  }
  if (state.routeTarget && state.route) {
    const { cost, affordable, plan } = state.route;
    ctx.fillStyle = INK;
    ctx.fillText(`Route → ${state.routeTarget.name}`, x + 16, cy);
    cy += 16;
    if (plan) {
      ctx.fillStyle = affordable ? '#7fe0a8' : '#ff6b5e';
      ctx.fillText(`Direct ${cost.fuel.toFixed(1)} fuel · ${cost.days} days${cost.lane ? ' · charted lane' : ''}${cost.storm ? ` · storm +${cost.stormFuel.toFixed(1)}` : ''} ${affordable ? '✓ in range' : '✗ out of range'}`, x + 16, cy);
      cy += 16;
      if (plan.via) {
        ctx.fillStyle = '#9fd0ff';
        ctx.fillText(`Via ${plan.via.stop.name}: ${plan.via.leg1.fuel.toFixed(1)}${plan.via.leg1.lane ? ' lane' : ''}${plan.via.leg1.storm ? ' storm' : ''} + ${plan.via.leg2.fuel.toFixed(1)}${plan.via.leg2.lane ? ' lane' : ''}${plan.via.leg2.storm ? ' storm' : ''} fuel · ${plan.via.totalDays} days`, x + 16, cy);
        cy += 16;
        ctx.fillStyle = DIM;
        ctx.fillText(`Refuel ~${plan.via.refuelCost} cr · total ${plan.via.totalFuel.toFixed(1)} fuel`, x + 16, cy);
        cy += 16;
      }
      ctx.fillStyle = affordable || plan.via ? '#7fe0a8' : '#ff6b5e';
      ctx.fillText(affordable
        ? 'ENTER — engage drive'
        : plan.via
          ? `ENTER — leg 1 to ${plan.via.stop.name}`
          : '⚠ No route in range — refuel first', x + 16, cy);
      cy += 16;
    } else {
      ctx.fillStyle = DIM;
      ctx.fillText(`Distance ${cost.distance.toFixed(1)} · ${cost.fuel.toFixed(1)} fuel · ${cost.days} days${cost.lane ? ' · charted lane' : ''}${cost.storm ? ` · storm +${cost.stormFuel.toFixed(1)}` : ''}`, x + 16, cy);
      cy += 16;
      ctx.fillStyle = affordable ? '#7fe0a8' : '#ff6b5e';
      ctx.fillText(affordable ? 'ENTER — engage drive' : '⚠ NOT ENOUGH FUEL — refuel at a station', x + 16, cy);
      cy += 16;
    }
  } else if (state.mode === 'chart') {
    ctx.fillStyle = DIM;
    ctx.fillText('Click a system to plot a route.', x + 16, cy);
    cy += 16;
  }
  if (state.selectedPlanet) {
    const planet = state.selectedPlanet;
    cy += 6;
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(x + 28, cy + 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(planet.name, x + 48, cy + 8);
    cy += 26;
    ctx.font = '12.5px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    const facts = state.planetFacts && state.planetFacts.length ? state.planetFacts : ['unscanned — press E to scan'];
    for (const fact of facts) {
      ctx.fillText(`· ${fact}`, x + 16, cy);
      cy += 16;
    }
    ctx.fillStyle = INK;
    ctx.fillText(planet.surveyed ? 'Surveyed ✓' : 'ENTER — land & survey', x + 16, cy);
    cy += 16;
  }
  if (here && here.station && state.mode === 'chart') {
    cy += 4;
    ctx.fillStyle = '#9fd0ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('STATION SERVICES — [F] refuel · [R] repair · [1-6] upgrades', x + 16, cy);
    cy += 16;
    // The market board: what the hold will fetch here, priced item
    // by item in two lines, so a docked captain reads the value of
    // the cargo before choosing between refuel, repair and the
    // next upgrade — without pushing the discovery log off-panel.
    ctx.font = '11.5px system-ui, sans-serif';
    const cargo = state.ship.cargo;
    if (cargo.length) {
      const labFactor = state.ship.upgrades.has('lab') ? 1.5 : 1;
      const priced = cargo.slice(0, 3).map((item) => `${item.name} ${Math.round(item.value * labFactor)} cr`);
      const rest = cargo.length > 3 ? `+${cargo.length - 3} more · ` : '';
      ctx.fillStyle = DIM;
      ctx.fillText(`MANIFEST — ${priced.slice(0, 2).join(' · ')}`, x + 16, cy);
      cy += 14;
      ctx.fillStyle = '#7fe0a8';
      ctx.fillText(`${priced.slice(2).join(' · ')}${priced.length > 2 ? ' · ' : ''}${rest}sell all ${cargoValue(state.ship)} cr${labFactor > 1 ? ' (lab ×1.5)' : ''}`, x + 16, cy);
      cy += 14;
    } else {
      ctx.fillStyle = DIM;
      ctx.fillText('MANIFEST — hold empty; samples sell here.', x + 16, cy);
      cy += 14;
    }
    UPGRADES.forEach((upgrade, i) => {
      const owned = state.ship.upgrades.has(upgrade.id);
      ctx.fillStyle = owned ? '#7fe0a8' : DIM;
      ctx.fillText(`${i + 1}. ${upgrade.label} — ${owned ? 'installed ✓' : `${upgrade.cost} cr`} (${upgrade.note})`, x + 16, cy);
      cy += 14;
    });
  }
  return cy + 10;
}

function drawLog(ctx, state, x, cy, w, bottom) {
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', x + 16, cy);
  cy += 19;
  const colors = { info: DIM, find: '#7fe0a8', hazard: '#ff9d5c', discovery: AMBER, fragment: '#ffd9a0', signal: '#ff9d5c', rival: '#f0a8ec', contract: '#9fd0ff', distress: '#ff9d5c', feat: '#ffcf7a', storm: '#a8b8ff' };
  for (const entry of state.log) {
    if (cy > bottom - 26) break;
    ctx.fillStyle = colors[entry.kind] || INK;
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(`Day ${entry.day} — ${entry.title}`, x + 16, cy);
    cy += 14;
    ctx.fillStyle = DIM;
    ctx.font = '11px system-ui, sans-serif';
    for (const line of wrap(entry.text, 52)) {
      if (cy > bottom - 14) break;
      ctx.fillText(line, x + 16, cy);
      cy += 13;
    }
    cy += 5;
  }
}

export function drawControlsHint(ctx, text) {
  ctx.fillStyle = 'rgba(10, 18, 32, 0.75)';
  ctx.fillRect(14, VIEW.height - 34, 840, 24);
  ctx.fillStyle = DIM;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(text, 24, VIEW.height - 18);
}

export function drawBanner(ctx, text, subtext) {
  const cx = 452;
  panel(ctx, cx - 300, 120, 600, 92);
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(text, cx, 162);
  ctx.fillStyle = INK;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(subtext, cx, 188);
  ctx.textAlign = 'left';
}

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width) {
      lines.push(line.trim());
      line = word;
    } else {
      line += ' ' + word;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}
