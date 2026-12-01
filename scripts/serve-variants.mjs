// Local preview server for variant builds of one site (read-only, 127.0.0.1).
//   node scripts/serve-variants.mjs [root] [basePort] [domain]
// Serves <root>/variant-N/<domain> on basePort + N (variant-1 on 8141 …
// variant-10 on 8150 with the defaults), and on basePort itself (8140) a list
// of all 10 variants whose links open each preview in a new tab.
// Defaults: root .cache/previews, basePort 8140, domain acworthgaragedoorpros.com.
// Build a preview with:
//   node src/cli.js build acworthgaragedoorpros.com --theme variant-N --out .cache/previews/variant-N
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { THEMES, THEME_NAMES, DESIGNS } from '../src/design/theme.js';

const [root = '.cache/previews', basePortArg = '8140', domain = 'acworthgaragedoorpros.com'] = process.argv.slice(2);
const basePort = Number(basePortArg);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json' };
for (let n = 1; n <= 10; n++) {
  const base = path.resolve(root, `variant-${n}`, domain);
  const port = basePort + n;
  http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(base, p);
    if (!file.startsWith(base)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) {
      const nf = path.join(base, '404.html');
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : `variant-${n} is not built yet`);
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  }).listen(port, '127.0.0.1');
  console.log(`variant-${n}: http://localhost:${port}/`);
}

// The list page on basePort: one card per variant (name, colour, a few of its
// section designs, built or not), each link opens in a new tab.
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function listPage() {
  const cards = THEME_NAMES.map((name, i) => {
    const t = THEMES[name];
    const n = i + 1;
    const url = `http://localhost:${basePort + n}/`;
    const built = fs.existsSync(path.resolve(root, name, domain, 'index.html'));
    const parts = ['hero', 'svc', 'steps', 'work', 'footer'].map((p) => `<li><span>${p === 'svc' ? 'cards' : p}</span>${esc(DESIGNS[p][i])}</li>`).join('');
    const pages = [['Home', ''], ['Service', 'garage-door-service/'], ['Suburb', 'austell/'], ['Blog', 'blog/'], ['Contact', 'contact/']]
      .map(([label, p]) => `<a href="${url}${p}" target="_blank" rel="noopener">${label}</a>`).join('');
    return `<article class="card${built ? '' : ' off'}" style="--c:${t.brand}">
  <a class="main" href="${url}" target="_blank" rel="noopener">
    <span class="sw"></span>
    <span class="name">${esc(t.label)}</span>
    <span class="meta">${esc(t.colour)} · ${esc(t.brand)} · port ${basePort + n}${built ? '' : ' · not built'}</span>
  </a>
  <ul class="parts">${parts}</ul>
  <nav class="pages"><a class="review" href="/${name}">Review checklist →</a>${pages}</nav>
</article>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Variant previews · ${esc(domain)}</title>
<style>
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f4f4f2; color: #16181b; }
header { padding: 36px 24px 8px; max-width: 1200px; margin: 0 auto; }
h1 { margin: 0 0 6px; font-size: 1.9rem; letter-spacing: -0.02em; }
header p { margin: 0; color: #555b63; }
main { max-width: 1200px; margin: 0 auto; padding: 24px; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
.card { background: #fff; border: 1px solid #e2e2de; border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }
.card.off { opacity: 0.55; }
.main { display: grid; grid-template-columns: 48px 1fr; grid-template-rows: auto auto; column-gap: 14px; padding: 18px; text-decoration: none; color: inherit; border-top: 6px solid var(--c); }
.main:hover .name { text-decoration: underline; }
.sw { grid-row: span 2; width: 48px; height: 48px; border-radius: 12px; background: var(--c); }
.name { font-weight: 800; font-size: 1.25rem; align-self: end; }
.meta { font-size: 0.85rem; color: #5b626c; }
.parts { list-style: none; margin: 0; padding: 0 18px 12px; display: grid; gap: 4px; font-size: 0.88rem; }
.parts li { display: flex; justify-content: space-between; border-top: 1px dashed #e2e2de; padding-top: 4px; }
.parts span { color: #6b7280; text-transform: capitalize; }
.pages { margin-top: auto; display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 18px 16px; background: #fafaf8; border-top: 1px solid #ececea; }
.pages a { font-size: 0.85rem; font-weight: 600; color: #16181b; text-decoration: none; padding: 4px 10px; border-radius: 999px; border: 1px solid #d9d9d4; background: #fff; }
.pages a:hover { border-color: var(--c); }
.pages a.review { background: var(--c); border-color: var(--c); color: #fff; text-shadow: 0 1px 1px rgba(0,0,0,.35); }
footer { max-width: 1200px; margin: 0 auto; padding: 0 24px 40px; color: #6b7280; font-size: 0.88rem; }
code { background: #ebebe7; padding: 1px 6px; border-radius: 5px; }
</style></head><body>
<header><h1>Variant previews</h1><p>${esc(domain)} built in all 10 variants. Every link opens in a new tab.</p></header>
<main>
${cards}
</main>
<footer>Rebuild one: <code>node src/cli.js build ${esc(domain)} --theme variant-N --out ${esc(root)}/variant-N</code></footer>
</body></html>`;
}
// /variant-N on basePort: a review checklist for one variant. The main page
// types first, then every page from that build's sitemap; each link opens in
// a new tab; ticks are kept in this browser (localStorage), per variant.
const KEY_PAGES = [
  ['Home', '/'], ['Service page', '/garage-door-service/'], ['City hub', '/acworth/'], ['Suburb page', '/austell/'],
  ['Suburb × service', '/austell/garage-door-repair/'], ['Service areas', '/service-areas/'], ['Contact', '/contact/'],
  ['Request a quote', '/request-a-quote/'], ['Blog index', '/blog/'], ['Guide page', '/blog/noises-that-mean-something/'],
  ['About', '/about/'], ['FAQ', '/faq/'], ['Privacy', '/privacy/'], ['Terms', '/terms/'], ['Accessibility', '/accessibility/'],
  ['Garage doors', '/garage-doors/'], ['404 page', '/this-page-does-not-exist/'],
];
function reviewPage(i) {
  const name = THEME_NAMES[i];
  const t = THEMES[name];
  const n = i + 1;
  const base = `http://localhost:${basePort + n}`;
  const map = path.resolve(root, name, domain, 'sitemap.xml');
  const all = fs.existsSync(map) ? [...fs.readFileSync(map, 'utf8').matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]) : [];
  const row = (label, p, key) => `<li><label><input type="checkbox" data-k="${esc(key)}"><a href="${base}${p}" target="_blank" rel="noopener">${esc(label)}</a><span>${esc(p)}</span></label></li>`;
  const prev = i > 0 ? `<a href="/${THEME_NAMES[i - 1]}">← ${esc(THEMES[THEME_NAMES[i - 1]].label)}</a>` : '<span></span>';
  const next = i < THEME_NAMES.length - 1 ? `<a href="/${THEME_NAMES[i + 1]}">${esc(THEMES[THEME_NAMES[i + 1]].label)} →</a>` : '<span></span>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Review ${esc(t.label)}</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f4f4f2; color: #16181b; }
.wrap { max-width: 880px; margin: 0 auto; padding: 24px; }
.top { display: flex; justify-content: space-between; gap: 12px; font-weight: 600; }
.top a { color: #16181b; }
h1 { margin: 18px 0 4px; font-size: 2rem; display: flex; align-items: center; gap: 12px; }
h1 i { width: 34px; height: 34px; border-radius: 9px; background: ${t.brand}; display: inline-block; }
.sub { color: #5b626c; margin: 0 0 18px; }
.bar { height: 10px; border-radius: 99px; background: #e2e2de; overflow: hidden; margin: 6px 0 22px; }
.bar b { display: block; height: 100%; width: 0; background: ${t.brand}; transition: width .2s; }
h2 { font-size: 1.05rem; margin: 26px 0 8px; }
ul { list-style: none; margin: 0; padding: 0; background: #fff; border: 1px solid #e2e2de; border-radius: 12px; overflow: hidden; }
li + li { border-top: 1px solid #ececea; }
label { display: grid; grid-template-columns: 22px 1fr auto; gap: 12px; align-items: center; padding: 11px 16px; cursor: pointer; }
label span { color: #8a9099; font-size: .85rem; }
input { width: 18px; height: 18px; accent-color: ${t.brand}; }
input:checked + a { color: #8a9099; text-decoration: line-through; }
a { color: #16181b; font-weight: 600; }
.tip { margin-top: 22px; padding: 14px 16px; border-radius: 12px; background: #fff; border: 1px dashed #cfcfca; color: #4a5058; font-size: .93rem; }
details summary { cursor: pointer; font-weight: 700; margin: 26px 0 8px; }
.nav { display: flex; justify-content: space-between; margin-top: 26px; font-weight: 700; }
</style></head><body><div class="wrap">
<div class="top"><a href="/">← All variants</a><span>${n} of ${THEME_NAMES.length}</span></div>
<h1><i></i>${esc(t.label)}</h1>
<p class="sub">${esc(t.colour)} ${esc(t.brand)} · <a href="${base}/" target="_blank" rel="noopener">${base}/</a> · tick each page once it looks right on desktop and phone.</p>
<div class="bar"><b id="bar"></b></div>
<h2>Main page types (${KEY_PAGES.length})</h2>
<ul>${KEY_PAGES.map(([l, p]) => row(l, p, p)).join('')}</ul>
${all.length ? `<details><summary>Every page in this build (${all.length})</summary><ul>${all.map((p) => row(p, p, 'all:' + p)).join('')}</ul></details>` : ''}
<p class="tip">Phone check: in Chrome press F12, then Ctrl+Shift+M and pick a phone size. Found a problem? Send the variant number, the page address and a screenshot.</p>
<div class="nav">${prev}${next}</div>
</div>
<script>
(function () {
  var key = 'review-${name}';
  var saved = {}; try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
  var boxes = [].slice.call(document.querySelectorAll('input[data-k]'));
  var main = boxes.filter(function (b) { return b.dataset.k.indexOf('all:') !== 0; });
  function bar() { var done = main.filter(function (b) { return b.checked; }).length; document.getElementById('bar').style.width = (100 * done / main.length) + '%'; }
  boxes.forEach(function (b) { b.checked = !!saved[b.dataset.k]; b.addEventListener('change', function () { saved[b.dataset.k] = b.checked; try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {} bar(); }); });
  bar();
})();
</script>
</body></html>`;
}
http.createServer((req, res) => {
  const m = new URL(req.url, 'http://x').pathname.match(/^\/(variant-\d+)\/?$/);
  const i = m ? THEME_NAMES.indexOf(m[1]) : -1;
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(i >= 0 ? reviewPage(i) : listPage());
}).listen(basePort, '127.0.0.1');
console.log(`variant list: http://localhost:${basePort}/`);
