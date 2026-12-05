// Seeded random number generation: every run of the game, and every
// screenshot scene, draws from one deterministic stream so a seed always
// rebuilds the same sector, the same discoveries and the same picture.
// Seeds double as shareable expedition codes: a UTC date seed is the
// daily expedition every captain flies that day (AR-YYYYMMDD), and any
// other seed is named AR-SEED-<n>, so a code pasted into ?expedition=
// rebuilds the exact sector it came from.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function intRange(rng, lo, hi) {
  return Math.floor(range(rng, lo, hi + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function shuffled(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function chance(rng, probability) {
  return rng() < probability;
}

// The daily expedition seed: the UTC calendar date as YYYYMMDD, so every
// captain who opens the game with no seed in the URL flies the same
// sector that day and scores stay comparable.
export function dailySeed(date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return year * 10000 + month * 100 + day;
}

function isDateSeed(seed) {
  if (!Number.isInteger(seed) || seed < 10000101 || seed > 99991231) return false;
  const year = Math.floor(seed / 10000);
  const month = Math.floor(seed / 100) % 100;
  const day = seed % 100;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

// The human name of a seed: date seeds read as the day they belong to,
// everything else keeps its number. The code is what the HUD, the title
// screen and the end screen print, and what ?expedition= accepts back.
export function expeditionCode(seed) {
  return isDateSeed(seed) ? `AR-${seed}` : `AR-SEED-${seed}`;
}

// Inverse of expeditionCode, plus a bare number for convenience. Returns
// null for anything that is not a well-formed code, so the caller can
// fall back to ?seed= or to today's daily expedition.
export function seedFromExpeditionCode(code) {
  if (typeof code !== 'string') return null;
  const text = code.trim().toUpperCase();
  const dateMatch = text.match(/^AR-(\d{8})$/);
  if (dateMatch) {
    const seed = Number(dateMatch[1]);
    return isDateSeed(seed) ? seed : null;
  }
  const seedMatch = text.match(/^AR-SEED-(\d+)$/);
  if (seedMatch) return Number(seedMatch[1]);
  if (/^\d+$/.test(text)) return Number(text);
  return null;
}
