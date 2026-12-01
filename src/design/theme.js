// A variant's own brand colour → a small set of contrast-safe tokens.
// Every text/background pair used by the CSS meets WCAG AA (4.5:1).
// Each variant has ONE fixed palette (user decision 2026-11-30): every site
// on variant-3 looks yellow, whatever the sheet's Primary Color says.

const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const rgbToHex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => rgbToHex(hexToRgb(a).map((v, i) => v + (hexToRgb(b)[i] - v) * t));
const lum = (hex) => {
  const [r, g, b] = hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

// Move a colour toward `target` until it reaches `ratio` against `bg`.
function until(color, target, bg, ratio) {
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const c = mix(color, target, t);
    if (contrast(c, bg) >= ratio) return c;
  }
  return target;
}

// Site looks (user decisions 2026-11-30: sites must look different, 10
// looks, every page reuses the same section designs). A theme is a palette,
// heading font, radii, a background pattern and one design per section
// (`v`); the section designs live in variants.css under [data-<part>="…"],
// so each design is written once and shared by every theme that uses it.
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const SLAB = 'Rockwell, "Roboto Slab", "Zilla Slab", "DejaVu Serif", Georgia, serif';
const SANS_DISPLAY = '"Avenir Next", "Segoe UI Variable Display", "Segoe UI", ui-sans-serif, system-ui, -apple-system, Roboto, Arial, sans-serif';
const GROTESK = '"Helvetica Neue", Helvetica, Arial, "Nimbus Sans", "Liberation Sans", sans-serif';
const HUMANIST = '"Seravek", "Gill Sans Nova", "Gill Sans", "Ubuntu", "Trebuchet MS", "Segoe UI", sans-serif';
const CONDENSED = '"Barlow Condensed", "Roboto Condensed", "Arial Narrow", "Helvetica Neue Condensed", "Nimbus Sans Narrow", "Liberation Sans Narrow", sans-serif';
const ROUNDED = '"Nunito", "Varela Round", "Arial Rounded MT Bold", "Quicksand", ui-rounded, system-ui, sans-serif';
const CLASSIC = '"Baskerville", "Libre Baskerville", "Baskerville Old Face", "Hoefler Text", Garamond, "Times New Roman", serif';
const GEOMETRIC = '"Futura", "Century Gothic", "URW Gothic", "Avenir", "Trebuchet MS", sans-serif';
const BOOK = '"Charter", "Bitstream Charter", "Sitka Text", Cambria, Georgia, serif';

const lines = (deg, gap, a) => `repeating-linear-gradient(${deg}deg, transparent 0 ${gap}px, rgba(255, 255, 255, ${a}) ${gap}px ${gap + 2}px)`;
const linesOn = (deg, gap, rgb, a) => `repeating-linear-gradient(${deg}deg, transparent 0 ${gap}px, rgba(${rgb}, ${a}) ${gap}px ${gap + 2}px)`;
const dots = (rgb, a, size) => `radial-gradient(rgba(${rgb}, ${a}) 1px, transparent 1.6px) 0 0 / ${size}px ${size}px`;

// Which design each variant uses for each section part; position = variant
// number (first = variant-1 = the base design in site.css). Every other
// design is written once in variants.css or design/parts/<part>.css under
// [data-<part>="<design>"].
// Home-page sections: all 10 variants use a DIFFERENT design (user decision
// 2026-11-30, tested). Only the small global styles (page header on inner
// pages, eyebrow, heading style, card frame) may repeat.
export const DESIGNS = {
  //          variant-1  variant-2     variant-3   variant-4   variant-5    variant-6  variant-7    variant-8   variant-9    variant-10
  header:   ['light',   'rule',       'dark',     'paper',    'center',    'brand',   'float',     'split',    'tint',      'pills'],
  hero:     ['right',   'card',       'full',     'left',     'stacked',   'frame',   'card-left', 'light',    'full-left', 'split'],
  trust:    ['line',    'stack',      'dark',     'dashed',   'badges',    'ticker',  'pills',     'boxed',    'float',     'brand'],
  svc:      ['stack',   'horizontal', 'overlay',  'polaroid', 'tall',      'caption', 'circle',    'inset',    'minimal',   'offset'],
  steps:    ['line',    'boxed',      'outlined', 'grid',     'timeline',  'arrows',  'watermark', 'zigzag',   'stair',     'dark'],
  who:      ['left',    'right',      'dark',     'soft',     'banner',    'center',  'circle',    'brand',    'overlap',   'framed'],
  stats:    ['box',     'night',      'brand',    'open',     'split',     'cards',   'rings',     'leaders',  'tiles',     'underline'],
  expect:   ['list',    'split',      'dark',     'panel',    'icons',     'column',  'brand',     'ticks',    'bubbles',   'dashed'],
  gallery:  ['feature', 'even',       'strip',    'polaroid', 'scroll',    'mosaic',  'arch',      'split',    'masonry',   'film'],
  areas:    ['cards',   'list',       'compact',  'numbered', 'table',     'outline', 'tint',      'wide',     'rule',      'mini'],
  work:     ['bento',   'banner',     'dark',     'split',    'rows',      'quad',    'masonry',   'strip',    'timeline',  'overlap'],
  faq:      ['side',    'cards',      'rules',    'edge',     'grid',      'dark',    'tint',      'numbered', 'center',    'boxed'],
  closing:  ['dark',    'light',      'brand',    'inset',    'gradient',  'split',   'center',    'ticket',   'outline',   'bar'],
  footer:   ['base',    'center',     'big',      'cards',    'light',     'ruled',   'deep',      'split',    'brand',     'minimal'],
  // global styles (may repeat)
  pagehero: ['light',   'light',      'dark',     'left',     'tint',      'dark',    'tint',      'left',     'tint',      'dark'],
  eyebrow:  ['bar',     'pill',       'square',   'dots',     'plain',     'square',  'pill',      'bar',      'dots',      'plain'],
  heads:    ['left',    'center',     'left',     'underline', 'center',   'left',    'center',    'underline', 'left',     'left'],
  frame:    ['border',  'shadow',     'heavy',    'dashed',   'shadow',    'heavy',   'tinted',    'border',   'shadow',    'dashed'],
};
// The home-page section parts (each must differ on every variant).
export const HOME_PARTS = ['header', 'hero', 'trust', 'svc', 'steps', 'who', 'stats', 'expect', 'gallery', 'areas', 'work', 'faq', 'closing', 'footer'];
// Designs each part can take (first = base design).
export const PARTS = Object.fromEntries(Object.entries(DESIGNS).map(([part, list]) => [part, [...new Set(list)]]));

export const THEMES = {
  'variant-1': { // was "panel"
    label: 'Variant 1', brand: '#FF6B35', colour: 'orange', paper: '#F7F4EF', surface: '#FFFFFF', line: '#E4DFD7', lineStrong: '#CFC8BD',
    ink: '#14171C', ink2: '#3A4049', muted: '#5B626C', night: '#101318', night2: '#1A1F26', nightText: '#C9CED6', footer: '#0B0D11',
    fontDisplay: SANS_DISPLAY, headWeight: 800, headTracking: '-0.025em', headCase: 'none', radius: 12, radiusSm: 8, btnRadius: 8,
    motif: { dark: lines(180, 58, 0.045), tight: lines(180, 38, 0.05), light: linesOn(180, 58, '20, 23, 28', 0.035),
      stripe: 'repeating-linear-gradient(90deg, var(--brand) 0 36px, transparent 36px 44px)', frame: 'repeating-linear-gradient(180deg, var(--brand) 0 10px, transparent 10px 20px)' },
  },
  'variant-2': { // was "slate"
    label: 'Variant 2', brand: '#4F46E5', colour: 'indigo', paper: '#F3F5F8', surface: '#FFFFFF', line: '#E2E6EC', lineStrong: '#C9D0DA',
    ink: '#111827', ink2: '#374151', muted: '#566070', night: '#0F172A', night2: '#1E293B', nightText: '#CBD5E1', footer: '#0B1220',
    fontDisplay: SERIF, headWeight: 700, headTracking: '-0.015em', headCase: 'none', radius: 8, radiusSm: 6, btnRadius: 6,
    motif: { dark: dots('255, 255, 255', 0.08, 18), tight: dots('255, 255, 255', 0.08, 14), light: dots('15, 23, 42', 0.08, 18),
      stripe: 'linear-gradient(90deg, var(--brand), var(--brand))', frame: 'radial-gradient(var(--brand) 1.7px, transparent 2.2px) 0 0 / 12px 12px' },
  },
  'variant-3': { // was "bold"
    label: 'Variant 3', brand: '#FFC20E', colour: 'yellow', paper: '#F3F3F1', surface: '#FFFFFF', line: '#E2E2DF', lineStrong: '#C8C8C4',
    ink: '#0A0A0B', ink2: '#2F3034', muted: '#55575D', night: '#0A0A0B', night2: '#18181B', nightText: '#D4D4D8', footer: '#000000',
    fontDisplay: GROTESK, headWeight: 900, headTracking: '-0.035em', headCase: 'none', radius: 4, radiusSm: 4, btnRadius: 999,
    motif: { dark: lines(135, 22, 0.05), tight: lines(135, 16, 0.05), light: linesOn(135, 22, '10, 10, 11', 0.035),
      stripe: 'repeating-linear-gradient(135deg, var(--brand) 0 10px, var(--ink) 10px 20px)', frame: 'repeating-linear-gradient(135deg, var(--brand) 0 10px, transparent 10px 20px)' },
  },
  'variant-4': { // was "craft"
    label: 'Variant 4', brand: '#B0306A', colour: 'berry', paper: '#F3EEE5', surface: '#FFFDF8', line: '#E6DCCD', lineStrong: '#D2C4AE',
    ink: '#241D16', ink2: '#4A4036', muted: '#675A4C', night: '#241D16', night2: '#33291F', nightText: '#E4D9C8', footer: '#1A140E',
    fontDisplay: SLAB, headWeight: 700, headTracking: '-0.01em', headCase: 'none', radius: 18, radiusSm: 12, btnRadius: 12,
    motif: { dark: lines(90, 46, 0.05), tight: lines(90, 30, 0.05), light: linesOn(90, 46, '36, 29, 22', 0.04),
      stripe: 'radial-gradient(circle, var(--brand) 2.5px, transparent 3px) 0 50% / 14px 100% repeat-x', frame: 'repeating-linear-gradient(90deg, var(--brand) 0 8px, transparent 8px 16px)' },
  },
  'variant-5': { // was "harbor"
    label: 'Variant 5', brand: '#1F6FEB', colour: 'blue', paper: '#EEF3F7', surface: '#FFFFFF', line: '#DCE4EB', lineStrong: '#C3CFDA',
    ink: '#0E1B2A', ink2: '#33465A', muted: '#52657A', night: '#0E1B2A', night2: '#1B2C40', nightText: '#C8D6E5', footer: '#0A1522',
    fontDisplay: HUMANIST, headWeight: 700, headTracking: '-0.015em', headCase: 'none', radius: 10, radiusSm: 8, btnRadius: 10,
    motif: { dark: 'repeating-radial-gradient(circle at 0 100%, transparent 0 18px, rgba(255, 255, 255, 0.05) 18px 20px)', tight: 'repeating-radial-gradient(circle at 0 100%, transparent 0 12px, rgba(255, 255, 255, 0.05) 12px 14px)',
      light: 'repeating-radial-gradient(circle at 0 100%, transparent 0 18px, rgba(14, 27, 42, 0.045) 18px 20px)', stripe: 'repeating-linear-gradient(90deg, var(--brand) 0 18px, transparent 18px 26px)', frame: 'repeating-radial-gradient(circle at 0 0, var(--brand) 0 3px, transparent 3px 12px)' },
  },
  'variant-6': { // was "forge"
    label: 'Variant 6', brand: '#7C3AED', colour: 'violet', paper: '#EEEEEC', surface: '#FFFFFF', line: '#DADAD6', lineStrong: '#BDBDB8',
    ink: '#16181B', ink2: '#34383E', muted: '#565B63', night: '#1C1F24', night2: '#2A2F36', nightText: '#C9CDD3', footer: '#121417',
    fontDisplay: CONDENSED, headWeight: 800, headTracking: '0.005em', headCase: 'uppercase', radius: 2, radiusSm: 2, btnRadius: 2,
    motif: { dark: `${lines(45, 14, 0.04)}, ${lines(-45, 14, 0.04)}`, tight: `${lines(45, 10, 0.04)}, ${lines(-45, 10, 0.04)}`, light: `${linesOn(45, 14, '22, 24, 27', 0.03)}, ${linesOn(-45, 14, '22, 24, 27', 0.03)}`,
      stripe: 'repeating-linear-gradient(90deg, var(--brand) 0 8px, transparent 8px 12px)', frame: 'radial-gradient(var(--brand) 2.5px, transparent 3px) 0 0 / 16px 16px' },
  },
  'variant-7': { // was "meadow"
    label: 'Variant 7', brand: '#6E9A1E', colour: 'olive', paper: '#F1F5EE', surface: '#FFFFFF', line: '#DCE5D6', lineStrong: '#C2D1B9',
    ink: '#16241A', ink2: '#354638', muted: '#526456', night: '#1C3324', night2: '#284531', nightText: '#CFE0D2', footer: '#12241A',
    fontDisplay: ROUNDED, headWeight: 800, headTracking: '-0.01em', headCase: 'none', radius: 24, radiusSm: 16, btnRadius: 999,
    motif: { dark: 'radial-gradient(rgba(255, 255, 255, 0.07) 2px, transparent 2.5px) 0 0 / 26px 26px', tight: 'radial-gradient(rgba(255, 255, 255, 0.07) 2px, transparent 2.5px) 0 0 / 18px 18px',
      light: 'radial-gradient(rgba(22, 36, 26, 0.06) 2px, transparent 2.5px) 0 0 / 26px 26px', stripe: 'radial-gradient(circle, var(--brand) 3px, transparent 3.5px) 0 50% / 16px 100% repeat-x', frame: 'radial-gradient(var(--brand) 3px, transparent 3.5px) 0 0 / 18px 18px' },
  },
  'variant-8': { // was "brick"
    label: 'Variant 8', brand: '#C0262D', colour: 'red', paper: '#F6EFE8', surface: '#FFFBF7', line: '#EADDD0', lineStrong: '#D9C3AE',
    ink: '#2A1712', ink2: '#4E342A', muted: '#6B4F44', night: '#3A1A12', night2: '#4E2519', nightText: '#EED8CC', footer: '#26100B',
    fontDisplay: CLASSIC, headWeight: 700, headTracking: '-0.005em', headCase: 'none', radius: 6, radiusSm: 4, btnRadius: 4,
    motif: { dark: 'linear-gradient(rgba(255, 255, 255, 0.05) 2px, transparent 2px) 0 0 / 56px 28px, linear-gradient(90deg, rgba(255, 255, 255, 0.05) 2px, transparent 2px) 0 0 / 56px 56px',
      tight: 'linear-gradient(rgba(255, 255, 255, 0.05) 2px, transparent 2px) 0 0 / 40px 20px, linear-gradient(90deg, rgba(255, 255, 255, 0.05) 2px, transparent 2px) 0 0 / 40px 40px',
      light: 'linear-gradient(rgba(42, 23, 18, 0.045) 2px, transparent 2px) 0 0 / 56px 28px, linear-gradient(90deg, rgba(42, 23, 18, 0.045) 2px, transparent 2px) 0 0 / 56px 56px',
      stripe: 'repeating-linear-gradient(90deg, var(--brand) 0 28px, transparent 28px 32px)', frame: 'repeating-linear-gradient(0deg, var(--brand) 0 8px, transparent 8px 14px)' },
  },
  'variant-9': { // was "coastal"
    label: 'Variant 9', brand: '#0E9AA7', colour: 'teal', paper: '#F2F7F6', surface: '#FFFFFF', line: '#D8E6E3', lineStrong: '#BCD3CE',
    ink: '#0F2624', ink2: '#2E4A47', muted: '#4A6562', night: '#0F3B3A', night2: '#164A48', nightText: '#CFE6E3', footer: '#0A2A29',
    fontDisplay: GEOMETRIC, headWeight: 700, headTracking: '-0.01em', headCase: 'none', radius: 14, radiusSm: 10, btnRadius: 999,
    motif: { dark: lines(160, 26, 0.05), tight: lines(160, 18, 0.05), light: linesOn(160, 26, '15, 38, 36', 0.04),
      stripe: 'repeating-linear-gradient(90deg, var(--brand) 0 12px, transparent 12px 20px)', frame: 'repeating-linear-gradient(160deg, var(--brand) 0 6px, transparent 6px 14px)' },
  },
  'variant-10': { // was "timber"
    label: 'Variant 10', brand: '#2E7D4F', colour: 'forest', paper: '#F2F0EA', surface: '#FFFFFF', line: '#E0DCD0', lineStrong: '#C9C2B0',
    ink: '#1A2219', ink2: '#3A4438', muted: '#566052', night: '#1F2E22', night2: '#2B3D2E', nightText: '#D3DDCF', footer: '#152017',
    fontDisplay: BOOK, headWeight: 700, headTracking: '-0.01em', headCase: 'none', radius: 10, radiusSm: 8, btnRadius: 8,
    motif: { dark: lines(100, 34, 0.045), tight: lines(100, 24, 0.045), light: linesOn(100, 34, '26, 34, 25', 0.035),
      stripe: 'repeating-linear-gradient(115deg, var(--brand) 0 12px, transparent 12px 20px)', frame: 'repeating-linear-gradient(100deg, var(--brand) 0 6px, transparent 6px 14px)' },
  },
};
export const THEME_NAMES = Object.keys(THEMES);
export const DEFAULT_THEME = 'variant-1';

// The section designs a variant uses, one per part.
export function themeVariants(name) {
  const i = Math.max(0, THEME_NAMES.indexOf(THEMES[name] ? name : DEFAULT_THEME));
  return Object.fromEntries(Object.entries(DESIGNS).map(([part, list]) => [part, list[i]]));
}

// data-* attributes for <html>: the theme name + one per section part.
export function themeAttributes(name) {
  const v = themeVariants(name);
  return [`data-theme="${THEMES[name] ? name : DEFAULT_THEME}"`, ...Object.entries(v).map(([k, val]) => `data-${k}="${val}"`)].join(' ');
}

// Stable pick from the domain, unless the site's settings name a theme.
export function themeFor(domain, wanted) {
  if (wanted && THEMES[wanted]) return wanted;
  let h = 2166136261;
  for (const ch of String(domain)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return THEME_NAMES[h % THEME_NAMES.length];
}

// `brand` is only for tests (any colour must stay AA-safe); sites always use
// the variant's own colour.
export function themeTokens(themeName = DEFAULT_THEME, brandOverride) {
  const t = THEMES[themeName] || THEMES[DEFAULT_THEME];
  const brand = (/^#[0-9a-f]{6}$/i.test(brandOverride || '') ? brandOverride : t.brand).toUpperCase();
  const onBrand = contrast(brand, '#FFFFFF') >= contrast(brand, '#111418') ? '#FFFFFF' : '#111418';
  const lightBgs = [t.surface, t.paper, mix(brand, t.surface, 0.9), mix(brand, t.paper, 0.9)].sort((a, b) => lum(a) - lum(b));
  return {
    '--brand': brand,
    '--on-brand': onBrand,
    // Brand text is used on white, paper and the soft brand tint alike, so it
    // is darkened until it passes on the darkest of the three.
    '--brand-ink': until(brand, '#000000', lightBgs[0], 4.6),
    '--brand-ink-paper': until(brand, '#000000', lightBgs[0], 4.6),
    // On dark panels brand text also sits on night-2 and on 8 %-white pills,
    // so it is lightened until it passes on the lightest of those.
    '--brand-on-night': until(brand, '#FFFFFF', [t.night, t.night2, mix(t.night, '#FFFFFF', 0.1)].sort((a, b) => lum(b) - lum(a))[0], 4.6),
    '--brand-soft': mix(brand, t.surface, 0.9),
    '--brand-tint': mix(brand, t.surface, 0.78),
    '--brand-deep': mix(brand, '#000000', 0.55),
    '--paper': t.paper, '--surface': t.surface, '--line': t.line, '--line-strong': t.lineStrong,
    '--ink': t.ink, '--ink-2': t.ink2, '--muted': t.muted,
    '--night': t.night, '--night-2': t.night2, '--night-text': t.nightText, '--footer': t.footer,
    '--font-display': t.fontDisplay,
    '--head-weight': String(t.headWeight || 800), '--head-tracking': t.headTracking || '-0.02em', '--head-case': t.headCase || 'none',
    '--radius': `${t.radius}px`, '--radius-sm': `${t.radiusSm}px`, '--btn-radius': `${t.btnRadius}px`,
    '--motif-dark': t.motif.dark, '--motif-tight': t.motif.tight, '--motif-light': t.motif.light,
    '--stripe': t.motif.stripe, '--frame': t.motif.frame,
  };
}

export const tokensToCss = (tokens) => `:root{${Object.entries(tokens).map(([k, v]) => `${k}:${v}`).join(';')}}`;

// A small SVG favicon: brand tile with door-panel lines.
export function faviconSvg(tokens) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${tokens['--brand']}"/><path d="M14 26 32 14l18 12v24H14z" fill="${tokens['--on-brand']}" opacity=".95"/><g fill="${tokens['--brand']}"><rect x="19" y="30" width="26" height="3.5" rx="1"/><rect x="19" y="36.5" width="26" height="3.5" rx="1"/><rect x="19" y="43" width="26" height="3.5" rx="1"/></g></svg>`;
}
