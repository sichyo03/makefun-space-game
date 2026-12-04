// All canvas drawing: the star chart with its systems and plotted routes,
// the survey ship with its engine trail, planet surfaces with the rover,
// and the title and mission-end screens. Reads game state, never changes it.

import { VIEW, FEATURES } from './config.js';
import { surfacePalette } from './survey.js';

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
  ctx.lineWidth = 1;
  ctx.strokeRect(chart.x - 14, chart.y - 14, chart.w + 28, chart.h + 28);
  drawGraticule(ctx, chart);
  if (state.route && state.routeTarget) drawRoute(ctx, state.ship, state.routeTarget, state.route);
  for (const system of sector.systems) drawSystem(ctx, system, state, time);
  drawShip(ctx, state.ship, time);
  if (state.scanPulse > 0) drawScanPulse(ctx, state.ship, state.scanPulse);
}

function drawGraticule(ctx, chart) {
  ctx.strokeStyle = 'rgba(90, 130, 180, 0.12)';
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

function drawRoute(ctx, ship, target, route) {
  ctx.strokeStyle = route.affordable ? AMBER : '#ff6b5e';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = (ship.x + target.x) / 2;
  const my = (ship.y + target.y) / 2 - 10;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = route.affordable ? AMBER : '#ff6b5e';
  ctx.fillText(`${route.cost.fuel.toFixed(1)} fuel · ${route.cost.days} days`, mx, my);
  ctx.textAlign = 'left';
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
  ctx.arc(system.x, system.y, system.charted ? 4.5 : 3.5, 0, Math.PI * 2);
  ctx.fill();
  if (isTarget) ring(ctx, system.x, system.y, 12 + Math.sin(time * 3) * 2, AMBER);
  if (isHere) ring(ctx, system.x, system.y, 10, '#7fe0a8');
  if (system.signal) {
    ring(ctx, system.x, system.y, 15 + Math.sin(time * 2) * 3, '#ff9d5c');
    label(ctx, 'SIGNAL', system.x, system.y - 22, '#ff9d5c', 10);
  }
  if (system.charted || isTarget || isHere) {
    label(ctx, system.name, system.x, system.y + 20, isHere ? '#7fe0a8' : INK, 11);
    const surveyed = system.planets.filter((p) => p.surveyed).length;
    label(ctx, `${system.planets.length} worlds · ${surveyed} surveyed`, system.x, system.y + 33, DIM, 9);
  } else {
    label(ctx, '?', system.x, system.y + 18, DIM, 11);
  }
  if (system.station) label(ctx, '⚓ station', system.x, system.y + 45, '#9fd0ff', 9);
}

function ring(ctx, x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function label(ctx, text, x, y, color, size) {
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

export function drawShip(ctx, ship, time) {
  for (let i = 0; i < ship.trail.length; i++) {
    const p = ship.trail[i];
    ctx.globalAlpha = (i / ship.trail.length) * 0.5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1 + (i / ship.trail.length) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  const flicker = 6 + Math.sin(time * 18) * 2.5;
  ctx.fillStyle = '#ff9d3c';
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(-9 - flicker, 3.2);
  ctx.lineTo(-9 - flicker, -3.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-6, 7);
  ctx.lineTo(-10, 3);
  ctx.lineTo(-10, -3);
  ctx.lineTo(-6, -7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-2, -2.4, 7, 4.8);
  ctx.fillStyle = '#7fc4e8';
  ctx.beginPath();
  ctx.arc(5, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  label(ctx, 'KESTREL-9', ship.x, ship.y - 16, '#ffd9a0', 10);
}

function drawScanPulse(ctx, ship, pulse) {
  const r = (1 - pulse) * 150 + 12;
  ctx.strokeStyle = `rgba(127, 224, 168, ${pulse * 0.8})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(127, 224, 168, ${pulse * 0.4})`;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawPlanetOrbit(ctx, system, time) {
  for (const planet of system.planets) {
    const a = planet.phase + time * 0.05;
    const r = planet.radius * 0.52;
    const x = system.x + Math.cos(a) * planet.orbit * 2.5;
    const y = system.y + Math.sin(a) * planet.orbit * 1.5;
    planet._sx = x;
    planet._sy = y;
    planet._sr = r;
    ctx.strokeStyle = 'rgba(120, 160, 210, 0.16)';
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
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.45, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    label(ctx, planet.name, x, y + r + 12, INK, 10);
    label(ctx, planet.surveyed ? 'surveyed ✓' : planet.scanned ? `scanned ${planet.scanned}/3` : 'unscanned', x, y + r + 24, planet.surveyed ? '#7fe0a8' : DIM, 9);
  }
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
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(VIEW.width * 0.82, 84, 34, 0, Math.PI * 2);
  ctx.fill();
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
  for (const rock of surface.rocks) {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.arc(rock.x * VIEW.width, rock.y * VIEW.height, rock.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawRoverTrack(ctx, surface);
  for (const site of planet.sites) drawSite(ctx, site, time);
  drawRover(ctx, surface.rover, time);
  if (surface.scanRing > 0) {
    const r = surface.rover;
    ring(ctx, r.x * VIEW.width, r.y * VIEW.height, (1 - surface.scanRing) * 90 + 14, `rgba(127,224,168,${surface.scanRing})`);
  }
}

function drawRoverTrack(ctx, surface) {
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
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
  ctx.fillStyle = site.taken ? 'rgba(160,170,185,0.5)' : '#ffd9a0';
  ctx.beginPath();
  ctx.moveTo(x, y - 13 + bob);
  ctx.lineTo(x + 8, y + 5);
  ctx.lineTo(x - 8, y + 5);
  ctx.closePath();
  ctx.fill();
  if (!site.taken) ring(ctx, x, y, 15 + Math.sin(time * 3 + site.y * 30) * 2, 'rgba(255,179,71,0.8)');
  label(ctx, site.taken ? `${site.label} ✓` : site.label, x, y + 20, site.taken ? DIM : INK, 10);
}

function drawRover(ctx, rover, time) {
  const x = rover.x * VIEW.width;
  const y = rover.y * VIEW.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rover.angle);
  ctx.fillStyle = '#22314a';
  ctx.fillRect(-13, -8, 26, 16);
  ctx.fillStyle = '#dfe9f5';
  ctx.fillRect(-10, -6, 20, 12);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(2, -4, 7, 8);
  ctx.fillStyle = '#101828';
  for (const wx of [-9, 0, 9]) {
    ctx.beginPath();
    ctx.arc(wx, -9, 3.4, 0, Math.PI * 2);
    ctx.arc(wx, 9, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const blink = Math.sin(time * 4) > 0;
  ctx.fillStyle = blink ? '#ff6b5e' : '#7a2c22';
  ctx.beginPath();
  ctx.arc(x - 6, y - 12, 2.4, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'ROVER', x, y - 18, '#ffd9a0', 9);
}

export function drawTitle(ctx, stars, time, sector) {
  drawBackdrop(ctx, stars, time);
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('AMBER REACH', VIEW.width / 2, 170);
  ctx.fillStyle = INK;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Survey of the Far Sector', VIEW.width / 2, 206);
  ctx.fillStyle = DIM;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship Kestrel-9. Chart 26 systems, survey their worlds,', VIEW.width / 2, 244);
  ctx.fillText('recover 5 Amber Fragments and find the Signal before day 120.', VIEW.width / 2, 266);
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
  panel(ctx, VIEW.width / 2 - 230, 280, 460, 230);
  const rows = [
    ['Days on expedition', `${state.day}`],
    ['Systems charted', `${state.stats.charted} / 26`],
    ['Worlds surveyed', `${state.stats.surveyed}`],
    ['Samples collected', `${state.stats.samples}`],
    ['Discoveries logged', `${state.stats.discoveries} / 8`],
    ['Amber Fragments', `${state.ship.fragments} / 5`],
    ['Credits earned', `${state.ship.credits}`],
    ['Expedition score', `${state.stats.score}`],
  ];
  ctx.font = '15px system-ui, sans-serif';
  rows.forEach(([name, value], i) => {
    ctx.fillStyle = DIM;
    ctx.fillText(name, VIEW.width / 2 - 200, 316 + i * 24);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW.width / 2 + 200, 316 + i * 24);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', VIEW.width / 2, 556);
  ctx.textAlign = 'left';
}

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

export { INK, DIM, AMBER, LINE };
