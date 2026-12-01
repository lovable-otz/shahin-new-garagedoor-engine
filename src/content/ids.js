// Service ids, suburb slugs and the suburb × service split (spec §3.3).
import { ALIASES_LONGEST_FIRST, serviceByAlias, unknownService } from '../../config/services.js';
import { slugify, titleCase } from '../util/text.js';

const stripPrefix = (s, p) => (p && s.startsWith(p) ? s.slice(p.length) : s);
const stripSuffix = (s, p) => (p && s.endsWith(p) ? s.slice(0, -p.length) : s);

// Service id from a city-service file name: remove the city/state part,
// then match against the aliases (spec §3.3). custom_id is the cross-check.
export function serviceFromFile(f, ctx) {
  const { prefix, st } = ctx;
  let t = f.base;
  if (t.startsWith('p-')) {
    t = t.slice(2);
    const known = `${prefix}-${st}-`;
    t = t.startsWith(known) ? t.slice(known.length) : t.replace(/^.*?-[a-z]{2}-/, '');
  } else if (t.includes('-svc-')) {
    t = t.slice(t.indexOf('-svc-') + 5);
  }
  t = stripSuffix(t, `-${prefix}-${st}`);
  let svc = serviceByAlias(t);
  if (!svc) {
    const hit = ALIASES_LONGEST_FIRST.find((a) => t === a || t.startsWith(`${a}-`));
    if (hit) svc = serviceByAlias(hit);
  }
  if (!svc) {
    const cidTail = String(f.json.page?.custom_id || '').split('|').pop();
    if (serviceByAlias(cidTail)) svc = serviceByAlias(cidTail);
  }
  return svc || unknownService(t);
}

export function slugFromFile(f, marker) {
  const cid = String(f.json.page?.custom_id || '').split('|');
  if (cid.length >= 3 && cid[cid.length - 2] === marker) return cid[cid.length - 1];
  return f.fromName.slug || slugify(f.base);
}

/**
 * Suburb × service split. Order: custom_id; if its service part is not a
 * known alias (gap G10), the last segment of page.url; if the file has no
 * page block at all (gap G1), the file name tail matched against aliases and
 * accepted only when the rest is a known suburb slug.
 */
export function splitSubsvc(f, knownSuburbs, ctx) {
  const parts = String(f.json.page?.custom_id || '').split('|');
  if (parts.length === 4 && parts[1] === 'ss' && parts[2]) {
    const suburb = parts[2];
    const svc = serviceByAlias(parts[3]);
    if (svc) return { suburb, svc, via: 'custom_id' };
    const segs = String(f.json.page?.url || '').split('/').filter(Boolean);
    const last = serviceByAlias(segs[segs.length - 1] || '');
    if (last) return { suburb, svc: last, via: 'page.url (custom_id service part unknown: G10)' };
    return { suburb, svc: unknownService(parts[3]), via: 'custom_id (unknown service)' };
  }
  const segs = String(f.json.page?.url || '').split('/').filter(Boolean);
  if (segs.length >= 2) {
    const svc = serviceByAlias(segs[segs.length - 1]);
    const suburb = segs[segs.length - 2];
    if (svc && knownSuburbs.has(suburb)) return { suburb, svc, via: 'page.url' };
  }
  // G1: file has no page block.
  let tail = f.fromName.tail || '';
  if (!tail && f.base.includes('-ss-')) tail = f.base.slice(f.base.indexOf('-ss-') + 4);
  tail = stripPrefix(tail, `${ctx.prefix}-${ctx.st}-ss-`);
  for (const a of ALIASES_LONGEST_FIRST) {
    if (tail.endsWith(`-${a}`)) {
      const suburb = tail.slice(0, -(a.length + 1));
      if (knownSuburbs.has(suburb)) return { suburb, svc: serviceByAlias(a), via: 'file name (no page block: G1)' };
    }
  }
  return null;
}

// Display name for a suburb: "<Name>, ST" in schema_facts.areaServed, else a
// span of the title/h1 whose slug equals the suburb slug, else title case.
export function suburbName(slug, files) {
  for (const f of files) {
    const area = String(f.json.schema_facts?.areaServed || '');
    const m = area.match(/^([^,]+),\s*[A-Z]{2}$/);
    if (m && slugify(m[1]) === slug) return m[1].trim();
  }
  for (const f of files) {
    for (const text of [f.json.h1, f.json.title, f.json.meta]) {
      const words = String(text || '').split(/[\s,|:]+/).filter(Boolean);
      for (let n = 1; n <= 6; n++) {
        for (let i = 0; i + n <= words.length; i++) {
          const span = words.slice(i, i + n).join(' ').replace(/['’]s$/, '');
          if (slugify(span) === slug) return span;
        }
      }
    }
  }
  return titleCase(slug);
}
