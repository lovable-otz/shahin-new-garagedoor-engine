// Automated look-check of built pages in headless Chrome (dev tool).
//   node scripts/audit.mjs [--ports 8141-8145] [--widths 375,1280] [--pages /,/about/] [--out report.json]
// For every port × page × width it reports:
//  - overflow:  the page scrolls sideways (scrollWidth > innerWidth)
//  - contrast:  visible text below WCAG AA against what is really painted
//               behind it (found with elementsFromPoint; text over a photo is
//               skipped, since its background can't be measured)
//  - covered:   text with some other element painted on top of it (overlap)
//  - images:    <img> that failed to load
// The viewport is made as tall as the page so every element can be probed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = { ports: '8141-8145', widths: '375,1280', pages: '' };
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
const [p0, p1] = opt.ports.split('-').map(Number);
const ports = Array.from({ length: (p1 || p0) - p0 + 1 }, (_, i) => p0 + i);
const widths = opt.widths.split(',').map(Number);
const PAGES = opt.pages ? opt.pages.split(',') : [
  '/', '/garage-door-service/', '/acworth/', '/austell/', '/austell/garage-door-repair/', '/service-areas/',
  '/contact/', '/request-a-quote/', '/blog/', '/blog/noises-that-mean-something/', '/about/', '/faq/',
  '/privacy/', '/garage-doors/', '/no-such-page/',
];

const port = 9300 + Math.floor(Math.random() * 2500);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-audit-'));
const chrome = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const quit = (code) => { try { chrome.kill('SIGKILL'); } catch {} setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }, 300); };

const PROBE = `(() => {
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const v = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const hidden = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0 || s.clip === 'rect(0px, 0px, 0px, 0px)' || (s.position === 'absolute' && e.offsetWidth <= 1 && e.offsetHeight <= 1)) return true; } return false; };
  const label = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const out = { contrast: [], covered: [], images: [] };
  const seen = new Set();
  const walker = document.createTreeWalker(document.querySelector('main') ? document.body : document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent.replace(/\\s+/g, ' ').trim();
    if (text.length < 2) continue;
    const el = n.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE', 'OPTION'].includes(el.tagName) || el.closest('svg, iframe, dialog:not([open]), details:not([open]) > :not(summary)')) continue;
    if (seen.has(el)) continue;
    seen.add(el);
    const range = document.createRange(); range.selectNodeContents(n);
    const r = [...range.getClientRects()].find((x) => x.width > 2 && x.height > 2);
    if (!r || hidden(el)) continue;
    const x = Math.min(r.left + Math.min(r.width / 2, 12), innerWidth - 1), y = r.top + r.height / 2;
    if (x < 0 || y < 0) continue;
    // Skip text scrolled out of view inside a clipping box (sideways scrollers).
    let clippedAway = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (/(hidden|auto|scroll|clip)/.test(getComputedStyle(a).overflowX)) { const b = a.getBoundingClientRect(); if (x < b.left || x > b.right || y < b.top || y > b.bottom) { clippedAway = true; break; } }
    }
    if (clippedAway) continue;
    // Outlined text (transparent fill + stroke) is checked by eye, not here.
    if (parseFloat(getComputedStyle(el).webkitTextStrokeWidth) > 0) continue;
    const stack = document.elementsFromPoint(x, y);
    const at = stack.findIndex((e) => e === el || el.contains(e) || e.contains(el));
    if (at < 0) continue;
    const top = stack[0];
    const pos = getComputedStyle(top).position;
    const ts = getComputedStyle(top);
    const paints = ['IMG', 'VIDEO', 'IFRAME', 'svg'].includes(top.tagName) || (parse(ts.backgroundColor) || [0, 0, 0, 0])[3] > 0.1 || ts.backgroundImage !== 'none';
    if (paints && !top.closest('iframe') && !(top.tagName === 'IFRAME' && el.matches('.form-loading')) && !(top === el || el.contains(top) || top.contains(el)) && !['fixed', 'sticky'].includes(pos) && !top.closest('.mobile-bar, .site-header'))
      out.covered.push({ text: text.slice(0, 60), el: label(el), by: label(top) });
    // background: first painted thing under the text
    let bg = null, photo = false, layers = [];
    for (const e of stack.slice(at)) {
      if (['IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'IFRAME'].includes(e.tagName)) { photo = true; break; }
      const s = getComputedStyle(e);
      // A photo, or a gradient with no solid colour under it, can't be measured.
      if (s.backgroundImage !== 'none') {
        const c = parse(s.backgroundColor);
        if (/url\\(/.test(s.backgroundImage) || !c || c[3] < 1) { photo = true; break; }
      }
      const c = parse(s.backgroundColor);
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) { bg = c; break; } }
    }
    if (photo) continue;
    let base = bg || [255, 255, 255, 1];
    for (let i = layers.length - (bg ? 2 : 1); i >= 0; i--) base = over(layers[i], base);
    const s = getComputedStyle(el);
    let fg = parse(s.color); if (!fg) continue;
    if (fg[3] < 1) fg = over(fg, base);
    const size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    const cr = ratio(fg, base);
    if (cr < need - 0.05) out.contrast.push({ text: text.slice(0, 60), el: label(el), ratio: Math.round(cr * 100) / 100, need, fg: s.color, bg: 'rgb(' + base.slice(0, 3).map(Math.round).join(',') + ')' });
  }
  for (const img of document.images) if (img.complete && img.naturalWidth === 0 && !hidden(img)) out.images.push(img.getAttribute('src'));
  out.overflow = document.documentElement.scrollWidth > innerWidth ? document.documentElement.scrollWidth - innerWidth : 0;
  return out;
})()`;

async function socket() {
  for (let i = 0; i < 150; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find((t) => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('chrome did not start');
}

try {
  const ws = new WebSocket(await socket());
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map(); const waiters = [];
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { const { res, rej } = pending.get(d.id); pending.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result); }
    else if (d.method) for (const w of waiters.filter((x) => x.m === d.method)) { waiters.splice(waiters.indexOf(w), 1); w.r(); }
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const run = async (expression) => { const o = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (o.exceptionDetails) throw new Error(o.exceptionDetails.exception?.description || o.exceptionDetails.text); return o.result.value; };
  await send('Page.enable');
  const results = [];
  for (const p of ports) for (const w of widths) for (const page of PAGES) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 600 });
    const loaded = new Promise((r) => waiters.push({ m: 'Page.loadEventFired', r }));
    await send('Page.navigate', { url: `http://localhost:${p}${page}` });
    await Promise.race([loaded, new Promise((r) => setTimeout(r, 15000))]);
    await run(`Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 5000); }); })).then(() => 1)`);
    const h = Math.min(await run('document.documentElement.scrollHeight'), 16000);
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    await new Promise((r) => setTimeout(r, 250));
    const r = await run(PROBE);
    const issues = r.contrast.length + r.covered.length + r.images.length + (r.overflow ? 1 : 0);
    results.push({ port: p, width: w, page, ...r });
    console.log(`${p} ${String(w).padStart(4)} ${page.padEnd(42)} ${issues ? `overflow ${r.overflow} · contrast ${r.contrast.length} · covered ${r.covered.length} · images ${r.images.length}` : 'ok'}`);
  }
  if (opt.out) fs.writeFileSync(opt.out, JSON.stringify(results, null, 2));
  ws.close();
  quit(0);
} catch (err) {
  console.error(err.message);
  quit(1);
}
