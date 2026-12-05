// Expedition feats: twelve named milestones the guild records
// against a captain's name — charting, hauling, discovering,
// rescuing, out-surveying the rival. Each feat is checked against
// the expedition's own numbers, pays score the moment it lands,
// and is written into the discovery log, so the next route is
// plotted against a record as well as a price.

export const FEAT_SCORE = 40;

export const FEATS = [
  { id: 'first-chart', name: 'First Chart', note: 'Chart 5 systems', test: (state) => state.stats.charted >= 5 },
  { id: 'deep-reach', name: 'Deep Reach', note: 'Chart 15 systems', test: (state) => state.stats.charted >= 15 },
  { id: 'whole-reach', name: 'Whole Reach', note: 'Chart all 26 systems', test: (state) => state.stats.charted >= 26 },
  { id: 'sample-haul', name: 'Sample Haul', note: 'Collect 8 samples', test: (state) => state.stats.samples >= 8 },
  { id: 'rich-haul', name: 'Rich Haul', note: 'Collect 30 samples', test: (state) => state.stats.samples >= 30 },
  { id: 'fragment-bearer', name: 'Fragment Bearer', note: 'Recover 3 Amber Fragments', test: (state) => state.ship.fragments >= 3 },
  { id: 'signal-found', name: 'Signal Found', note: 'Reach the Signal Source', test: (state) => state.stats.reachedSignal },
  { id: 'discovery-keeper', name: 'Discovery Keeper', note: 'Log 4 discoveries', test: (state) => state.stats.discoveries >= 4 },
  { id: 'guild-friend', name: 'Guild Friend', note: 'Complete 2 guild contracts', test: (state) => (state.contracts ? state.contracts.completed : 0) >= 2 },
  { id: 'rescuer', name: 'Rescuer', note: 'Answer a distress beacon', test: (state) => state.stats.rescues >= 1 },
  { id: 'ahead-of-duskwang', name: 'Ahead of DUSKWING', note: 'Out-survey the rival captain', test: (state) => state.stats.samples >= 5 && state.rival && state.stats.samples > state.rival.sites },
  { id: 'station-regular', name: 'Station Regular', note: 'Fit 2 ship upgrades', test: (state) => state.ship.upgrades.size >= 2 },
];

export function makeFeats() {
  return { earned: [] };
}

export function checkFeats(state) {
  if (!state.feats) return [];
  const newly = [];
  for (const feat of FEATS) {
    if (state.feats.earned.includes(feat.id)) continue;
    if (feat.test(state)) {
      state.feats.earned.push(feat.id);
      newly.push(feat);
    }
  }
  return newly;
}

export function featsSummary(state) {
  const earned = state.feats ? state.feats.earned.length : 0;
  const latestId = state.feats && state.feats.earned.length ? state.feats.earned[state.feats.earned.length - 1] : null;
  const latest = latestId ? FEATS.find((feat) => feat.id === latestId) : null;
  return { earned, total: FEATS.length, latest: latest ? latest.name : null };
}
