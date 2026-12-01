// In-memory text fixes (spec §3.4.1, §3.4.5, §3.4.6). The content files
// themselves are never written.
import { escapeRegex } from '../util/text.js';

// Literal "\n" sequences left in some exports become real line breaks.
export function normalizeBreaks(s) {
  return typeof s === 'string' ? s.replace(/\\n/g, '\n') : s;
}

// §3.4.1: a bare digit string equal to the business phone becomes the
// display format. Nothing else is touched. Markdown tel: links in the content
// keep working: one to the real number gets the canonical href, one to any
// other number loses its link (no number but the real one is ever linked).
export function formatPhoneDigits(s, phone) {
  if (typeof s !== 'string') return { text: s, count: 0 };
  let count = 0;
  const links = [];
  let text = s.replace(/\[([^\]]*)\]\(tel:([^)]*)\)/gi, (all, label, target) => {
    const digits = target.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    const real = phone && digits === phone.digits;
    links.push(real ? { label, href: phone.href } : { label, href: null });
    count++;
    return `\u0001${links.length - 1}\u0001`;
  });
  if (phone) {
    const re = new RegExp(`(?<![\\d-])(?:\\+?1)?${phone.digits}(?![\\d-])`, 'g');
    const fix = (t) => t.replace(re, () => { count++; return phone.display; });
    text = fix(text);
    for (const l of links) l.label = fix(l.label);
  }
  text = text.replace(/\u0001(\d+)\u0001/g, (_, i) => (links[i].href ? `[${links[i].label}](${links[i].href})` : links[i].label));
  return { text, count };
}

// Gap G15: some exports leak the writer's internal fact codes ("(F7)",
// "per F1", "- F2 confirms it:"). Remove the forms that carry no meaning of
// their own; codes woven into a sentence are left alone and reported.
const FCODE = 'F\\d{1,2}';
const FLIST = `${FCODE}(?:\\s*(?:,|/|and|&)\\s*${FCODE})*`;
const FACT_RULES = [
  [new RegExp(`\\s*\\(${FLIST}\\)`, 'g'), ''],                               // "(F1)", "(F1, F6)"
  [new RegExp(`\\s*\\(${FCODE}\\b[^()]*\\)`, 'g'), ''],                          // "(F3: mild temperate)", "(F7 covers …)"
  [new RegExp(`,?\\s+(?:per|under|from)\\s+${FLIST}(?=[).,;:])`, 'g'), ''],      // "(median 1989 per F1)"
  [new RegExp(`,\\s*${FLIST}(?=\\))`, 'g'), ''],                                  // "(… is 1972, F1)"
  [new RegExp(`\\s*[-–—]\\s*${FCODE}\\s+confirms(?: it| this| that)?:`, 'g'), ':'], // "- F2 confirms it:"
];
export function stripFactCodes(s) {
  if (typeof s !== 'string' || !/\bF\d/.test(s)) return { text: s, count: 0, left: 0 };
  let count = 0;
  let text = s;
  for (const [re, to] of FACT_RULES) text = text.replace(re, () => { count++; return to; });
  const left = (text.match(new RegExp(`\\b${FCODE}\\b`, 'g')) || []).length;
  return { text, count, left };
}

const MD_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

// §3.4.5: rewrite every internal markdown link through the resolver.
export function rewriteLinks(md, resolve) {
  const changes = [];
  const text = md.replace(MD_LINK, (all, label, href) => {
    if (/^(https?:|mailto:|tel:|#)/i.test(href)) return all;
    const to = resolve(href);
    if (to !== href) changes.push({ from: href, to });
    return `[${label}](${to})`;
  });
  return { text, changes };
}

const JOINERS = [', and ', ', or ', ' and ', ' or ', ', ', ' & '];
const endsWithJoiner = (s) => JOINERS.find((j) => s.endsWith(j)) || '';
const startsWithJoiner = (s) => JOINERS.find((j) => s.startsWith(j)) || '';
const looksLikeListItem = (s) => /^[A-Z][\w'’.-]*(?:\s+(?:[A-Z][\w'’.-]*|de|del|la|le|of|on|upon))*(?:\s*\([^)]*\))?$/.test(s.trim());

/**
 * §3.4.6 + gap G4: remove a place name from text, list-aware.
 * "A, N and B" → "A and B"; "A, B and N" → "A and B"; "N, A" → "A".
 * A name that is not part of a list takes its sentence with it (a sentence
 * without its subject would not read). Bullet lines naming it are removed.
 * Returns { text, edits[] }.
 */
export function removeName(md, name) {
  const edits = [];
  if (!name || !md || !md.includes(name)) return { text: md, edits };
  // The name, optionally linked, optionally possessive, optionally followed by a parenthetical.
  const core = `(?:\\[${escapeRegex(name)}\\]\\([^)]*\\)|\\*\\*${escapeRegex(name)}\\*\\*|${escapeRegex(name)})(?:['’]s)?(?:\\s*\\([^)]*\\))?`;
  const re = new RegExp(`(?<![\\w-])${core}(?![\\w-])`);

  const lines = md.split('\n');
  const out = [];
  for (const line of lines) {
    if (!re.test(line)) { out.push(line); continue; }
    if (/^\s*([-*]|\d+[.)])\s/.test(line) && !/,/.test(line.replace(/^\s*([-*]|\d+[.)])\s/, ''))) {
      edits.push({ rule: 'remove-suburb-name', detail: `removed list line "${line.trim()}"` });
      continue;
    }
    // Work sentence by sentence.
    const sentences = line.split(/(?<=[.!?])\s+(?=[A-Z*[(“"])/);
    const kept = [];
    for (let sentence of sentences) {
      let guard = 0;
      while (re.test(sentence) && guard++ < 20) {
        const m = sentence.match(re);
        const i = m.index;
        const j = i + m[0].length;
        const L = sentence.slice(0, i);
        const R = sentence.slice(j);
        const lj = endsWithJoiner(L);
        const rj = startsWithJoiner(R);
        let next = null;
        if (rj === ', ') {
          next = L + R.slice(2); // non-final list item
        } else if (rj && rj !== ', ') {
          // second-to-last item: "A, N and B" → "A and B"
          next = lj === ', ' ? L.slice(0, -2) + ' ' + rj.replace(/^,\s*/, '').trim() + ' ' + R.slice(rj.length) : L + R.slice(rj.length);
          if (lj === ', ') next = next.replace(/\s{2,}/g, ' ');
        } else if (lj && lj !== ', ') {
          // last item: "A, B and N" → "A and B"
          let head = L.slice(0, -lj.length);
          const comma = head.lastIndexOf(', ');
          if (comma !== -1 && looksLikeListItem(head.slice(comma + 2))) {
            head = head.slice(0, comma) + (lj.includes('or') ? ' or ' : ' and ') + head.slice(comma + 2);
          }
          next = head + R;
        } else if (lj === ', ') {
          next = L.slice(0, -2) + R;
        }
        if (next === null) break;
        edits.push({ rule: 'remove-suburb-name', detail: `"${m[0]}" removed from a list` });
        sentence = next;
      }
      if (re.test(sentence)) {
        edits.push({ rule: 'remove-suburb-name', detail: `sentence dropped: "${sentence.slice(0, 90)}${sentence.length > 90 ? '…' : ''}"` });
        continue;
      }
      kept.push(sentence);
    }
    const joined = kept.join(' ').trim();
    if (joined) out.push(joined);
  }
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), edits };
}

// Contextual internal links (spec §6.2 for blog posts; extended to every
// content page by user decision 2026-11-30). `targets` = [{ url, patterns:
// [regex source…], caseSensitive }]. Per page: each URL at most once, never
// a URL in `skip` (the page itself, URLs the text already links to), at most
// `perSection` new links per section and `perPage` in total; never inside an
// existing link. Earliest match wins; on a tie the longer phrase wins.
export function addContextLinks(sections, targets, { skip = new Set(), perSection = 3, perPage = 8 } = {}) {
  const used = new Set(skip);
  let total = 0;
  const added = [];
  const out = sections.map((sec) => {
    let body = sec.body;
    for (const m of body.matchAll(MD_LINK)) used.add(m[2]);
    if (total >= perPage) return sec;
    const masked = body.replace(MD_LINK, (all) => '\u0000'.repeat(all.length));
    const cands = [];
    for (const t of targets) {
      if (used.has(t.url)) continue;
      let best = null;
      for (const p of t.patterns) {
        const re = new RegExp(`(?<![\\w\\u0000-])(${p})(?![\\w\\u0000-])`, t.caseSensitive ? '' : 'i');
        const m = masked.match(re);
        if (m && (!best || m.index < best.start || (m.index === best.start && m[1].length > best.end - best.start))) best = { start: m.index, end: m.index + m[1].length, t };
      }
      if (best) cands.push(best);
    }
    cands.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const picked = [];
    for (const c of cands) {
      if (picked.length >= perSection || total + picked.length >= perPage) break;
      if (used.has(c.t.url) || picked.some((p) => c.start < p.end && p.start < c.end) || picked.some((p) => p.t.url === c.t.url)) continue;
      picked.push(c);
    }
    for (const c of [...picked].sort((a, b) => b.start - a.start)) {
      body = `${body.slice(0, c.start)}[${body.slice(c.start, c.end)}](${c.t.url})${body.slice(c.end)}`;
    }
    for (const c of picked) { used.add(c.t.url); added.push({ url: c.t.url, anchor: masked.slice(c.start, c.end) }); }
    total += picked.length;
    return { ...sec, body };
  });
  return { sections: out, added };
}
