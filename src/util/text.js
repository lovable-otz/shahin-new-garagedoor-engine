// Small text helpers shared across the engine.
export const slugify = (s) => String(s || '')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const titleCase = (slug) => String(slug || '').split('-')
  .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');

export const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Thousands separators without locale surprises.
export const formatNumber = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// Deterministic PRNG seeded from a string (used for the per-site section shuffle).
export function seededRandom(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cut text to max chars at the last sentence end, else the last whole word,
// never with an ellipsis (gaps G3, G9). Returns { text, cut }.
export function fitText(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return { text: t, cut: false };
  const head = t.slice(0, max + 1);
  const sentenceEnd = Math.max(...['. ', '! ', '? '].map((p) => head.lastIndexOf(p)));
  if (sentenceEnd >= Math.floor(max * 0.6)) return { text: head.slice(0, sentenceEnd + 1).trim(), cut: true };
  let cut = head.slice(0, head.lastIndexOf(' ')).trim();
  // Do not end on a dangling joiner or punctuation.
  cut = cut.replace(/[\s,;:–—|-]+$/, '').replace(/\s+(and|or|of|for|to|in|the|a|an|with|&)$/i, '').replace(/[\s,;:–—|-]+$/, '');
  return { text: cut, cut: true };
}
