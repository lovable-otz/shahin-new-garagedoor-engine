// Spec §3.6: title (60 max, no "…"), description (158 max), overrides.
import { fitText, escapeRegex } from '../util/text.js';

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 158;

// "Garage Door Pros" from "Acworth Garage Door Pros" (gap G2).
export function brandShort(business) {
  const name = business.name.trim();
  const city = business.city.trim();
  return name.toLowerCase().startsWith(city.toLowerCase() + ' ') ? name.slice(city.length + 1) : name;
}

// Gap G11: the <page> part of a content title is the title without its
// brand segment(s). Brand segments are the business name, or a short
// "<words> Pros|Co|Company" tag ("Acworth Pros").
export function pagePart(title, business) {
  let t = String(title || '').trim();
  const name = business.name.trim();
  t = t.replace(new RegExp(`^${escapeRegex(name)}\\s*[:|–—-]\\s*`, 'i'), '');
  // Brand tags: the business name, the name without "Garage Door"
  // ("Acworth Pros"), or the name without the city ("Garage Door Pros").
  const tags = new Set([name, name.replace(/\s+Garage\s+Door\s+/i, ' '), brandShort(business)].map((x) => x.toLowerCase().trim()));
  // A trailing " - <brand>" / " — <brand>" is a brand separator too.
  for (const tag of tags) {
    const m = t.match(new RegExp(`\\s+[-–—]\\s+${escapeRegex(tag)}$`, 'i'));
    if (m && tag) t = t.slice(0, m.index);
  }
  const parts = t.split(/\s+\|\s+/);
  const isBrand = (seg) => !seg.trim() || tags.has(seg.trim().toLowerCase());
  const kept = parts.filter((p) => !isBrand(p));
  return (kept.length ? kept.join(' | ') : parts.sort((a, b) => b.length - a.length)[0] || t).trim();
}

// The spec's fitting order, then gap G3 (cut at a whole word).
export function fitTitle(page, business) {
  const tries = [`${page} | ${business.name}`, `${page} | ${brandShort(business)}`, page];
  for (const t of tries) if (t.length <= TITLE_MAX) return { text: t, cut: false };
  // Gap G3: prefer dropping a trailing " | tag" / " - tag" / ": tag" whole,
  // then cut at the last whole word. Never an ellipsis.
  for (const sep of [' | ', ' - ', ' – ', ': ']) {
    let head = page;
    while (head.includes(sep) && head.length > TITLE_MAX) head = head.slice(0, head.lastIndexOf(sep)).trim();
    if (head !== page && head.length <= TITLE_MAX && head.length >= TITLE_MAX * 0.5) {
      for (const t of [`${head} | ${business.name}`, `${head} | ${brandShort(business)}`, head]) if (t.length <= TITLE_MAX) return { text: t, cut: true };
    }
  }
  return fitText(page, TITLE_MAX);
}

export function fitDescription(text) {
  return fitText(text, DESCRIPTION_MAX);
}
