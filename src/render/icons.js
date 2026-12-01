// Inline SVG icons (stroke, currentColor). Decorative: aria-hidden.
const P = {
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  pin: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2z"/><path d="M14.5 6.5 17 4l3 3-2.5 2.5"/>',
  door: '<path d="M4 21V9l8-5 8 5v12"/><path d="M7 21v-9h10v9M7 15h10M7 18h10"/>',
  tools: '<path d="m14 7 3-3 3 3-3 3M17 10l-7 7-3 1 1-3 7-7"/><path d="M4 4l5 5M7 4H4v3"/>',
  remote: '<rect x="7" y="3" width="10" height="18" rx="3"/><circle cx="12" cy="9" r="2"/><path d="M10 14h4M10 17h4"/>',
  spring: '<path d="M7 4h10M7 20h10M8 7c8 0 8 2 0 2s-8 2 0 2 8 2 0 2-8 2 0 2 8 2 0 2"/>',
  cable: '<path d="M6 3v6a6 6 0 0 0 12 0V3"/><circle cx="6" cy="3" r="0.5"/><path d="M12 15v6"/>',
  track: '<path d="M5 21V8a4 4 0 0 1 4-4h10M9 21V9a1 1 0 0 1 1-1h9"/><circle cx="7" cy="14" r="1.5"/>',
  panel: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.3h16M4 14.7h16"/>',
  roller: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 6V3M18 12h3"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M9 14h2"/>',
  building: '<path d="M3 21h18M5 21V5h14v16"/><path d="M8 21v-6h8v6M8 9h2M14 9h2"/>',
  bolt: '<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  gauge: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-6"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6"/>',
  book: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  directions: '<path d="m12 2 10 10-10 10L2 12z"/><path d="M9 13v-2a1 1 0 0 1 1-1h5m-2-2 2 2-2 2"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  thermo: '<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/><path d="M12 9v6"/>',
};

export function icon(name, cls = 'icon') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || P.wrench}</svg>`;
}

export const SERVICE_ICONS = {
  'garage-door-repair': 'wrench',
  'new-door-installation': 'door',
  'garage-door-replacement': 'door',
  'garage-door-service': 'tools',
  'opener-repair': 'remote',
  'opener-installation': 'remote',
  'spring-repair': 'spring',
  'cable-repair': 'cable',
  'off-track-repair': 'track',
  'panel-replacement': 'panel',
  'roller-replacement': 'roller',
  maintenance: 'calendar',
  'commercial-garage-door': 'building',
  'emergency-garage-door': 'bolt',
};

// Brand mark used when the site has no logo file: a house outline with
// sectional door panels.
export const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><rect width="48" height="48" rx="11" fill="var(--brand)"/><path d="M10 20 24 10l14 10v18H10z" fill="var(--on-brand)"/><g fill="var(--brand)"><rect x="14.5" y="23" width="19" height="3" rx=".8"/><rect x="14.5" y="28" width="19" height="3" rx=".8"/><rect x="14.5" y="33" width="19" height="3" rx=".8"/></g></svg>`;

// Simple door illustrations for door-style slots without a photo.
export function doorArt(style) {
  const frame = '<rect x="10" y="14" width="100" height="70" rx="3" fill="none" stroke="currentColor" stroke-width="3"/><path d="M4 18 60 2l56 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>';
  const bodies = {
    sectional: [0, 1, 2, 3].map((i) => `<rect x="16" y="${20 + i * 16}" width="88" height="12" rx="1.5" fill="currentColor" opacity="${0.5 + i * 0.1}"/>`).join(''),
    carriage: '<rect x="16" y="20" width="42" height="58" rx="1.5" fill="currentColor" opacity=".5"/><rect x="62" y="20" width="42" height="58" rx="1.5" fill="currentColor" opacity=".5"/><path d="M20 24l34 50M54 24 20 74M66 24l34 50M100 24 66 74" stroke="var(--night)" stroke-width="2"/>',
    'modern-flush': '<rect x="16" y="20" width="88" height="58" rx="1.5" fill="currentColor" opacity=".65"/><path d="M16 49h88" stroke="var(--night)" stroke-width="1"/>',
    'full-view': [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${17 + c * 22}" y="${21 + r * 14.5}" width="20" height="12.5" rx="1" fill="currentColor" opacity=".35"/>`).join('')).join(''),
    'raised-panel': [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${18 + c * 22}" y="${22 + r * 14.5}" width="18" height="10.5" rx="1" fill="none" stroke="currentColor" stroke-width="2" opacity=".8"/>`).join('')).join(''),
    commercial: [...Array(11)].map((_, i) => `<rect x="16" y="${20 + i * 5.3}" width="88" height="3.6" fill="currentColor" opacity=".55"/>`).join(''),
  };
  return `<svg viewBox="0 0 120 90" aria-hidden="true" focusable="false">${frame}${bodies[style] || bodies.sectional}</svg>`;
}
