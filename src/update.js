// Update ONE part of a locked site (user decision 2026-12-02): the site is
// built afresh in a temp folder with the current engine, then only the named
// sections (on every page, or only the --page pages) are copied into the
// locked site. Everything else stays byte-for-byte as it was:
//  - HTML: only the target section blocks are swapped (plus that part's
//    data-<part> design attribute on <html>, if the engine changed it).
//  - CSS: only rules whose selectors can match nothing but the target
//    sections are added/changed/removed in the site's own stylesheet; any other
//    engine CSS change is reported and NOT applied. The stylesheet gets a new
//    hashed name, so every page's <link> line points to it (cache busting).
//  - Photos the new section needs are copied in; nothing is deleted.
//  - Head, other sections, site.js, sitemap, robots, llms.txt: untouched.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildOne } from './build.js';
import { readLock, writeLock, driftFromLock, engineVersion } from './lock.js';

// Friendly section names → data-s names (section function names).
export const SECTION_ALIASES = {
  header: ['header'], footer: ['footer'], mobilebar: ['mobileBar'],
  hero: ['homeHero'], pagehero: ['pageHero', 'postHero'], trust: ['trustBar'],
  svc: ['servicesGrid'], services: ['servicesGrid'], steps: ['howItWorks'], how: ['howItWorks'],
  who: ['aboutHighlights'], stats: ['stats'], expect: ['whatToExpect'], gallery: ['gallery'],
  areas: ['areaCards'], work: ['aboutWork'], faq: ['faq'], closing: ['closingCta'], cta: ['closingCta'],
  blog: ['fromBlog'], reviews: ['reviews'], brands: ['brandsBar'], text: ['mainText'], about: ['aboutStory'],
  legal: ['legalDoc'], tiles: ['infoTiles'], guides: ['guidesForService'], contact: ['contactTop'], quote: ['quoteTop'],
  '404': ['notFound'],
};
// Section name → the <html data-…> attribute that picks its design.
const PART_ATTR = { header: 'header', footer: 'footer', hero: 'hero', pagehero: 'pagehero', trust: 'trust', svc: 'svc', services: 'svc', steps: 'steps', how: 'steps', who: 'who', stats: 'stats', expect: 'expect', gallery: 'gallery', areas: 'areas', work: 'work', faq: 'faq', closing: 'closing', cta: 'closing' };

// ---------- HTML: top-level blocks (body children, and <main>'s children) ----------
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea']);
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;

function elements(html, from, to) {
  const out = [];
  let depth = 0;
  let cur = null;
  TAG.lastIndex = from;
  for (let m = TAG.exec(html); m && m.index < to; m = TAG.exec(html)) {
    if (m[0].startsWith('<!--')) continue;
    const [all, close, rawName, , self] = m;
    const name = rawName.toLowerCase();
    if (!close) {
      if (RAW.has(name)) {
        const endTag = html.indexOf(`</${name}`, m.index + all.length);
        const stop = html.indexOf('>', endTag) + 1;
        if (depth === 0) out.push({ tag: name, start: m.index, end: stop, open: all });
        TAG.lastIndex = stop;
        continue;
      }
      if (VOID.has(name) || self) { if (depth === 0) out.push({ tag: name, start: m.index, end: m.index + all.length, open: all }); continue; }
      if (depth === 0) cur = { tag: name, start: m.index, open: all, innerStart: m.index + all.length };
      depth++;
    } else {
      depth--;
      if (depth === 0 && cur) { cur.innerEnd = m.index; cur.end = m.index + all.length; out.push(cur); cur = null; }
    }
  }
  return out;
}

// Blocks made outside the section functions, named by their class.
const BY_CLASS = { 'site-header': 'header', 'site-footer': 'footer', 'mobile-bar': 'mobileBar', trustbar: 'trustBar', 'legal-body': 'legalDoc', 'skip-link': 'skipLink' };
const DS = /\sdata-s="[^"]*"/g;
const attr = (open, a) => (open.match(new RegExp(`\\s${a}="([^"]*)"`)) || [])[1] ?? null;

export function blocks(html) {
  const b0 = html.indexOf('<body');
  const bodyStart = html.indexOf('>', b0) + 1;
  const bodyEnd = html.lastIndexOf('</body>');
  const out = [];
  for (const el of elements(html, bodyStart, bodyEnd)) {
    if (el.tag === 'main') out.push(...elements(html, el.innerStart, el.innerEnd));
    else out.push(el);
  }
  return out.map((el) => {
    const cls = attr(el.open, 'class') || '';
    const named = attr(el.open, 'data-s') || Object.entries(BY_CLASS).find(([c]) => cls.split(/\s+/).includes(c))?.[1] || null;
    return { ...el, cls, name: named, sig: `${el.tag}|${cls}` };
  });
}

// Old page blocks ↔ fresh page blocks. Every block that is not being updated
// must match its old self exactly (same tag + class); a named section being
// updated may differ in its tone class, or be new (added after the block
// before it). Anything else → null (the page is left as it was).
const baseSig = (b) => b.sig.replace(/(^|\s)tone-\S+/g, '');
export function alignBlocks(ob, nb, isTarget) {
  if (ob.length === nb.length && ob.every((b, i) => isTarget(nb[i]) || b.sig === nb[i].sig)) return nb.map((_, i) => ({ o: i, n: i }));
  const steps = [];
  let i = 0;
  for (let j = 0; j < nb.length; j++) {
    const o = ob[i];
    const n = nb[j];
    if (o && (o.sig === n.sig || (isTarget(n) && baseSig(o) === baseSig(n)))) { steps.push({ o: i++, n: j }); continue; }
    if (isTarget(n) && n.name && j > 0 && i > 0) { steps.push({ o: null, n: j, after: i - 1 }); continue; }
    return null;
  }
  return i === ob.length ? steps : null;
}

// Whole-page mode (--page with no --section): the blocks that stay (header,
// footer, phone bar, scripts) must match one for one; each run of sections
// between them is replaced by the fresh run as a whole, so the page's sections
// may be added, removed or reordered. A run that differs only by data-s names
// is kept as it is. null → the page is left as it was.
export function swapRuns(oldHtml, newHtml, ob, nb, isTarget) {
  const fixedO = ob.filter((b) => !isTarget(b));
  const fixedN = nb.filter((b) => !isTarget(b));
  if (fixedO.length !== fixedN.length || fixedO.some((b, i) => b.sig !== fixedN[i].sig)) return null;
  const gaps = (list) => { const g = [[]]; for (const b of list) { if (isTarget(b)) g[g.length - 1].push(b); else g.push([]); } return g; };
  const go = gaps(ob);
  const gn = gaps(nb);
  let html = oldHtml;
  let rest = oldHtml;
  const oldPieces = [];
  const newPieces = [];
  const names = [];
  for (let k = go.length - 1; k >= 0; k--) { // back to front: earlier offsets stay valid
    const a = go[k];
    const b = gn[k];
    if (!a.length && !b.length) continue;
    if (!a.length || !b.length) return null; // a run that appears or vanishes has nothing to anchor to
    const oPiece = oldHtml.slice(a[0].start, a[a.length - 1].end);
    const nPiece = newHtml.slice(b[0].start, b[b.length - 1].end);
    oldPieces.push(oPiece);
    newPieces.push(nPiece);
    rest = rest.slice(0, a[0].start) + rest.slice(a[a.length - 1].end);
    if (oPiece.replace(DS, '') === nPiece.replace(DS, '')) continue;
    html = html.slice(0, a[0].start) + nPiece + html.slice(a[a.length - 1].end);
    names.push(...b.map((x) => x.name || x.tag));
  }
  return { html, rest, oldPieces, newPieces, names };
}

// Classes (.x) and ids (#x) used in an HTML fragment.
function htmlTokens(html, set = new Set()) {
  for (const m of html.matchAll(/\sclass="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c) set.add(`.${c}`);
  for (const m of html.matchAll(/\sid="([^"]*)"/g)) set.add(`#${m[1]}`);
  return set;
}

// ---------- CSS: flat list of rules (inside @media etc.) with source offsets ----------
export function cssItems(text) {
  const items = [];
  const skip = (i, end) => { // past whitespace and comments
    for (;;) {
      while (i < end && /\s/.test(text[i])) i++;
      if (text.startsWith('/*', i)) { const k = text.indexOf('*/', i + 2); i = k < 0 ? end : k + 2; } else return i;
    }
  };
  const scan = (i, end, stopAt) => { // index of the first stopAt char at paren depth 0, skipping strings/comments
    let paren = 0;
    while (i < end) {
      const c = text[i];
      if (c === '/' && text[i + 1] === '*') { const k = text.indexOf('*/', i + 2); i = k < 0 ? end : k + 2; continue; }
      if (c === '"' || c === "'") { let k = i + 1; while (k < end && text[k] !== c) k += text[k] === '\\' ? 2 : 1; i = k + 1; continue; }
      if (c === '(' || c === '[') paren++;
      else if (c === ')' || c === ']') paren--;
      else if (paren <= 0 && stopAt.includes(c)) return i;
      i++;
    }
    return end;
  };
  const matchBrace = (i, end) => { // i = index after '{' → index after the matching '}'
    let depth = 1;
    while (i < end && depth) {
      const j = scan(i, end, '{}');
      if (j >= end) return end;
      depth += text[j] === '{' ? 1 : -1;
      i = j + 1;
    }
    return i;
  };
  const walk = (i, end, ctx, topEnd) => {
    for (i = skip(i, end); i < end; i = skip(i, end)) {
      const j = scan(i, end, '{;}');
      if (j >= end || text[j] === '}') break;
      const prelude = text.slice(i, j).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
      if (text[j] === ';') { items.push({ ctx, prelude, start: i, end: j + 1, topEnd: topEnd ?? j + 1, atomic: true }); i = j + 1; continue; }
      const k = matchBrace(j + 1, end);
      if (/^@(media|supports|container|layer)\b/i.test(prelude)) walk(j + 1, k - 1, [...ctx, prelude], topEnd ?? k);
      else items.push({ ctx, prelude, start: i, end: k, topEnd: topEnd ?? k, atomic: prelude.startsWith('@') });
      i = k;
    }
  };
  walk(0, text.length, [], null);
  const seen = new Map();
  for (const it of items) {
    const base = `${it.ctx.join(' ¦ ')} ¦¦ ${it.prelude}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    it.key = `${base} #${n}`;
    it.text = text.slice(it.start, it.end);
    it.norm = it.text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};:,>])\s*/g, '$1').trim();
  }
  return items;
}

const splitSelectors = (prelude) => {
  const out = [];
  let depth = 0, cur = '';
  for (const c of prelude) {
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += c;
  }
  return [...out, cur].map((s) => s.trim()).filter(Boolean);
};
const selectorTokens = (sel) => [...sel.replace(/"[^"]*"|'[^']*'/g, '""').replace(/:not\([^()]*\)/g, '').matchAll(/([.#])(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1] + m[2]);

// Apply the in-scope part of the old → new stylesheet change to the old text.
export function spliceCss(oldText, newText, inScope) {
  const oldItems = cssItems(oldText);
  const newItems = cssItems(newText);
  const oldBy = new Map(oldItems.map((it) => [it.key, it]));
  const newBy = new Map(newItems.map((it) => [it.key, it]));
  const edits = [];
  const applied = [];
  const skipped = [];
  let seq = 0;
  const note = (list, kind, it) => list.push(`${kind} ${it.ctx.length ? `${it.ctx.join(' ')} → ` : ''}${it.prelude.slice(0, 90)}`);
  let anchor = null;
  // Anchors that already got an insert AFTER their @media block: later inserts
  // for the same anchor must follow it there, not go back inside the block
  // (that would put a phone rule before the desktop rule it overrides).
  const outside = new Set();
  for (const n of newItems) {
    const o = oldBy.get(n.key);
    if (o) {
      if (o.norm !== n.norm) {
        if (inScope(n) && inScope(o)) { edits.push({ at: o.start, end: o.end, text: n.text, seq: seq++ }); note(applied, 'changed', n); } else note(skipped, 'changed', n);
      }
      anchor = n;
      continue;
    }
    if (!inScope(n)) { note(skipped, 'added', n); continue; }
    const a = anchor && oldBy.get(anchor.key);
    const sameCtx = a && a.ctx.join('\n') === n.ctx.join('\n');
    const wrapped = n.ctx.reduceRight((acc, p) => `${p} {\n${acc}\n}`, n.text);
    if (!a) edits.push({ at: 0, end: 0, text: `${n.ctx.length ? wrapped : n.text}\n`, seq: seq++ });
    else if (sameCtx && !outside.has(a.key)) edits.push({ at: a.end, end: a.end, text: `\n${n.text}`, seq: seq++ });
    else { edits.push({ at: a.topEnd, end: a.topEnd, text: `\n${wrapped}`, seq: seq++ }); outside.add(a.key); }
    note(applied, 'added', n);
  }
  for (const o of oldItems) {
    if (newBy.has(o.key)) continue;
    if (inScope(o)) { edits.push({ at: o.start, end: o.end, text: '', seq: seq++ }); note(applied, 'removed', o); } else note(skipped, 'removed', o);
  }
  // Inserts at one spot keep their order: apply back to front, later inserts first.
  edits.sort((x, y) => y.at - x.at || y.seq - x.seq);
  let text = oldText;
  for (const ed of edits) text = text.slice(0, ed.at) + ed.text + text.slice(ed.end);
  // Verify: in-scope rules now read as in the new CSS, every other rule as before.
  const res = cssItems(text);
  const seqOf = (list, want) => list.filter((it) => want(it)).map((it) => `${it.key}=${it.norm}`).join('\n');
  const touched = new Set([...newItems, ...oldItems].filter((it) => inScope(it) && (oldBy.get(it.key)?.norm !== newBy.get(it.key)?.norm)).map((it) => it.key));
  const ok = seqOf(res, (it) => !touched.has(it.key)) === seqOf(oldItems, (it) => !touched.has(it.key))
    && seqOf(res, (it) => touched.has(it.key)) === seqOf(newItems, (it) => touched.has(it.key));
  return { text, applied, skipped, ok };
}

// ---------- the update ----------
const pageFile = (u) => {
  if (u.endsWith('.html')) return u.replace(/^\//, '');
  const clean = `/${u.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
  return clean === '/' ? 'index.html' : `${clean.slice(1)}index.html`;
};
const htmlFiles = (dir) => {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'assets') walk(p); } else if (e.name.endsWith('.html')) out.push(path.relative(dir, p).split(path.sep).join('/')); } };
  walk(dir);
  return out.sort();
};
const cssHref = (html) => (html.match(/<link rel="stylesheet" href="\/(assets\/site\.[\w]+\.css)">/) || [])[1];
const jsHref = (html) => (html.match(/<script src="\/(assets\/site\.[\w]+\.js)"/) || [])[1];

export function updateOne({ domain, outRoot, sections = [], pages = [], dryRun = false, log = console.log }) {
  const lock = readLock(outRoot, domain);
  if (!lock) throw new Error(`${domain} has no lock in ${outRoot}: it was never built there (build it first) or it is not locked yet (node src/cli.js lock ${domain})`);
  if (!sections.length && !pages.length) throw new Error('say what to update: --section <name>[,<name>] and/or --page /url/[,/url/]');
  const siteDir = path.join(outRoot, domain);
  const drift = driftFromLock(outRoot, domain, lock);
  if (drift.length) log(`  note: ${drift.length} file(s) differ from the lock (changed outside the engine): ${drift.slice(0, 4).join(', ')}${drift.length > 4 ? ', …' : ''}`);

  // 1. Fresh build with the current engine, same theme, in a temp folder.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-update-'));
  try {
    const { report } = buildOne({ domain, contentDir: lock.contentDir || undefined, outRoot: tmp, quiet: true, images: lock.images !== false, theme: lock.theme });
    if (!report.qa.passed) throw new Error(`the current engine's build of ${domain} fails QA (${report.qa.failures.length} failures); nothing was changed`);
    const freshDir = path.join(tmp, domain);

    // 2. Which pages and which sections.
    const allPages = htmlFiles(siteDir);
    const scopePages = pages.length ? pages.map(pageFile) : allPages;
    for (const f of scopePages) if (!allPages.includes(f)) throw new Error(`page ${f} is not in the locked site`);
    const wanted = sections.map((s) => s.trim()).filter(Boolean);
    const found = new Set();
    for (const f of scopePages) if (fs.existsSync(path.join(freshDir, f))) for (const b of blocks(fs.readFileSync(path.join(freshDir, f), 'utf8'))) if (b.name) found.add(b.name);
    const targets = new Set();
    for (const w of wanted) {
      const names = SECTION_ALIASES[w.toLowerCase()] || [...found].filter((n) => n.toLowerCase() === w.toLowerCase());
      const hit = names.filter((n) => found.has(n));
      if (!hit.length) throw new Error(`no section "${w}" on ${pages.length ? 'those pages' : 'this site'}. Sections there: ${[...found].sort().join(', ')}`);
      hit.forEach((n) => targets.add(n));
    }
    const wholePage = !wanted.length; // --page only: every section of the page except the shared header/footer
    const isTarget = (b) => (wholePage ? b.name !== 'header' && b.name !== 'footer' && b.name !== 'mobileBar' && b.tag !== 'script' : targets.has(b.name));
    const partAttrs = wanted.map((w) => PART_ATTR[w.toLowerCase()]).filter(Boolean);

    // 3. Swap the target blocks page by page (structure must match block for block).
    const out = new Map(); // file → new html
    const insideTokens = new Set();
    const outsideTokens = new Set();
    const counts = {};
    const problems = [];
    const changedPages = new Set();
    const assetsNeeded = new Set();
    for (const f of allPages) {
      const oldHtml = fs.readFileSync(path.join(siteDir, f), 'utf8');
      if (!scopePages.includes(f) || !fs.existsSync(path.join(freshDir, f))) { htmlTokens(oldHtml, outsideTokens); continue; }
      const newHtml = fs.readFileSync(path.join(freshDir, f), 'utf8');
      const ob = blocks(oldHtml);
      const nb = blocks(newHtml);
      if (wholePage) { // --page only: the page's sections may be added, removed or reordered
        const r = swapRuns(oldHtml, newHtml, ob, nb, isTarget);
        if (!r) { problems.push(`${f}: the page's header, footer or scripts differ in the engine, so it was left as it was`); htmlTokens(oldHtml, outsideTokens); continue; }
        for (const piece of [...r.oldPieces, ...r.newPieces]) htmlTokens(piece, insideTokens);
        htmlTokens(r.rest, outsideTokens);
        if (r.html !== oldHtml) {
          out.set(f, r.html);
          changedPages.add(f);
          for (const n of r.names) counts[n] = (counts[n] || 0) + 1;
          for (const p of r.newPieces) for (const m of p.matchAll(/\/(assets\/[^"'\s,)]+)/g)) assetsNeeded.add(m[1]);
        }
        continue;
      }
      const steps = alignBlocks(ob, nb, isTarget);
      if (!steps) {
        if (nb.some(isTarget)) problems.push(`${f}: the page's sections changed order or number outside the named sections, so it was left as it was`);
        htmlTokens(oldHtml, outsideTokens);
        continue;
      }
      let html = oldHtml;
      // outside-of-target tokens: whatever stays as it is
      let rest = oldHtml;
      for (let k = steps.length - 1; k >= 0; k--) { // back to front: earlier offsets stay valid
        const { o, n } = steps[k];
        if (!isTarget(nb[n])) continue;
        const name = nb[n].name || `#${n}`;
        if (o === null) { // a named section the engine now adds: inserted after the block before it
          const piece = newHtml.slice(nb[n - 1].end, nb[n].end); // with the gap before it
          htmlTokens(piece, insideTokens);
          const at = ob[steps[k].after].end;
          html = html.slice(0, at) + piece + html.slice(at);
          changedPages.add(f);
          counts[`${name} (added)`] = (counts[`${name} (added)`] || 0) + 1;
          for (const m of piece.matchAll(/\/(assets\/[^"'\s,)]+)/g)) assetsNeeded.add(m[1]);
          continue;
        }
        const piece = newHtml.slice(nb[n].start, nb[n].end);
        htmlTokens(piece, insideTokens);
        htmlTokens(oldHtml.slice(ob[o].start, ob[o].end), insideTokens);
        rest = rest.slice(0, ob[o].start) + rest.slice(ob[o].end);
        // A block that differs only by its data-s name (sites built before names existed) is left as it is.
        if (piece.replace(DS, '') !== oldHtml.slice(ob[o].start, ob[o].end).replace(DS, '')) {
          html = html.slice(0, ob[o].start) + piece + html.slice(ob[o].end);
          changedPages.add(f);
          counts[name] = (counts[name] || 0) + 1;
          for (const m of piece.matchAll(/\/(assets\/[^"'\s,)]+)/g)) assetsNeeded.add(m[1]);
        }
      }
      htmlTokens(rest, outsideTokens);
      // the part's design attribute on <html>
      for (const a of partAttrs) {
        const nv = (newHtml.match(new RegExp(`<html[^>]*\\sdata-${a}="([^"]*)"`)) || [])[1];
        const ov = (html.match(new RegExp(`<html[^>]*\\sdata-${a}="([^"]*)"`)) || [])[1];
        if (nv && ov && nv !== ov) { html = html.replace(new RegExp(`(<html[^>]*\\sdata-${a}=")[^"]*"`), `$1${nv}"`); counts[`data-${a}`] = (counts[`data-${a}`] || 0) + 1; }
      }
      if (html !== oldHtml) out.set(f, html);
    }
    const insideOnly = new Set([...insideTokens].filter((t) => !outsideTokens.has(t)));

    // 4. Stylesheet: only rules that can match nothing outside the target sections.
    const oldHome = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
    const oldCssRel = cssHref(oldHome);
    const newCssRel = cssHref(fs.readFileSync(path.join(freshDir, 'index.html'), 'utf8'));
    const oldCss = fs.readFileSync(path.join(siteDir, oldCssRel), 'utf8');
    const newCss = fs.readFileSync(path.join(freshDir, newCssRel), 'utf8');
    let css = { applied: [], skipped: [], text: oldCss, ok: true };
    if (oldCss !== newCss) {
      const inScope = (it) => !it.atomic && splitSelectors(it.prelude).every((sel) => selectorTokens(sel).some((t) => insideOnly.has(t)));
      css = spliceCss(oldCss, newCss, inScope);
      if (!css.ok) throw new Error('the stylesheet change could not be applied cleanly (rule order); nothing was changed');
    }
    let cssRel = oldCssRel;
    if (css.text !== oldCss) {
      cssRel = `assets/site.${crypto.createHash('sha1').update(css.text).digest('hex').slice(0, 10)}.css`;
      for (const f of allPages) {
        const h = out.get(f) ?? fs.readFileSync(path.join(siteDir, f), 'utf8');
        out.set(f, h.replace(`href="/${oldCssRel}"`, `href="/${cssRel}"`));
      }
    }
    const oldJs = jsHref(oldHome);
    const jsNote = fs.readFileSync(path.join(siteDir, oldJs), 'utf8') !== fs.readFileSync(path.join(freshDir, jsHref(fs.readFileSync(path.join(freshDir, 'index.html'), 'utf8'))), 'utf8');
    const assets = [...assetsNeeded].filter((a) => !fs.existsSync(path.join(siteDir, a)) && fs.existsSync(path.join(freshDir, a)));

    // 5. Write (unless --dry-run) and re-lock.
    const summary = {
      domain, theme: lock.theme, dryRun,
      sections: counts, pages: [...changedPages],
      css: { applied: css.applied, skipped: css.skipped, file: cssRel !== oldCssRel ? cssRel : null },
      assets, problems, jsSkipped: jsNote,
      files: out.size + assets.length + (cssRel !== oldCssRel ? 2 : 0),
    };
    if (!dryRun && (out.size || assets.length)) {
      for (const [f, html] of out) fs.writeFileSync(path.join(siteDir, f), html);
      if (cssRel !== oldCssRel) { fs.writeFileSync(path.join(siteDir, cssRel), css.text); fs.rmSync(path.join(siteDir, oldCssRel)); }
      for (const a of assets) { fs.mkdirSync(path.dirname(path.join(siteDir, a)), { recursive: true }); fs.copyFileSync(path.join(freshDir, a), path.join(siteDir, a)); }
      const { files, domain: _d, ...info } = lock;
      writeLock(outRoot, domain, { ...info, updates: [...(lock.updates || []), { at: new Date().toISOString(), engine: engineVersion(), sections: wanted, pages, changed: Object.keys(counts).length ? counts : null, cssRules: css.applied.length, files: summary.files }] });
    }
    return summary;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
