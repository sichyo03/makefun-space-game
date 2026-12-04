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
  { id: 'signal', title: 'The Amber Signal', text: 'A repeating pulse in amber light, older than any chart.' },
  { id: 'choir', title: 'Choir of Static', text: 'Radio noise that resolves, briefly, into harmony.' },
  { id: 'garden', title: 'The Glass Garden', text: 'A valley of crystal trees humming at one shared note.' },
  { id: 'ark', title: 'The Sunken Ark', text: 'A colony ship under an alien sea, lights still on.' },
  { id: 'door', title: 'The Ninth Door', text: 'A freestanding door in vacuum. It is warm to the touch.' },
  { id: 'reef', title: 'Comet Reef', text: 'A shoal of comets grazing the same slow orbit.' },
  { id: 'widow', title: 'Widow Star', text: 'A star with no planets and one perfect ring.' },
  { id: 'library', title: 'The Salt Library', text: 'Books of pressed salt, legible, in no known language.' },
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

export const FEATURES = [
  '26 star systems', '60+ worlds to chart', '8 survey site kinds',
  '8 named discoveries', '6 ship upgrades', 'fuel, hull and time pressure',
  'a log that rewrites your route', 'one signal to find',
];
