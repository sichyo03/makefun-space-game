// Static game data: the fiction of the Amber Reach — system names, planet
// kinds, survey sites, discoveries, ship upgrades and mission numbers.
// Everything the other modules need to know about the world lives here.

export const VIEW = { width: 1280, height: 720 };
export const MISSION_DAYS = 120;
export const FRAGMENTS_TO_WIN = 5;
export const START_FUEL = 100;
export const START_HULL = 100;
export const START_CREDITS = 240;
export const FUEL_PER_UNIT = 0.55;
export const DAYS_PER_UNIT = 0.9;
// A leg between two charted systems flies a surveyed lane: known
// currents and beaconed bearings burn 15% less fuel than a blind jump.
export const LANE_FUEL_FACTOR = 0.85;

export const SYSTEM_NAMES = [
  'Vesper Gate', 'Tallow Prime', 'Ostra', 'Kestrel Deep', 'Marn Hollow',
  'Ilex Verge', 'Sorrel', 'Bantam Reach', 'Corvid', 'Lantern Fall',
  'Pellucid', 'Gorse', 'Hallowmere', 'Tern', 'Vigil', 'Amber Shoal',
  'Quill', 'Sable Drift', 'Mirelight', 'Ondine', 'Ferro', 'Cinder Veil',
  'Halcyon', 'Wrenfield', 'Tessell', 'Umbral Post',
];

export const PLANET_KINDS = [
  { kind: 'ocean', label: 'Ocean world', color: '#3f8fd2', yield: 'water ice', hazard: 1 },
  { kind: 'desert', label: 'Desert world', color: '#d9a35c', yield: 'silicates', hazard: 1 },
  { kind: 'ice', label: 'Ice world', color: '#bfe3f2', yield: 'methane', hazard: 2 },
  { kind: 'jungle', label: 'Jungle world', color: '#57b06a', yield: 'biomass', hazard: 2 },
  { kind: 'volcanic', label: 'Volcanic world', color: '#e0643a', yield: 'rare metals', hazard: 3 },
  { kind: 'crystal', label: 'Crystal world', color: '#b48ce0', yield: 'resonant crystal', hazard: 2 },
  { kind: 'gas', label: 'Gas giant', color: '#e0c07a', yield: 'helium-3', hazard: 1 },
  { kind: 'ruins', label: 'Ruined world', color: '#9a8f7a', yield: 'artifacts', hazard: 3 },
];

export const SITE_KINDS = [
  { kind: 'geyser', label: 'Geyser field', sample: 'mineral sample', value: 18 },
  { kind: 'wreck', label: 'Derelict wreck', sample: 'salvaged parts', value: 42 },
  { kind: 'ruins', label: 'Amber ruins', sample: 'etched tablet', value: 65 },
  { kind: 'crystals', label: 'Crystal spires', sample: 'resonant crystal', value: 55 },
  { kind: 'beacon', label: 'Old beacon', sample: 'signal log', value: 30 },
  { kind: 'flora', label: 'Alien grove', sample: 'xenobotany cutting', value: 24 },
  { kind: 'vent', label: 'Thermal vent', sample: 'isotope sample', value: 38 },
  { kind: 'cache', label: 'Supply cache', sample: 'fuel cells', value: 0, fuel: 22 },
];

export const DISCOVERIES = [
  { id: 'signal', title: 'The Amber Signal', text: 'A repeating pulse in amber light, older than any chart.', effect: 'reveal', effectText: 'The pulse resolves into a bearing' },
  { id: 'choir', title: 'Choir of Static', text: 'Radio noise that resolves, briefly, into harmony.', effect: 'credits', amount: 80, effectText: "The harmony is sold to the cartographers' guild" },
  { id: 'garden', title: 'The Glass Garden', text: 'A valley of crystal trees humming at one shared note.', effect: 'credits', amount: 55, effectText: 'Crystal cuttings crated for the guild' },
  { id: 'ark', title: 'The Sunken Ark', text: 'A colony ship under an alien sea, lights still on.', effect: 'fuel', amount: 20, effectText: "The Ark's reserve tanks are drained" },
  { id: 'door', title: 'The Ninth Door', text: 'A freestanding door in vacuum. It is warm to the touch.', effect: 'hull', amount: 15, effectText: "Its warmth seals the hull's micro-fractures" },
  { id: 'reef', title: 'Comet Reef', text: 'A shoal of comets grazing the same slow orbit.', effect: 'fuel', amount: 15, effectText: 'Comet ice refined underway' },
  { id: 'widow', title: 'Widow Star', text: 'A star with no planets and one perfect ring.', effect: 'reveal', effectText: 'The perfect ring acts as a lens' },
  { id: 'library', title: 'The Salt Library', text: 'Books of pressed salt, legible, in no known language.', effect: 'credits', amount: 120, effectText: 'Salt pages transcribed and sold' },
];

export const UPGRADES = [
  { id: 'tank', label: 'Long-haul tanks', cost: 160, note: '+40 max fuel' },
  { id: 'scanner', label: 'Deep scanner', cost: 140, note: 'scan reveals hazards' },
  { id: 'shield', label: 'Ablative shielding', cost: 180, note: 'half hazard damage' },
  { id: 'cargo', label: 'Cargo pod', cost: 120, note: '+8 cargo slots' },
  { id: 'engine', label: 'Ion drive', cost: 200, note: '25% less fuel per leg' },
  { id: 'lab', label: 'Survey lab', cost: 150, note: 'samples worth +50%' },
];

export const EVENT_KINDS = [
  { id: 'storm', title: 'Solar storm', text: 'A flare front crosses the route. Hull takes the weather.' },
  { id: 'derelict', title: 'Derelict freighter', text: 'Drifting dark. Its hold still answers a grapple.' },
  { id: 'comet', title: 'Comet crossing', text: 'Ice worth more than the detour costs.' },
  { id: 'signal', title: 'Signal lead', text: 'The Amber pulse resolves into a bearing.' },
  { id: 'drift', title: 'Debris drift', text: 'A slow river of wreckage. Thread it carefully.' },
];

// The rival survey ship: a second captain working the same sector.
// She pauses to survey at each stop, then cruises a touch slower
// than the player's own drive — close enough to race, slow enough
// that a captain who keeps moving stays ahead.
export const RIVAL = {
  ship: 'RV DUSKWING',
  captain: 'Capt. I. Marsh',
  surveySeconds: 12,
  speedFactor: 0.75,
};

// Guild contracts: the cartographers' guild pays credits for named
// survey work. Two contracts stand open at a time; each names its
// work, its count and its reward, and a finished contract is
// replaced at once — so the next route always has a price on it.
// Kinds: 'planetKind' counts sites collected on worlds of a kind,
// 'siteKind' counts sites of a kind, 'chart' counts newly charted
// systems, 'samples' counts any sample brought aboard.
export const CONTRACT_TEMPLATES = [
  { id: 'ice-cores', title: 'Ice cores for the guild', kind: 'planetKind', target: 'ice', count: 2, reward: 70 },
  { id: 'ocean-survey', title: 'Ocean survey', kind: 'planetKind', target: 'ocean', count: 2, reward: 65 },
  { id: 'ruin-tablets', title: 'Tablets of the Amber ruins', kind: 'siteKind', target: 'ruins', count: 2, reward: 90 },
  { id: 'wreck-salvage', title: 'Wreck salvage run', kind: 'siteKind', target: 'wreck', count: 2, reward: 80 },
  { id: 'crystal-cuttings', title: 'Crystal cuttings', kind: 'siteKind', target: 'crystals', count: 2, reward: 85 },
  { id: 'vent-isotopes', title: 'Vent isotopes', kind: 'siteKind', target: 'vent', count: 2, reward: 75 },
  { id: 'grove-cuttings', title: 'Xenobotany cuttings', kind: 'siteKind', target: 'flora', count: 2, reward: 60 },
  { id: 'beacon-logs', title: 'Beacon logs recovered', kind: 'siteKind', target: 'beacon', count: 2, reward: 65 },
  { id: 'chart-deep', title: 'Chart the deep Reach', kind: 'chart', count: 3, reward: 75 },
  { id: 'sample-haul', title: 'Sample haul', kind: 'samples', count: 4, reward: 55 },
];

// Distress beacons: a freighter in trouble lights a beacon at a
// charted system on some departures. Answering costs the detour's
// fuel and days and pays guild credits on arrival; an unanswered
// beacon fades after its lifetime. One at a time, so the call is
// always a decision against the route already plotted.
export const DISTRESS = {
  spawnChance: 0.35,
  rewardMin: 90,
  rewardMax: 160,
  lifetimeDays: 18,
  score: 75,
};

// Storm cells: priced weather over one charted system at a time.
// A solar storm cell sits over a system for a fortnight; every leg
// with that system at either end burns the surcharge in extra fuel
// pushing through the cell, and the planner prices it into each
// leg — so the cheapest route is sometimes the one that goes
// around. One cell at a time, from its own seeded stream.
export const STORM = {
  spawnChance: 0.4,
  surcharge: 3.0,
  lifetimeDays: 14,
};

export const FEATURES = [
  '26 systems · 4 named regions', '60+ worlds, 8 living surfaces', 'rival captain · live standings',
  '8 named discoveries', '6 ship upgrades · station markets', 'fuel/day routes · charted lanes · 2-hop plans',
  'guild contracts · distress · storm cells', '12 feats · one signal to find',
];
