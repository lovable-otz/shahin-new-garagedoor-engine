// Builds one site: business + content folder → dist/<domain>/.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PATHS } from '../config/paths.js';
import { loadBusiness, loadOverrides, loadSettings } from './inputs/business.js';
import { locateContent } from './content/locate.js';
import { loadContent } from './content/clean.js';
import { readContentFolder } from './content/read.js';
import { createReport, reportToMarkdown } from './content/report.js';
import { buildSite } from './site/pages.js';
import { loadImageLibrary, matchBlogImages, createAssetWriter, assignServiceImages, assignAreaImages } from './assets/images.js';
import { themeTokens, tokensToCss, faviconSvg, themeFor } from './design/theme.js';
import { documentHtml } from './render/layout.js';
import { TEMPLATES, notFound } from './render/templates.js';
import { schemaFor } from './render/schema.js';
import { sitemapXml, robotsTxt, llmsTxt } from './seo/files.js';
import { checkPage, checkSite, checkWho } from './qa/checks.js';
import { readLock, writeLock, lockedError, engineVersion } from './lock.js';

const DESIGN = path.join(path.dirname(fileURLToPath(import.meta.url)), 'design');
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);

// Name/city/state hints from a content folder, used only when the domain is
// not in the business list.
function contentHints(dir) {
  const r = createReport('hints');
  const files = readContentFolder(dir, r);
  const home = files.find((f) => f.kind === 'home');
  const m = String(home?.json.title || '').match(/in ([A-Z][\w .'-]+), ([A-Z]{2})\b/);
  const brand = String(home?.json.title || '').split(/\s+\|\s+/).pop();
  return { name: brand && brand !== home?.json.title ? brand : '', city: m?.[1] || '', state: m?.[2] || '' };
}

export function buildOne({ domain, contentDir, outRoot = PATHS.dist, quiet = false, images: withImages = true, theme: themeWanted = null, rebuild = false } = {}) {
  const t0 = Date.now();
  let dir = contentDir ? path.resolve(contentDir) : null;
  if (!domain && dir) domain = path.basename(dir);
  domain = String(domain || '').toLowerCase();
  if (!domain) throw new Error('a domain or a content folder is required');
  // A built site is locked: never overwritten unless a full rebuild is asked for.
  const lock = readLock(outRoot, domain);
  if (lock && !rebuild) throw lockedError(domain, lock, outRoot === PATHS.dist ? null : outRoot);

  let business;
  try { business = loadBusiness(domain); } catch (err) {
    if (!dir) throw err;
    business = loadBusiness(domain, contentHints(dir));
  }
  dir = locateContent(domain, business, dir);
  // Gap G13: fallback pages are out of scope until decided; fail loudly.
  if (!dir) throw new Error(`${domain}: no content folder found (tried ${domain}, ${business.citySlug}-${business.state.toLowerCase()}, ${business.citySlug} in ${PATHS.contentRoot})`);

  const report = createReport(domain);
  for (const n of business.notes) report.note(n);
  const content = loadContent(dir, business, report);
  const site = buildSite({ business, content, overrides: loadOverrides(domain), report });

  const outDir = path.join(outRoot, domain);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  // Design assets (shared by every page, cache-busted by content hash).
  // One stylesheet: the base design + the shared section designs (variants.css,
  // then design/parts/<part>.css).
  const partFiles = fs.existsSync(path.join(DESIGN, 'parts')) ? fs.readdirSync(path.join(DESIGN, 'parts')).filter((f) => f.endsWith('.css')).sort().map((f) => path.join(DESIGN, 'parts', f)) : [];
  const css = [path.join(DESIGN, 'site.css'), path.join(DESIGN, 'variants.css'), ...partFiles].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const js = fs.readFileSync(path.join(DESIGN, 'site.js'), 'utf8');
  const cssRel = `assets/site.${hash(css)}.css`;
  const jsRel = `assets/site.${hash(js)}.js`;
  // Site look: --theme flag, else the site's settings, else picked from the domain.
  const theme = themeFor(domain, themeWanted || loadSettings(domain).theme);
  const tokens = themeTokens(theme); // the variant's own palette (sheet Primary Color not used)
  report.counts.theme = theme;
  report.counts.brandColour = tokens['--brand'];

  // Images.
  const lib = withImages ? loadImageLibrary(domain) : null;
  if (!lib) report.note('no image library for this domain: pages render without photos (gap G6)');
  const assets = createAssetWriter(outDir);
  const memo = new Map();
  const once = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };
  const blogMap = lib ? matchBlogImages(site.guides, lib.blog) : new Map();
  const svcImages = assignServiceImages(site.services, lib);
  const areaImages = assignAreaImages(site.suburbs, lib);
  for (const [id, { fallback }] of svcImages) if (fallback) report.note(`service "${id}" has no photo of its own; its cards and page use ${fallback}`);
  const img = {
    hero: () => once('hero', () => assets.use(lib?.hero, [960, 1600, 2400])),
    cta: () => once('cta', () => assets.use(lib?.cta || lib?.areas[1], [640, 1100])),
    service: (id) => once(`svc:${id}`, () => assets.use(svcImages.get(id)?.img || lib?.services.get(id), [640, 1100])),
    serviceCard: (id) => once(`card:${id}`, () => assets.use(svcImages.get(id)?.img || lib?.services.get(id), [480, 800])),
    // One photo per community (assignAreaImages) for each suburb page header.
    area: (slug) => once(`area:${slug}`, () => assets.use(areaImages.get(slug), [640, 1100])),
    heroSmall: () => once('heroSmall', () => assets.use(lib?.hero, [640, 1100])),
    blog: (slug) => once(`blog:${slug}`, () => assets.use(blogMap.get(slug), [640, 1100])),
    gallery: () => once('gallery', () => (lib?.gallery || []).slice(0, 4).map((g) => assets.use(g, [480, 960]))),
    // Who we are: people at work, not a house. Prefer the "explain" and
    // "done" process photos, then the service-call, gallery and area photos.
    who: () => once('who', () => {
      const steps = lib?.steps || [];
      const byName = (k) => steps.find((x) => x.file.includes(k));
      const picks = [byName('explain'), byName('done'), ...steps, lib?.cta, ...(lib?.gallery || []), ...(lib?.areas || [])].filter(Boolean);
      const uniq = [...new Map(picks.map((x) => [x.src, x])).values()];
      return { main: assets.use(uniq[0], [600, 1000]), inset: assets.use(uniq[1], [400, 640]) };
    }),
    // About our work: a house photo the home page does not use elsewhere.
    aboutWork: () => once('aboutWork', () => assets.use(lib?.areas[2] || lib?.areas[0] || lib?.gallery[0] || lib?.cta, [700, 1200])),
    doorStyles: () => once('styles', () => new Map([...(lib?.doorStyles || new Map())].map(([k, v]) => [k, assets.use(v, [480, 900])]))),
  };
  const images = {
    logo: lib?.logo ? assets.use(lib.logo, [240]) : null,
    og: lib?.og ? assets.use(lib.og, [1200], { format: 'jpg' }) : null,
  };
  if (images.logo) images.logo = { ...images.logo, height: Math.round(images.logo.height) };
  // Service cards are rendered from many sections; they read photos here.
  site.media = { serviceCard: img.serviceCard, who: img.who, aboutWork: img.aboutWork, story: img.cta };
  const ctx = { img, images, tokens, theme, tokensCss: tokensToCss(tokens), cssHref: `/${cssRel}`, jsHref: `/${jsRel}`, year: new Date().getFullYear() };

  const rootFiles = new Set(['/favicon.svg', '/sitemap.xml', '/robots.txt', '/llms.txt', `/${cssRel}`, `/${jsRel}`]);
  const assetCheck = { has: (r) => rootFiles.has(r) || assets.has(r) };

  // Render every page.
  const written = [];
  const withWho = [];
  for (const page of site.pages) {
    const tpl = TEMPLATES[page.kind];
    if (!tpl) throw new Error(`no template for page kind "${page.kind}"`);
    const body = tpl(site, page, ctx);
    const preload = page.kind === 'home' ? img.hero() : null;
    const html = documentHtml({ site, page, ctx, body, schema: schemaFor(site, page, ctx), preload });
    checkPage(site, page, html, assetCheck, report);
    if (html.includes('data-s="aboutHighlights"')) withWho.push(page);
    const file = path.join(outDir, page.url, 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html.replace(/<!--\/?c-->/g, ''));
    written.push(file);
  }

  // 404 page (a file for static hosts, not a page: not in the sitemap).
  const nf = { kind: 'not-found', url: '/404.html', title: `Page not found | ${business.name}`.slice(0, 60), description: `This page could not be found on ${business.name}.`, crumbs: null };
  fs.writeFileSync(path.join(outDir, '404.html'), documentHtml({ site, page: nf, ctx, body: notFound(site), schema: [] }).replace(/<!--\/?c-->/g, '').replace('<link rel="canonical" href="https://' + business.domain + '/404.html">\n', ''));

  // Root files.
  const sitemap = sitemapXml(site);
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemap);
  fs.writeFileSync(path.join(outDir, 'robots.txt'), robotsTxt(site));
  fs.writeFileSync(path.join(outDir, 'llms.txt'), llmsTxt(site));
  fs.writeFileSync(path.join(outDir, 'favicon.svg'), faviconSvg(tokens));
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(outDir, cssRel), css);
  fs.writeFileSync(path.join(outDir, jsRel), js);
  const imgStats = assets.write();

  checkSite(site, sitemap, report);
  checkWho(withWho, report);
  report.counts['image files'] = imgStats.files;
  report.counts['build time'] = `${((Date.now() - t0) / 1000).toFixed(1)} s`;

  // Report lives next to (not inside) the site folder so it is never published.
  const reportDir = path.join(outRoot, '_reports');
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, `${domain}.md`), reportToMarkdown(report));
  const { drop, edit, note, ...plainReport } = report;
  fs.writeFileSync(path.join(reportDir, `${domain}.json`), JSON.stringify(plainReport, null, 1));

  // Lock the site once it builds cleanly (a failed build stays unlocked so it can be fixed and rebuilt).
  if (report.qa.passed) writeLock(outRoot, domain, { theme, images: Boolean(lib), contentDir: contentDir ? dir : null, builtAt: new Date().toISOString(), engine: engineVersion(), rebuiltFrom: lock ? lock.builtAt : undefined, updates: [] });

  if (!quiet) {
    console.log(`${report.qa.passed ? 'PASS' : 'FAIL'} ${domain}: ${site.pages.length} pages, ${report.dropped.length} dropped, ${report.qa.failures.length} QA failures, ${report.qa.warnings.length} warnings, ${report.contentClaims.length} content claims, theme ${theme} ${tokens['--brand']} (${report.counts['build time']})`);
    console.log(`  site:   ${path.relative(process.cwd(), outDir) || outDir}`);
    console.log(`  report: ${path.relative(process.cwd(), path.join(reportDir, `${domain}.md`))}`);
    if (report.qa.passed) console.log(`  locked: ${path.relative(process.cwd(), path.join(outRoot, '_locks', `${domain}.json`))} (change it later with \`update --section\`, not a rebuild)`);
    for (const f of report.qa.failures.slice(0, 15)) console.log(`  ✗ ${f.url} ${f.check}: ${f.detail}`);
  }
  return { site, report, outDir };
}
