// Spec §4.1: every content slug (or alias) maps to one service, and each
// service has one URL slug. Order here is the publish order (spec §3.4.2).
export const SERVICES = [
  { id: 'garage-door-repair', name: 'Garage Door Repair', short: 'Door Repair', aliases: [] },
  { id: 'new-door-installation', name: 'Garage Door Installation', short: 'Door Installation', aliases: ['new-door-installation', 'door-installation', 'garage-door-installation'] },
  { id: 'garage-door-replacement', name: 'Garage Door Replacement', short: 'Door Replacement', aliases: [] },
  { id: 'garage-door-service', name: 'Garage Door Service', short: 'Door Service', aliases: [] },
  { id: 'opener-repair', name: 'Opener Repair', short: 'Opener Repair', aliases: ['opener-repair', 'garage-door-opener-repair'] },
  { id: 'opener-installation', name: 'Opener Installation', short: 'Opener Installation', aliases: ['opener-installation', 'garage-door-opener-installation'] },
  { id: 'spring-repair', name: 'Broken Spring Repair', short: 'Spring Repair', aliases: ['spring-repair', 'broken-spring', 'broken-spring-repair'] },
  { id: 'cable-repair', name: 'Cable Repair', short: 'Cable Repair', aliases: ['garage-door-cable-repair'] },
  { id: 'off-track-repair', name: 'Off-Track Door Repair', short: 'Off-Track Repair', aliases: ['off-track-repair', 'off-track', 'off-track-door-repair'] },
  { id: 'panel-replacement', name: 'Panel Replacement', short: 'Panel Replacement', aliases: ['garage-door-panel-replacement'] },
  { id: 'roller-replacement', name: 'Roller Replacement', short: 'Roller Replacement', aliases: ['garage-door-roller-replacement'] },
  { id: 'maintenance', name: 'Maintenance', short: 'Maintenance', aliases: ['garage-door-maintenance'] },
  { id: 'commercial-garage-door', name: 'Commercial Garage Doors', short: 'Commercial Doors', aliases: ['commercial-garage-door', 'commercial-garage-doors'] },
  { id: 'emergency-garage-door', name: 'Emergency Garage Door', short: 'Emergency Repair', aliases: ['emergency-garage-door-repair'] },
].map((s) => ({ ...s, slug: s.id, aliases: [...new Set([s.id, ...s.aliases])] }));

// In-text anchor phrases per service (user decision 2026-11-30: natural
// two-word phrases, no single generic words). Longest/most specific first.
// Measured against all 217 exports: every phrase below occurs in real copy.
export const ANCHORS = {
  'garage-door-repair': ['garage door repairs?', 'door repairs?'],
  'new-door-installation': ['garage door installation', 'new garage doors?', 'door installation', 'door install', 'new doors?'],
  'garage-door-replacement': ['garage door replacement', 'door replacement', 'replacement doors?', 'full replacement'],
  'garage-door-service': ['garage door service', 'service calls?', 'tune-ups?'],
  'opener-repair': ['opener repairs?', 'garage door openers?', 'opener motors?', 'opener gears?', 'opener boards?'],
  'opener-installation': ['opener installation', 'new openers?', 'opener install', 'opener swaps?'],
  'spring-repair': ['spring repairs?', 'broken springs?', 'spring replacement', 'snapped springs?', 'torsion springs?', 'extension springs?'],
  'cable-repair': ['cable repairs?', 'snapped cables?', 'frayed cables?', 'broken cables?', 'lift cables?'],
  'off-track-repair': ['off-track doors?', 'off-track', 'off track', 'bent tracks?', 'track alignment'],
  'panel-replacement': ['panel replacement', 'dented panels?', 'cracked panels?', 'damaged panels?', 'replacement panels?'],
  'roller-replacement': ['roller replacement', 'worn rollers?', 'nylon rollers?', 'steel rollers?'],
  maintenance: ['garage door maintenance', 'routine maintenance', 'maintenance visits?'],
  'commercial-garage-door': ['commercial garage doors?', 'commercial doors?'],
  'emergency-garage-door': ['emergency garage door', 'emergency repairs?', 'emergency calls?'],
};

// When a service has no page on a site, its phrases point at the closest
// service that does: repair-type problems go to the general repair page, a
// replacement door is a new-door install, upkeep is a door service.
export const ANCHOR_FALLBACKS = {
  'garage-door-replacement': ['new-door-installation'],
  maintenance: ['garage-door-service'],
  'opener-repair': ['garage-door-repair', 'opener-installation'],
  'opener-installation': ['opener-repair'],
  'spring-repair': ['garage-door-repair'],
  'cable-repair': ['garage-door-repair'],
  'off-track-repair': ['garage-door-repair'],
  'panel-replacement': ['garage-door-repair'],
  'roller-replacement': ['garage-door-service', 'garage-door-repair'],
  'emergency-garage-door': ['garage-door-repair'],
};

// Guide-title topics per service: a guide whose title or slug names the
// topic counts strongly for that service (service ↔ guide linking).
export const TOPIC_KEYS = {
  'garage-door-repair': ['repair', 'noise', 'fixing', 'broken'],
  'new-door-installation': ['new door', 'insulation', 'worth fixing', 'older door', 'replacement'],
  'garage-door-replacement': ['replacement', 'worth fixing', 'older door'],
  'garage-door-service': ['service call', 'maintenance', 'tune'],
  'opener-repair': ['opener'],
  'opener-installation': ['opener'],
  'spring-repair': ['spring'],
  'cable-repair': ['cable'],
  'off-track-repair': ['track'],
  'panel-replacement': ['panel', 'dent'],
  'roller-replacement': ['roller'],
  maintenance: ['maintenance', 'tune', 'service call'],
  'commercial-garage-door': ['commercial'],
  'emergency-garage-door': ['emergency', 'power cut', 'stuck', "won't close", 'at night'],
};

const BY_ALIAS = new Map();
for (const s of SERVICES) for (const a of s.aliases) BY_ALIAS.set(a, s);

// Every alias, longest first, so "garage-door-opener-repair" wins over "opener-repair".
export const ALIASES_LONGEST_FIRST = [...BY_ALIAS.keys()].sort((a, b) => b.length - a.length);

export function serviceByAlias(slug) {
  return BY_ALIAS.get(slug) || null;
}

export function serviceOrder(id) {
  const i = SERVICES.findIndex((s) => s.id === id);
  return i === -1 ? SERVICES.length : i;
}

// Spec §4.1: a slug not on the list is still published as-is, title-cased.
export function unknownService(slug) {
  const name = slug.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
  return { id: slug, slug, name, short: name, aliases: [slug], unknown: true };
}
