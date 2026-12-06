// All canvas drawing: the star chart with its systems and plotted routes,
// the survey ship with its engine trail, planet surfaces with the rover,
// and the title and mission-end screens. Reads game state, never changes it.

import { VIEW, FEATURES } from './config.js';
import { surfacePalette } from './survey.js';
import { regionAnchors } from './sector.js';
import { guildStanding } from './contracts.js';
import { reachRadiusPx } from './ship.js';

const INK = '#e8eef7';
const DIM = '#8fa3bf';
const AMBER = '#ffb347';
const PANEL = 'rgba(10, 18, 32, 0.82)';
const LINE = 'rgba(120, 160, 210, 0.35)';

export function drawBackdrop(ctx, stars, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#050a18');
  grad.addColorStop(0.6, '#081226');
  grad.addColorStop(1, '#0a1024');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawNebula(ctx, 300, 180, 260, 'rgba(70, 60, 140, 0.16)');
  drawNebula(ctx, 980, 520, 300, 'rgba(30, 90, 120, 0.14)');
  drawNebula(ctx, 760, 120, 200, 'rgba(150, 90, 40, 0.10)');
  for (const star of stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = star.color;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, x, y, r, color) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function makeStars(rng, count = 260) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * VIEW.width,
      y: rng() * VIEW.height,
      size: rng() < 0.12 ? 2.2 : 1.2,
      alpha: 0.35 + rng() * 0.65,
      color: rng() < 0.2 ? '#ffd9a0' : '#dbe7ff',
      speed: 0.4 + rng() * 1.4,
      phase: rng() * Math.PI * 2,
    });
  }
  return stars;
}

export function drawChart(ctx, sector, state, time) {
  const { chart } = sector;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(chart.x - 14, chart.y - 14, chart.w + 28, chart.h + 28);
  drawGraticule(ctx, chart);
  drawRegionLabels(ctx);
  drawReachRing(ctx, state.ship);
  if (state.route && state.routeTarget) {
    drawRoute(ctx, state.ship, state.routeTarget, state.route, chartLabelBoxes(sector, state, time));
  }
  if (state.distress) drawDistressBeacon(ctx, sector, state, time);
  if (state.storm) drawStormCell(ctx, sector, state, time);
  for (const system of sector.systems) drawSystem(ctx, system, state, time);
  if (state.rival) drawRivalShip(ctx, state.rival, time);
  drawShip(ctx, state.ship, time);
  if (state.scanPulse > 0) drawScanPulse(ctx, state.ship, state.scanPulse);
  drawStandingsBoard(ctx, state, chart);
  drawChartKey(ctx, chart);
}

// The chart key: one strip under the chart border naming every mark
// the chart draws, so the map reads without a manual. Pure entry
// list first (testable without a canvas), then the strip itself.
export function chartKeyEntries() {
  return [
    { glyph: 'dot', color: '#ffe9b0', text: 'charted' },
    { glyph: 'question', color: DIM, text: 'uncharted' },
    { glyph: 'anchor', color: '#9fd0ff', text: 'station' },
    { glyph: 'ring', color: '#ff9d5c', text: 'Signal' },
    { glyph: 'line', color: '#7fe0a8', text: 'lane' },
    { glyph: 'line', color: AMBER, text: 'blind leg' },
    { glyph: 'distress', color: '#ff9d5c', text: 'distress' },
    { glyph: 'storm', color: '#a8b8ff', text: 'storm cell' },
    { glyph: 'ship', color: INK, text: 'you' },
    { glyph: 'ship', color: '#c9a0f0', text: 'rival' },
    { glyph: 'ring', color: '#7fe0a8', text: 'reach ring' },
  ];
}

// Reach ring: dashed circle at one-leg range, under routes/systems.
function drawReachRing(ctx, ship) {
  const r = reachRadiusPx(ship);
  if (r < 8) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(127,224,168,.7)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawChartKey(ctx, chart) {
  const entries = chartKeyEntries();
  const x = chart.x - 14;
  const y = chart.y + chart.h + 20;
  const w = chart.w + 28;
  const h = 30;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('CHART KEY', x + 12, y + 19);
  ctx.font = '11px system-ui, sans-serif';
  const widths = entries.map((entry) => 20 + ctx.measureText(entry.text).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + (entries.length - 1) * 8;
  let cx = x + 84 + Math.max(0, (w - 96 - total) / 2);
  const cy = y + h / 2;
  entries.forEach((entry, i) => {
    drawKeyGlyph(ctx, entry, cx + 7, cy);
    ctx.fillStyle = INK;
    ctx.fillText(entry.text, cx + 18, cy + 4);
    cx += widths[i] + 8;
  });
}

function drawKeyGlyph(ctx, entry, x, y) {
  ctx.strokeStyle = entry.color;
  ctx.fillStyle = entry.color;
  if (entry.glyph === 'dot') {
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (entry.glyph === 'question') {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y + 4);
    ctx.textAlign = 'left';
    ctx.font = '11px system-ui, sans-serif';
  } else if (entry.glyph === 'anchor') {
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚓', x, y + 4);
    ctx.textAlign = 'left';
    ctx.font = '11px system-ui, sans-serif';
  } else if (entry.glyph === 'ring') {
    ring(ctx, x, y, 5, entry.color);
  } else if (entry.glyph === 'line') {
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + 8, y);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (entry.glyph === 'distress') {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠', x, y + 4);
    ctx.textAlign = 'left';
    ctx.font = '11px system-ui, sans-serif';
  } else if (entry.glyph === 'storm') {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0.4, 2.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 2.8, 5.2);
    ctx.stroke();
  } else if (entry.glyph === 'ship') {
    ctx.beginPath();
    ctx.moveTo(x + 7, y);
    ctx.lineTo(x - 6, y - 4.5);
    ctx.lineTo(x - 3, y);
    ctx.lineTo(x - 6, y + 4.5);
    ctx.closePath();
    ctx.fill();
  }
}

// The survey standings, pinned to the chart's lower-left corner: both
// captains ranked by sites claimed, with the rival's heading and her
// last claim — the race the HUD's one-line summary only sketches.
// Pure summary first (so the ordering can be tested without a canvas),
// then the board itself.
export function standingsSummary(state) {
  const rival = state.rival;
  if (!rival) return null;
  const heading = rival.mode === 'flight' && rival.to ? ` → ${rival.to.name}` : '';
  const rows = [
    {
      name: 'SSV KESTREL-9 (you)',
      sites: state.stats.samples,
      detail: `${state.stats.surveyed} worlds surveyed`,
      color: '#7fe0a8',
    },
    {
      name: `${rival.shipName} · ${rival.captain}`,
      sites: rival.sites,
      detail: `${rival.systemsWorked} systems worked${heading}`,
      color: '#f0a8ec',
    },
  ].sort((a, b) => b.sites - a.sites);
  const gap = Math.abs(state.stats.samples - rival.sites);
  const leadText = gap === 0
    ? 'LEVEL'
    : state.stats.samples > rival.sites
      ? `YOU LEAD BY ${gap}`
      : `DUSKWING LEADS BY ${gap}`;
  const leadColor = gap === 0 ? DIM : state.stats.samples > rival.sites ? '#7fe0a8' : '#f0a8ec';
  const claimText = rival.lastClaim
    ? `Last rival claim: ${rival.lastClaim.siteLabel} · ${rival.lastClaim.planetName} · day ${rival.lastClaim.day}`
    : 'No rival claim yet — the Reach is yours to lose.';
  return { rows, leadText, leadColor, claimText };
}

function drawStandingsBoard(ctx, state, chart) {
  const summary = standingsSummary(state);
  if (!summary) return;
  const x = chart.x + 8;
  const y = chart.y + chart.h - 98;
  const w = 342;
  const h = 90;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SURVEY STANDINGS', x + 12, y + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = summary.leadColor;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(summary.leadText, x + w - 12, y + 20);
  ctx.textAlign = 'left';
  ctx.font = '11.5px system-ui, sans-serif';
  summary.rows.forEach((row, i) => {
    ctx.fillStyle = row.color;
    ctx.fillText(`${i + 1}. ${row.name} — ${row.sites} sites · ${row.detail}`, x + 12, y + 40 + i * 17);
  });
  ctx.fillStyle = DIM;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(summary.claimText, x + 12, y + 76);
}

// The sector overview, pinned to the surface view's sky: the whole
// Reach in miniature while the rover works below — charted stars lit,
// uncharted dim, your system ringed green, the rival a magenta dot,
// the distress call pulsing amber, the Signal marked orange. The
// survey frame is the one view with no map of space in it; this puts
// the uncharted remainder — the reason to keep going further — in the
// same frame as the rover. Pure summary first (so the projection can
// be tested without a canvas), then the inset itself.
export function sectorOverview(state) {
  const { sector } = state;
  // Project onto the systems' own bounds (padded), not the full chart
  // rect: the Reach is a ring of stars around an empty middle, and a
  // bounds-fitted inset fills its frame the way a minimap should.
  const xs = sector.systems.map((system) => system.x);
  const ys = sector.systems.map((system) => system.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padX = (maxX - minX) * 0.08 || 1;
  const padY = (maxY - minY) * 0.08 || 1;
  const project = (x, y) => ({
    x: (x - minX + padX) / (maxX - minX + padX * 2),
    y: (y - minY + padY) / (maxY - minY + padY * 2),
  });
  const dots = sector.systems.map((system) => ({
    ...project(system.x, system.y),
    charted: system.charted,
    station: system.station,
    signal: system.signal,
    current: state.ship.atSystem === system.id,
    starColor: system.starColor,
  }));
  const rival = state.rival ? project(state.rival.x, state.rival.y) : null;
  const distressIndex = state.distress
    ? sector.systems.findIndex((system) => system.id === state.distress.systemId)
    : -1;
  const stormIndex = state.storm
    ? sector.systems.findIndex((system) => system.id === state.storm.systemId)
    : -1;
  const charted = sector.systems.filter((system) => system.charted).length;
  const here = sector.systems.find((system) => system.id === state.ship.atSystem);
  const heading = state.rival && state.rival.mode === 'flight' && state.rival.to
    ? state.rival.to.name
    : null;
  return {
    dots,
    rival,
    rivalName: state.rival ? state.rival.shipName : null,
    distress: distressIndex >= 0 ? dots[distressIndex] : null,
    storm: stormIndex >= 0 ? dots[stormIndex] : null,
    charted,
    total: sector.systems.length,
    uncharted: sector.systems.length - charted,
    hereName: here ? here.name : '—',
    heading,
  };
}

export function drawSectorOverview(ctx, state, time) {
  const overview = sectorOverview(state);
  const x = 14;
  const y = 80;
  const w = 238;
  const h = 225;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SECTOR OVERVIEW', x + 12, y + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(`${overview.charted}/${overview.total} CHARTED`, x + w - 12, y + 20);
  ctx.textAlign = 'left';
  const mx = x + 14;
  const my = y + 32;
  const mw = w - 28;
  const mh = 149;
  ctx.strokeStyle = LINE;
  ctx.strokeRect(mx, my, mw, mh);
  const px = (dot) => mx + dot.x * mw;
  const py = (dot) => my + dot.y * mh;
  for (const dot of overview.dots) {
    ctx.fillStyle = dot.charted ? dot.starColor : 'rgba(160,180,210,0.35)';
    ctx.beginPath();
    ctx.arc(px(dot), py(dot), dot.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (dot.station) ring(ctx, px(dot), py(dot), 5.5, 'rgba(159,208,255,0.7)');
    if (dot.signal) ring(ctx, px(dot), py(dot), 7 + Math.sin(time * 2) * 1.5, '#ff9d5c');
    if (dot.current) ring(ctx, px(dot), py(dot), 8.5, '#7fe0a8');
  }
  if (overview.distress) {
    ring(ctx, px(overview.distress), py(overview.distress), 6 + Math.sin(time * 3) * 2, '#ffb347');
  }
  if (overview.storm) {
    ring(ctx, px(overview.storm), py(overview.storm), 6.5, '#a8b8ff');
  }
  if (overview.rival) {
    ctx.fillStyle = '#f0a8ec';
    ctx.beginPath();
    ctx.arc(px(overview.rival), py(overview.rival), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#7fe0a8';
  ctx.fillText(`● YOU — ${overview.hereName}`, x + 12, y + h - 32);
  ctx.fillStyle = DIM;
  const rivalLine = overview.rivalName && overview.heading
    ? `${overview.rivalName} → ${overview.heading} · ${overview.uncharted} uncharted`
    : `${overview.uncharted} systems uncharted`;
  ctx.fillText(rivalLine, x + 12, y + h - 15);
  // A site marker that lands under the inset is redrawn on top of it,
  // so the overview never hides the very thing the rover drives to.
  if (state.surface) {
    for (const site of state.surface.planet.sites) {
      const sx = site.x * VIEW.width;
      const sy = site.y * VIEW.height;
      if (sx > x - 12 && sx < x + w + 12 && sy > y - 12 && sy < y + h + 26) {
        drawSite(ctx, site, time);
      }
    }
  }
}

// The four region names, printed faintly under everything else on
// the chart: at full size they read as places (the Pale Verge, the
// Cinder Shoals, Low Amber, the Quiet Deep), and at contact-sheet
// shrink they fade into the graticule instead of crowding the
// systems — the navigation readout carries the legible copy.
function drawRegionLabels(ctx) {
  for (const anchor of regionAnchors()) {
    label(ctx, anchor.name.toUpperCase(), anchor.x, anchor.y, 'rgba(255, 179, 71, 0.5)', 11);
  }
}

function drawGraticule(ctx, chart) {
  ctx.strokeStyle = 'rgba(90, 130, 180, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = chart.x; x <= chart.x + chart.w; x += 76) {
    ctx.moveTo(x, chart.y);
    ctx.lineTo(x, chart.y + chart.h);
  }
  for (let y = chart.y; y <= chart.y + chart.h; y += 68) {
    ctx.moveTo(chart.x, y);
    ctx.lineTo(chart.x + chart.w, y);
  }
  ctx.stroke();
}

// Every label box already on the chart — system names (with their
// second line and station tag), the SIGNAL tag and ring, both ships
// with their name tags, and the current system's planet names — so a
// route price can be placed where it crosses none of them. Pure
// geometry, no canvas: the spot finder below is testable headless.
export function chartLabelBoxes(sector, state, time) {
  const boxes = [];
  for (const system of sector.systems) {
    const isHere = state.ship.atSystem === system.id;
    const isTarget = state.routeTarget && state.routeTarget.id === system.id;
    if (system.charted || isTarget || isHere) {
      const w = system.name.length * 7 + 10;
      const tall = isHere || isTarget || system.station;
      boxes.push({ x: system.x - w / 2, y: system.y + 6, w, h: isHere ? 58 : tall ? 44 : 18 });
    } else {
      boxes.push({ x: system.x - 7, y: system.y + 6, w: 14, h: 16 });
    }
    if (system.signal) {
      boxes.push({ x: system.x - 32, y: system.y - 34, w: 64, h: 14 });
      boxes.push({ x: system.x - 19, y: system.y - 19, w: 38, h: 38 });
    }
  }
  if (state.storm) {
    const host = sector.systems.find((system) => system.id === state.storm.systemId);
    if (host) {
      boxes.push({ x: host.x - 42, y: host.y - 42, w: 84, h: 14 });
      boxes.push({ x: host.x - 24, y: host.y - 24, w: 48, h: 48 });
    }
  }
  boxes.push({ x: state.ship.x - 32, y: state.ship.y - 38, w: 64, h: 46 });
  if (state.rival) boxes.push({ x: state.rival.x - 30, y: state.rival.y - 34, w: 60, h: 42 });
  const home = state.currentSystem;
  if (home && !state.flight) {
    home.planets.forEach((planet, index) => {
      const a = planet.phase + time * 0.05;
      const r = planet.radius * 0.68;
      const x = home.x + Math.cos(a) * planet.orbit * 2.5;
      const y = home.y + Math.sin(a) * planet.orbit * 1.5;
      const above = index % 2 === 1;
      const nameY = above ? y - r - 6 : y + r + 12;
      const w = planet.name.length * 6.4 + 8;
      boxes.push({ x: x - w / 2, y: nameY - 11, w, h: 14 });
      if (planet.surveyed || planet.scanned) {
        boxes.push({ x: x - 34, y: (above ? nameY - 12 : nameY + 12) - 10, w: 68, h: 13 });
      }
    });
  }
  return boxes;
}

// Where a route price sits on its leg: try the midpoint first, then
// slide along the leg and step to either side, and take the first
// spot whose text box crosses no label already on the chart. A short
// leg in the crowded centre can be boxed in entirely — there the
// spot with the least total overlap wins instead of the old fixed
// midpoint, so the price never strikes through more than it must.
export function priceLabelSpot(a, b, avoid, halfWidth) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const fractions = [0.5, 0.36, 0.64, 0.28, 0.72, 0.2, 0.8, 0.12, 0.88];
  const offsets = [20, -20, 30, -30, 42, -42, 54, -54, 66, -66];
  let best = null;
  let bestOverlap = Infinity;
  for (const f of fractions) {
    for (const o of offsets) {
      const x = a.x + dx * f + px * o;
      const y = a.y + dy * f + py * o - 4;
      let overlap = 0;
      for (const box of avoid) {
        const ox = Math.min(x + halfWidth, box.x + box.w + 2) - Math.max(x - halfWidth, box.x - 2);
        const oy = Math.min(y + 3, box.y + box.h + 2) - Math.max(y - 13, box.y - 2);
        if (ox > 0 && oy > 0) overlap += ox * oy;
      }
      if (overlap === 0) return { x, y };
      if (overlap < bestOverlap - 1) {
        bestOverlap = overlap;
        best = { x, y };
      }
    }
  }
  return best || { x: a.x + dx * 0.5 + px * 20, y: a.y + dy * 0.5 + py * 20 - 4 };
}

function drawPriceLabel(ctx, a, b, price, color, size, avoid) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  const halfWidth = (ctx.measureText ? ctx.measureText(price).width : price.length * 7) / 2;
  const spot = priceLabelSpot(a, b, avoid || [], halfWidth);
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeText(price, spot.x, spot.y);
  ctx.fillStyle = color;
  ctx.fillText(price, spot.x, spot.y);
  ctx.textAlign = 'left';
}

function drawRoute(ctx, ship, target, route, avoid) {
  const plan = route.plan;
  if (plan && plan.via && !route.affordable) {
    drawTwoHopRoute(ctx, ship, target, plan, avoid);
    return;
  }
  // A charted lane (both ends surveyed) draws green: the surveyed
  // road home, cheaper than a blind jump over the same distance.
  const routeColor = !route.affordable ? '#ff6b5e' : route.cost.lane ? '#7fe0a8' : AMBER;
  ctx.strokeStyle = routeColor;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const price = `${route.cost.fuel.toFixed(1)} fuel · ${route.cost.days} days${route.cost.lane ? ' · lane' : ''}${route.cost.storm ? ' · storm' : ''}`;
  drawPriceLabel(ctx, ship, target, price, routeColor, 13, avoid);
}

// The two-hop refuel chain: the impossible direct leg stays faint red
// underneath, and the planner's answer — ship to station, refuel, then
// on to the target — is drawn as two amber legs with a price on each.
function drawTwoHopRoute(ctx, ship, target, plan, avoid) {
  const { stop, leg1, leg2 } = plan.via;
  ctx.strokeStyle = 'rgba(255, 107, 94, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  // Each leg is stroked on its own so a charted-lane leg can draw
  // green while its blind partner stays amber.
  ctx.lineWidth = 2.6;
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = leg1.lane ? '#7fe0a8' : AMBER;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(stop.x, stop.y);
  ctx.stroke();
  ctx.strokeStyle = leg2.lane ? '#7fe0a8' : AMBER;
  ctx.beginPath();
  ctx.moveTo(stop.x, stop.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ring(ctx, stop.x, stop.y, 13, '#9fd0ff');
  label(ctx, `REFUEL — ${stop.name}`, stop.x, stop.y - 20, '#9fd0ff', 11);
  const legsAvoid = [...(avoid || []), { x: stop.x - 78, y: stop.y - 32, w: 156, h: 14 }];
  legLabel(ctx, ship, stop, leg1, legsAvoid);
  legLabel(ctx, stop, target, leg2, legsAvoid);
}

function legLabel(ctx, a, b, leg, avoid) {
  // The price rides its leg at the first spot that crosses no label
  // already on the chart (see priceLabelSpot), haloed like every
  // other chart label.
  const price = `${leg.fuel.toFixed(1)} fuel · ${leg.days} days${leg.lane ? ' · lane' : ''}${leg.storm ? ' · storm' : ''}`;
  drawPriceLabel(ctx, a, b, price, leg.lane ? '#7fe0a8' : AMBER, 11, avoid);
}

function drawSystem(ctx, system, state, time) {
  const isHere = state.ship.atSystem === system.id;
  const isTarget = state.routeTarget && state.routeTarget.id === system.id;
  const glow = ctx.createRadialGradient(system.x, system.y, 0, system.x, system.y, 16);
  glow.addColorStop(0, system.starColor);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(system.x, system.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = system.starColor;
  ctx.beginPath();
  ctx.arc(system.x, system.y, system.charted ? 6.5 : 5, 0, Math.PI * 2);
  ctx.fill();
  if (isTarget) ring(ctx, system.x, system.y, 12 + Math.sin(time * 3) * 2, AMBER);
  if (isHere) ring(ctx, system.x, system.y, 10, '#7fe0a8');
  if (system.signal) {
    ring(ctx, system.x, system.y, 15 + Math.sin(time * 2) * 3, '#ff9d5c');
    label(ctx, 'SIGNAL', system.x, system.y - 22, '#ff9d5c', 11);
  }
  if (system.charted || isTarget || isHere) {
    // Occupied system: labels drop clear of the hull drawn over them.
    label(ctx, system.name, system.x, system.y + (isHere ? 29 : 20), isHere ? '#7fe0a8' : INK, 12);
    // Second line only here/target; panel carries counts.
    if (isHere || isTarget) {
      const surveyed = system.planets.filter((p) => p.surveyed).length;
      label(ctx, `${system.planets.length} world${system.planets.length === 1 ? '' : 's'} · ${surveyed} surveyed`, system.x, system.y + (isHere ? 42 : 33), DIM, 11);
    }
  } else {
    label(ctx, '?', system.x, system.y + 18, DIM, 12);
  }
  if (system.station) label(ctx, '⚓ station', system.x, system.y + (isHere ? 54 : isTarget ? 45 : 33), '#9fd0ff', 11);
}

// A distress beacon on the chart: two pulsing rings in hazard
// orange around the calling system, so the detour decision is
// visible beside the plotted route it competes with.
function drawDistressBeacon(ctx, sector, state, time) {
  const host = sector.systems.find((system) => system.id === state.distress.systemId);
  if (!host) return;
  const pulse = Math.sin(time * 3.2) * 2.5;
  ring(ctx, host.x, host.y, 17 + pulse, '#ff6b5e', 3.2);
  ring(ctx, host.x, host.y, 24 + pulse, 'rgba(255, 157, 92, 0.8)', 2.6);
  label(ctx, '⚠ DISTRESS', host.x, host.y - 30, '#ff9d5c', 11);
}

// A storm cell on the chart: a slow spiral in pale violet around
// the system under the weather, so the surcharge is visible in
// the same frame as the route it prices — the captain sees the
// weather before choosing to fly through it or around it.
function drawStormCell(ctx, sector, state, time) {
  const host = sector.systems.find((system) => system.id === state.storm.systemId);
  if (!host) return;
  const spin = time * 0.9;
  ctx.strokeStyle = 'rgba(168, 184, 255, 0.95)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(host.x, host.y, 20, spin, spin + 4.2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(168, 184, 255, 0.8)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(host.x, host.y, 13, spin + 2.4, spin + 5.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(host.x, host.y, 6.5, spin + 4.4, spin + 7.2);
  ctx.stroke();
  label(ctx, 'STORM CELL', host.x, host.y - 30, '#a8b8ff', 11);
}

function ring(ctx, x, y, r, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

// Every chart label carries a dark halo: names sit over star glows,
// orbit rings and route lines, and the halo keeps them readable when
// the frame is shrunk — the captain reads the chart at a glance, and
// so does anyone looking at a screenshot of it.
function label(ctx, text, x, y, color, size) {
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

export function drawShip(ctx, ship, time) {
  for (let i = 0; i < ship.trail.length; i++) {
    const p = ship.trail[i];
    ctx.globalAlpha = (i / ship.trail.length) * 0.75;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2 + (i / ship.trail.length) * 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawVelocityVector(ctx, ship);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  const flicker = 10 + Math.sin(time * 18) * 4;
  ctx.fillStyle = '#ff9d3c';
  ctx.beginPath();
  ctx.moveTo(-15, 0);
  ctx.lineTo(-15 - flicker, 5);
  ctx.lineTo(-15 - flicker, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf8a';
  ctx.beginPath();
  ctx.moveTo(-15, 0);
  ctx.lineTo(-15 - flicker * 0.55, 2.6);
  ctx.lineTo(-15 - flicker * 0.55, -2.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(6, 5.5);
  ctx.lineTo(-4, 12);
  ctx.lineTo(-13, 12);
  ctx.lineTo(-17, 5);
  ctx.lineTo(-17, -5);
  ctx.lineTo(-13, -12);
  ctx.lineTo(-4, -12);
  ctx.lineTo(6, -5.5);
  ctx.closePath();
  ctx.fill();
  // A dark rim on the hull: the ship flies over orbit rings, scan
  // rings and star glows, and the outline keeps the silhouette
  // separate from all of them at a glance.
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = '#a9bdd6';
  ctx.beginPath();
  ctx.moveTo(-4, 12);
  ctx.lineTo(-13, 12);
  ctx.lineTo(-15, 6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.lineTo(-13, -12);
  ctx.lineTo(-15, -6);
  ctx.lineTo(-6, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-4, -3.6, 13, 7.2);
  ctx.fillStyle = '#7fc4e8';
  ctx.beginPath();
  ctx.arc(9, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe9fa';
  ctx.beginPath();
  ctx.arc(10.5, -1.2, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  label(ctx, 'KESTREL-9', ship.x, ship.y - 24, '#ffd9a0', 11);
}

// The rival ship on the chart: a violet crescent hull with its own
// magenta trail and a dashed line to the system it is heading for,
// so the race reads at a glance — where she is, and what she wants
// next. Parked over a system, she is surveying it.
export function drawRivalShip(ctx, rival, time) {
  if (rival.mode === 'flight' && rival.to) {
    ctx.strokeStyle = 'rgba(224, 107, 216, 0.8)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(rival.x, rival.y);
    ctx.lineTo(rival.to.x, rival.to.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (let i = 0; i < rival.trail.length; i++) {
    const p = rival.trail[i];
    ctx.globalAlpha = (i / rival.trail.length) * 0.75;
    ctx.fillStyle = '#e06bd8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2 + (i / rival.trail.length) * 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(rival.x, rival.y);
  ctx.rotate(rival.angle);
  ctx.scale(1.35, 1.35);
  const flicker = 7 + Math.sin(time * 15) * 3;
  ctx.fillStyle = '#e06bd8';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(-11 - flicker, 3.6);
  ctx.lineTo(-11 - flicker, -3.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c792ea';
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(2, 4);
  ctx.lineTo(-9, 11);
  ctx.lineTo(-13, 4);
  ctx.lineTo(-13, -4);
  ctx.lineTo(-9, -11);
  ctx.lineTo(2, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#8a5fb8';
  ctx.beginPath();
  ctx.moveTo(-9, 11);
  ctx.lineTo(-13, 4);
  ctx.lineTo(-6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-9, -11);
  ctx.lineTo(-13, -4);
  ctx.lineTo(-6, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f3d9ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  label(ctx, rival.shipName, rival.x, rival.y - 28, '#f0a8ec', 11);
}

// The drift made visible: while the ship is under way, a pale vector
// runs ahead of the nose along its actual velocity, length growing
// with speed, so thrust and drift read in a still frame — and in play
// the captain sees where the ship is truly heading, not just where
// its nose points.
function drawVelocityVector(ctx, ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 0.05) return;
  const ux = ship.vx / speed;
  const uy = ship.vy / speed;
  const len = 36 + Math.min(64, speed * 9);
  const tipX = ship.x + ux * len;
  const tipY = ship.y + uy * len;
  ctx.strokeStyle = 'rgba(190, 238, 255, 1)';
  ctx.lineWidth = 3.8;
  ctx.shadowColor = 'rgba(127, 196, 232, 0.95)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(ship.x + ux * 24, ship.y + uy * 24);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.6;
  for (const at of [0.45, 0.7]) {
    const cx = ship.x + ux * len * at;
    const cy = ship.y + uy * len * at;
    ctx.beginPath();
    ctx.moveTo(cx - ux * 5.5 - uy * 4.8, cy - uy * 5.5 + ux * 4.8);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx - ux * 5.5 + uy * 4.8, cy - uy * 5.5 - ux * 4.8);
    ctx.stroke();
  }
  const back = 11;
  const spread = 6;
  ctx.fillStyle = 'rgba(175, 228, 255, 0.95)';
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - ux * back - uy * spread, tipY - uy * back + ux * spread);
  ctx.lineTo(tipX - ux * back + uy * spread, tipY - uy * back - ux * spread);
  ctx.closePath();
  ctx.fill();
}

function drawScanPulse(ctx, ship, pulse) {
  const r = (1 - pulse) * 150 + 12;
  ctx.fillStyle = `rgba(127, 224, 168, ${pulse * 0.10})`;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(150, 240, 185, ${Math.min(1, pulse * 1.05)})`;
  ctx.lineWidth = 3.4;
  ctx.shadowColor = 'rgba(127, 224, 168, 0.8)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = `rgba(150, 240, 185, ${pulse * 0.65})`;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = `rgba(150, 240, 185, ${pulse * 0.55})`;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = `rgba(190, 255, 215, ${Math.min(1, pulse * 1.05)})`;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(ship.x + Math.cos(a) * (r - 7), ship.y + Math.sin(a) * (r - 7));
    ctx.lineTo(ship.x + Math.cos(a) * (r + 7), ship.y + Math.sin(a) * (r + 7));
    ctx.stroke();
  }
}

export function drawPlanetOrbit(ctx, system, time) {
  system.planets.forEach((planet, index) => {
    const a = planet.phase + time * 0.05;
    const r = planet.radius * 0.68;
    const x = system.x + Math.cos(a) * planet.orbit * 2.5;
    const y = system.y + Math.sin(a) * planet.orbit * 1.5;
    planet._sx = x;
    planet._sy = y;
    planet._sr = r;
    ctx.strokeStyle = 'rgba(120, 160, 210, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(system.x, system.y, planet.orbit * 2.5, planet.orbit * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, planet.color);
    grad.addColorStop(1, '#0a0f1e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (planet.kind === 'gas') {
      ctx.strokeStyle = 'rgba(255, 230, 170, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.45, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Planet labels alternate above and below their world so four
    // names in one system spread vertically instead of stacking into
    // the neighbouring systems' labels. The scan-state line prints
    // only once there is a state worth reporting — a row of
    // "unscanned" tags is noise the side panel already answers.
    const above = index % 2 === 1;
    const nameY = above ? y - r - 6 : y + r + 12;
    label(ctx, planet.name, x, nameY, INK, 11);
    if (planet.surveyed || planet.scanned) {
      label(ctx, planet.surveyed ? 'surveyed ✓' : `scanned ${planet.scanned}/3`, x, above ? nameY - 12 : nameY + 12, planet.surveyed ? '#7fe0a8' : DIM, 11);
    }
  });
}

export function drawSurface(ctx, surface, time) {
  const { planet } = surface;
  const [deep, mid, light] = surfacePalette(planet);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height * 0.34);
  sky.addColorStop(0, '#0a1226');
  sky.addColorStop(1, mid);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height * 0.34);
  ctx.fillStyle = light;
  ctx.shadowColor = light;
  ctx.shadowBlur = 26;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(VIEW.width * 0.6, 108, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  const ground = ctx.createLinearGradient(0, VIEW.height * 0.3, 0, VIEW.height);
  ground.addColorStop(0, mid);
  ground.addColorStop(1, deep);
  ctx.fillStyle = ground;
  ctx.fillRect(0, VIEW.height * 0.3, VIEW.width, VIEW.height * 0.7);
  for (const dune of surface.dunes) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.ellipse(dune.x * VIEW.width, dune.y * VIEW.height, dune.w * VIEW.width, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawTerrain(ctx, surface, time);
  // Oceans and cloud decks have no boulders; solid worlds keep them.
  if (planet.kind !== 'ocean' && planet.kind !== 'gas') {
    for (const rock of surface.rocks) {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.arc(rock.x * VIEW.width, rock.y * VIEW.height, rock.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawRoverTrack(ctx, surface);
  for (const site of planet.sites) drawSite(ctx, site, time);
  drawRover(ctx, surface.rover, time);
  if (surface.scanRing > 0) {
    const r = surface.rover;
    const cx = r.x * VIEW.width;
    const cy = r.y * VIEW.height;
    const rr = (1 - surface.scanRing) * 90 + 14;
    ring(ctx, cx, cy, rr, `rgba(150,240,185,${Math.max(0.65, surface.scanRing)})`, 4.6);
    ring(ctx, cx, cy, rr * 0.58, `rgba(150,240,185,${Math.max(0.45, surface.scanRing * 0.6)})`, 3);
  }
}

// Per-kind terrain: each world kind draws its own ground shapes so a
// surface reads as its place in one frame — waves and islands, dune
// ridges, ice cracks, jungle canopy, lava flows, crystal clusters,
// cloud bands, or broken ruins. Features come from makeTerrain.
export function drawTerrain(ctx, surface, time) {
  const kind = surface.planet.kind;
  if (kind === 'ocean') drawOceanTerrain(ctx, surface, time);
  else if (kind === 'desert') drawDesertTerrain(ctx, surface);
  else if (kind === 'ice') drawIceTerrain(ctx, surface);
  else if (kind === 'jungle') drawJungleTerrain(ctx, surface);
  else if (kind === 'volcanic') drawVolcanicTerrain(ctx, surface, time);
  else if (kind === 'crystal') drawCrystalTerrain(ctx, surface);
  else if (kind === 'gas') drawGasTerrain(ctx, surface, time);
  else drawRuinsTerrain(ctx, surface);
}

function drawOceanTerrain(ctx, surface, time) {
  for (const f of surface.terrain) {
    const x = f.x * VIEW.width;
    const y = f.y * VIEW.height;
    if (f.type === 'island') {
      const w = f.w * VIEW.width;
      const h = f.h * VIEW.height;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, w * 1.18, h * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e6d29a';
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b8a05e';
      ctx.beginPath();
      ctx.ellipse(x - w * 0.18, y - h * 0.3, w * 0.55, h * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.type === 'wave') {
      const drift = Math.sin(time * 0.9 + f.phase) * 4;
      const w = f.w * VIEW.width;
      ctx.strokeStyle = 'rgba(230, 244, 251, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(x + drift, y, w * 0.5, w * 0.13, 0, Math.PI * 1.06, Math.PI * 1.94);
      ctx.stroke();
    } else if (f.type === 'foam') {
      const w = f.w * VIEW.width;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.5, w * 0.15, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }
}

function drawDesertTerrain(ctx, surface) {
  const [deep, , light] = surfacePalette(surface.planet);
  for (const f of surface.terrain) {
    const x = f.x * VIEW.width;
    const y = f.y * VIEW.height;
    if (f.type === 'mesa') {
      const w = f.w * VIEW.width;
      const h = f.h * VIEW.height;
      ctx.fillStyle = deep;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x - w * 0.32, y - h);
      ctx.lineTo(x + w * 0.32, y - h);
      ctx.lineTo(x + w / 2, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = light;
      ctx.fillRect(x - w * 0.32, y - h, w * 0.64, 4);
    } else if (f.type === 'ridge') {
      const w = f.w * VIEW.width;
      ctx.strokeStyle = 'rgba(255, 233, 168, 0.6)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w / 2, y - 18, x + w, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.moveTo(x, y + 5);
      ctx.quadraticCurveTo(x + w / 2, y - 11, x + w, y + 5);
      ctx.stroke();
    }
  }
}

function drawIceTerrain(ctx, surface) {
  for (const f of surface.terrain) {
    if (f.type === 'crack') {
      ctx.strokeStyle = 'rgba(230, 244, 251, 0.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      f.pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px * VIEW.width, py * VIEW.height);
        else ctx.lineTo(px * VIEW.width, py * VIEW.height);
      });
      ctx.stroke();
    } else if (f.type === 'shard') {
      const x = f.x * VIEW.width;
      const y = f.y * VIEW.height;
      const s = f.s * VIEW.width;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.rot);
      ctx.fillStyle = 'rgba(230, 244, 251, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.7, s * 0.6);
      ctx.lineTo(-s * 0.7, s * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawJungleTerrain(ctx, surface) {
  const [deep, , light] = surfacePalette(surface.planet);
  for (const f of surface.terrain) {
    if (f.type === 'river') {
      ctx.strokeStyle = 'rgba(127, 196, 232, 0.75)';
      ctx.lineWidth = f.w * VIEW.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      f.pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px * VIEW.width, py * VIEW.height);
        else ctx.lineTo(px * VIEW.width, py * VIEW.height);
      });
      ctx.stroke();
      ctx.lineCap = 'butt';
    } else if (f.type === 'canopy') {
      const x = f.x * VIEW.width;
      const y = f.y * VIEW.height;
      const r = f.r * VIEW.width;
      ctx.fillStyle = deep;
      for (const [ox, oy, s] of [[0, 0, 1], [-0.6, 0.25, 0.7], [0.6, 0.2, 0.75], [0.1, -0.45, 0.65]]) {
        ctx.beginPath();
        ctx.arc(x + ox * r, y + oy * r, r * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = light;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawVolcanicTerrain(ctx, surface, time) {
  const [deep] = surfacePalette(surface.planet);
  const pulse = 0.75 + 0.25 * Math.sin(time * 1.8);
  for (const f of surface.terrain) {
    if (f.type === 'cone') {
      const x = f.x * VIEW.width;
      const y = f.y * VIEW.height;
      const w = f.w * VIEW.width;
      const h = f.h * VIEW.height;
      ctx.fillStyle = deep;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x, y - h);
      ctx.lineTo(x + w / 2, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(255, 154, 92, ${pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, y - h, w * 0.12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.type === 'flow') {
      for (const [width, style] of [[9, 'rgba(255, 100, 58, 0.28)'], [4, `rgba(255, 154, 92, ${pulse})`]]) {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        f.pts.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px * VIEW.width, py * VIEW.height);
          else ctx.lineTo(px * VIEW.width, py * VIEW.height);
        });
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    } else if (f.type === 'ember') {
      ctx.fillStyle = `rgba(255, 179, 71, ${0.4 + 0.4 * Math.abs(Math.sin(time * 2 + f.phase))})`;
      ctx.beginPath();
      ctx.arc(f.x * VIEW.width, f.y * VIEW.height, Math.max(1.6, f.r * VIEW.width), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrystalTerrain(ctx, surface) {
  const [, , light] = surfacePalette(surface.planet);
  for (const f of surface.terrain) {
    const x = f.x * VIEW.width;
    const y = f.y * VIEW.height;
    if (f.type === 'cluster') {
      const s = f.s * VIEW.width;
      ctx.fillStyle = light;
      for (const [ox, hs] of [[-0.7, 0.6], [0, 1], [0.7, 0.75]]) {
        ctx.beginPath();
        ctx.moveTo(x + ox * s - s * 0.32, y);
        ctx.lineTo(x + ox * s, y - s * hs);
        ctx.lineTo(x + ox * s + s * 0.32, y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.12, y);
      ctx.lineTo(x, y - s);
      ctx.lineTo(x + s * 0.12, y);
      ctx.closePath();
      ctx.fill();
    } else if (f.type === 'facet') {
      const s = f.s * VIEW.width;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.rot);
      ctx.fillStyle = 'rgba(230, 220, 255, 0.8)';
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.6, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawGasTerrain(ctx, surface, time) {
  for (const f of surface.terrain) {
    const x = f.x * VIEW.width;
    const y = f.y * VIEW.height;
    if (f.type === 'band') {
      ctx.fillStyle = 'rgba(255, 233, 168, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x + f.w * VIEW.width / 2, y, f.w * VIEW.width / 2, f.h * VIEW.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.type === 'storm') {
      const r = f.r * VIEW.width;
      ctx.strokeStyle = 'rgba(255, 233, 168, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.55, time * 0.12, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(224, 100, 58, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.55, r * 0.3, time * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRuinsTerrain(ctx, surface) {
  const [, , light] = surfacePalette(surface.planet);
  for (const f of surface.terrain) {
    const x = f.x * VIEW.width;
    const y = f.y * VIEW.height;
    if (f.type === 'wall') {
      const w = f.w * VIEW.width;
      const h = f.h * VIEW.height;
      ctx.strokeStyle = light;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x, y - h, w, h);
      ctx.beginPath();
      ctx.moveTo(x, y - h * 0.5);
      ctx.lineTo(x + w, y - h * 0.5);
      ctx.stroke();
    } else if (f.type === 'column') {
      const h = f.h * VIEW.height;
      ctx.fillStyle = light;
      ctx.fillRect(x - 4, y - h, 8, h);
      ctx.fillRect(x - 7, y - h - 5, 14, 5);
      ctx.fillRect(x - 7, y - 4, 14, 4);
    } else if (f.type === 'rubble') {
      const s = f.s * VIEW.width;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.rot);
      ctx.fillStyle = 'rgba(216, 203, 176, 0.7)';
      ctx.fillRect(-s / 2, -s / 3, s, s * 0.66);
      ctx.restore();
    }
  }
}

function drawRoverTrack(ctx, surface) {
  // The driven path is the survey frame's motion evidence: drawn bold
  // so the track still reads as a route the rover actually drove.
  ctx.strokeStyle = 'rgba(255,244,220,0.5)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  surface.rover.track.forEach((p, i) => {
    const x = p.x * VIEW.width;
    const y = p.y * VIEW.height;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function drawSite(ctx, site, time) {
  const x = site.x * VIEW.width;
  const y = site.y * VIEW.height;
  const bob = Math.sin(time * 2.4 + site.x * 20) * 2;
  ctx.fillStyle = site.taken ? 'rgba(176,190,208,0.92)' : '#ffd9a0';
  ctx.beginPath();
  ctx.moveTo(x, y - 19 + bob);
  ctx.lineTo(x + 12, y + 7);
  ctx.lineTo(x - 12, y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(4,8,18,0.85)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (!site.taken) ring(ctx, x, y, 21 + Math.sin(time * 3 + site.y * 30) * 2, 'rgba(255,179,71,0.8)', 2.8);
  if (site.rivalClaimed) {
    label(ctx, `${site.label} — rival claim`, x, y + 25, '#f0a8ec', 11);
  } else {
    label(ctx, site.taken ? `${site.label} ✓` : site.label, x, y + 25, site.taken ? '#c9d8ec' : INK, 11);
  }
}

function drawRover(ctx, rover, time) {
  const x = rover.x * VIEW.width;
  const y = rover.y * VIEW.height;
  // Drawn at survey scale, not map scale: a 56x34 hull with a dark rim
  // (the same separation stroke the ship carries), six fat wheels, a
  // sensor mast and a blinking beacon, so the rover reads as a known
  // silhouette in the small contact-sheet cell instead of a speck.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rover.angle);
  ctx.fillStyle = '#22314a';
  ctx.fillRect(-28, -17, 56, 34);
  ctx.fillStyle = '#dfe9f5';
  ctx.fillRect(-21, -13, 42, 26);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(4, -8, 15, 16);
  ctx.strokeStyle = 'rgba(4,8,18,0.85)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.strokeRect(-28, -17, 56, 34);
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-30, 0);
  ctx.stroke();
  ctx.fillStyle = '#101828';
  for (const wx of [-19, 0, 19]) {
    ctx.beginPath();
    ctx.arc(wx, -19, 6.5, 0, Math.PI * 2);
    ctx.arc(wx, 19, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const blink = Math.sin(time * 4) > 0;
  ctx.fillStyle = blink ? '#ff6b5e' : '#7a2c22';
  ctx.beginPath();
  ctx.arc(x - 12, y - 25, 4.5, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'ROVER', x, y - 34, '#ffd9a0', 12);
}

export function drawTitle(ctx, stars, time, sector, expedition, daily) {
  drawBackdrop(ctx, stars, time);
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('AMBER REACH', VIEW.width / 2, 170);
  ctx.fillStyle = INK;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Survey of the Far Sector', VIEW.width / 2, 206);
  if (expedition) {
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(daily
      ? `TODAY'S EXPEDITION ${expedition} — the same sector for every captain`
      : `EXPEDITION ${expedition} — share the code, fly the same sector`, VIEW.width / 2, 230);
  }
  ctx.fillStyle = DIM;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship Kestrel-9. Chart 26 systems, survey their worlds,', VIEW.width / 2, 252);
  ctx.fillText('recover 5 Amber Fragments and find the Signal before day 120.', VIEW.width / 2, 274);
  ctx.textAlign = 'left';
  panel(ctx, VIEW.width / 2 - 260, 300, 520, 168);
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('THE EXPEDITION', VIEW.width / 2 - 232, 330);
  ctx.font = '14px system-ui, sans-serif';
  FEATURES.forEach((feature, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    ctx.fillStyle = i % 3 === 0 ? AMBER : INK;
    ctx.fillText(`◆ ${feature}`, VIEW.width / 2 - 232 + col * 262, 358 + row * 26);
  });
  if (sector) {
    for (const system of sector.systems.slice(0, 9)) {
      ctx.fillStyle = system.starColor;
      ctx.beginPath();
      ctx.arc(system.x * 0.9 + 60, system.y * 0.55 + 470, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = Math.sin(time * 2.6) > -0.2 ? INK : DIM;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 530);
  ctx.fillStyle = DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Mouse: plot a route · WASD / arrows: drive the rover · E: scan & collect · Enter: confirm', VIEW.width / 2, 558);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, state, won) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.86)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? AMBER : '#ff6b5e';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(won ? 'THE SIGNAL ANSWERS' : 'EXPEDITION LOST', VIEW.width / 2, 210);
  ctx.fillStyle = INK;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(won
    ? 'Five fragments sing as one. The Amber Reach is charted — and listening.'
    : state.endReason || 'The Reach keeps its secrets a while longer.', VIEW.width / 2, 246);
  ctx.textAlign = 'left';
  panel(ctx, VIEW.width / 2 - 230, 280, 460, 262);
  const rows = [
    ['Expedition', `${state.expedition}${state.daily ? ' (daily)' : ''}`],
    ['Days on expedition', `${state.day}`],
    ['Systems charted', `${state.stats.charted} / 26`],
    ['Worlds surveyed', `${state.stats.surveyed}`],
    ['Samples collected', `${state.stats.samples}`],
    ['Discoveries logged', `${state.stats.discoveries} / 8`],
    ['Amber Fragments', `${state.ship.fragments} / 5`],
    ['Guild contracts', `${state.contracts ? state.contracts.completed : 0} completed · ${guildStanding(state.contracts ? state.contracts.completed : 0)} standing`],
    ['Rescues answered', `${state.stats.rescues}`],
    ['Expedition feats', `${state.feats ? state.feats.earned.length : 0} / 12`],
    ['Credits earned', `${state.ship.credits}`],
    ['Rival — RV DUSKWING', `${state.rival ? state.rival.sites : 0} sites`],
    ['Expedition score', `${state.stats.score}`],
  ];
  ctx.font = '15px system-ui, sans-serif';
  rows.forEach(([name, value], i) => {
    ctx.fillStyle = DIM;
    ctx.fillText(name, VIEW.width / 2 - 200, 310 + i * 17);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW.width / 2 + 200, 310 + i * 17);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', VIEW.width / 2, 556);
  ctx.textAlign = 'left';
}

// The discovery card: the moment a find lands. The chart dims behind a
// centered card carrying the discovery's own motif, its name and story,
// and the expedition effect it just caused — so the player reads what
// changed before plotting the next route. Fragments get the same card
// with amber pips for the five-piece set.
export function drawDiscoveryCard(ctx, card, time) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = VIEW.width / 2 - 340;
  const y = 140;
  const w = 680;
  const h = 420;
  panel(ctx, x, y, w, h);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 6);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(card.kind === 'fragment' ? `AMBER FRAGMENT RECOVERED — DAY ${card.day}` : `DISCOVERY LOGGED — DAY ${card.day}`, VIEW.width / 2, y + 38);
  drawDiscoveryMotif(ctx, card.motif, VIEW.width / 2, y + 118, time);
  ctx.fillStyle = INK;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(card.title, VIEW.width / 2, y + 222);
  ctx.fillStyle = DIM;
  ctx.font = '16px system-ui, sans-serif';
  wrapText(card.text, 58).forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 252 + i * 21);
  });
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 60, y + 312);
  ctx.lineTo(x + w - 60, y + 312);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('EXPEDITION EFFECT', VIEW.width / 2, y + 336);
  ctx.fillStyle = INK;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(card.effectText, VIEW.width / 2, y + 358);
  ctx.fillStyle = DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(card.footer, VIEW.width / 2, y + 392);
  ctx.textAlign = 'left';
}

function drawDiscoveryMotif(ctx, motif, cx, cy, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.6, 1.6);
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.2);
  if (motif === 'fragment') {
    ctx.fillStyle = AMBER;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (motif === 'signal') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255, 179, 71, ${0.85 - i * 0.25})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + i * 13 + Math.sin(time * 2 + i) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === 'choir') {
    ctx.strokeStyle = '#7fc4e8';
    ctx.lineWidth = 2.2;
    for (let row = -1; row <= 1; row++) {
      ctx.beginPath();
      for (let px = -52; px <= 52; px += 4) {
        const py = row * 16 + Math.sin(px * 0.12 + time * 2 + row) * 6;
        if (px === -52) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (motif === 'garden') {
    ctx.fillStyle = '#b48ce0';
    for (const [tx, th] of [[-34, 30], [-12, 44], [12, 36], [34, 26]]) {
      ctx.beginPath();
      ctx.moveTo(tx - 8, 24);
      ctx.lineTo(tx, 24 - th);
      ctx.lineTo(tx + 8, 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(180, 140, 224, 0.6)';
    ctx.beginPath();
    ctx.moveTo(-52, 24);
    ctx.lineTo(52, 24);
    ctx.stroke();
  } else if (motif === 'ark') {
    ctx.strokeStyle = '#7fc4e8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let px = -54; px <= 54; px += 4) {
      const py = -6 + Math.sin(px * 0.1 + time * 1.6) * 4;
      if (px === -54) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#dfe9f5';
    ctx.beginPath();
    ctx.moveTo(-30, 2);
    ctx.lineTo(30, 2);
    ctx.lineTo(18, 20);
    ctx.lineTo(-18, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = AMBER;
    ctx.fillRect(-3, -14, 6, 12);
  } else if (motif === 'door') {
    ctx.fillStyle = '#22314a';
    ctx.fillRect(-16, -38, 32, 66);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-16, -38, 32, 66);
    ctx.fillStyle = `rgba(255, 179, 71, ${pulse})`;
    ctx.fillRect(-1.5, -38, 3, 66);
    ctx.beginPath();
    ctx.arc(9, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === 'reef') {
    for (const [ox, oy, s] of [[-30, -8, 1], [4, 10, 0.7], [30, -16, 0.85]]) {
      ctx.strokeStyle = 'rgba(127, 196, 232, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox - 26 * s, oy + 14 * s);
      ctx.lineTo(ox, oy);
      ctx.stroke();
      ctx.fillStyle = '#dbe7ff';
      ctx.beginPath();
      ctx.arc(ox, oy, 6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (motif === 'widow') {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 243, 196, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 13, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (motif === 'library') {
    ctx.strokeStyle = '#e8eef7';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(-30 + i * 3, -26 + i * 15, 60 - i * 6, 11);
    }
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(7, -31);
    ctx.lineTo(0, -22);
    ctx.lineTo(-7, -31);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function wrapText(text, width) {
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

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

export { INK, DIM, AMBER, LINE };
