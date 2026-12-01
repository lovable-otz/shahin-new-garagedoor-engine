// Per-domain photos (the site's own library: <imagesRoot>/<domain>/images.json).
// The spec does not cover images; gap G6: per-domain photos only. A slot with
// no photo renders without one. Resizing uses ImageMagick when installed,
// else the original file is copied.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { PATHS } from '../../config/paths.js';

const SERVICE_FOLDERS = { 'emergency-repair': 'emergency-garage-door', 'door-installation': 'new-door-installation' };
const STYLE_KEYS = ['sectional', 'carriage', 'modern-flush', 'full-view', 'raised-panel', 'commercial', 'insulated', 'wood-look'];
const stem = (w) => w.replace(/s$/, '');

let magick;
function hasMagick() {
  if (magick === undefined) {
    try { execFileSync('magick', ['-version'], { stdio: 'ignore' }); magick = 'magick'; } catch {
      try { execFileSync('convert', ['-version'], { stdio: 'ignore' }); magick = 'convert'; } catch { magick = null; }
    }
  }
  return magick;
}

export function loadImageLibrary(domain) {
  const dir = path.join(PATHS.imagesRoot, domain);
  const manifest = path.join(dir, 'images.json');
  if (!fs.existsSync(manifest)) return null;
  const json = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  const lib = { logo: null, hero: null, og: null, cta: null, services: new Map(), areas: [], blog: [], gallery: [], doorStyles: new Map(), steps: [] };
  for (const im of json.images || []) {
    const src = path.join(dir, im.file);
    if (!im.file || !fs.existsSync(src)) continue;
    const img = { src, width: Number(im.width) || null, height: Number(im.height) || null, alt: String(im.alt || '').trim(), file: im.file };
    const base = path.basename(im.file).replace(/\.[a-z]+$/i, '');
    switch (im.folder) {
      case 'logo': lib.logo = img; break;
      case 'hero': lib.hero = img; break;
      case 'og': lib.og = img; break;
      case 'cta': lib.cta = img; break;
      case 'service-area': lib.areas.push(img); break;
      case 'gallery': lib.gallery.push(img); break;
      case 'process-steps': lib.steps.push(img); break;
      case 'blog': lib.blog.push({ ...img, key: path.basename(path.dirname(im.file)) }); break;
      case 'door-styles': {
        const k = STYLE_KEYS.find((s) => base.includes(s));
        if (k && !lib.doorStyles.has(k)) lib.doorStyles.set(k, img);
        break;
      }
      default:
        if (/^Service page/i.test(im.section || '')) lib.services.set(SERVICE_FOLDERS[im.folder] || im.folder, img);
    }
  }
  lib.steps.sort((a, b) => a.file.localeCompare(b.file));
  return lib;
}

// Blog images are keyed by short names ("noises"); match each guide by
// word overlap, then hand out the unused ones in order.
export function matchBlogImages(guides, blogImages) {
  const out = new Map();
  const free = [...blogImages];
  for (const g of guides) {
    const words = new Set(g.slug.split('-').map(stem));
    let best = null;
    for (const im of free) {
      const keyWords = im.key.split('-').map(stem);
      if (keyWords.every((w) => words.has(w)) && (!best || keyWords.length > best.key.split('-').length)) best = im;
    }
    if (best) { out.set(g.slug, best); free.splice(free.indexOf(best), 1); }
  }
  for (const g of guides) if (!out.has(g.slug) && free.length) out.set(g.slug, free.shift());
  return out;
}

// Collects every image a page uses, then writes resized copies once.
export function createAssetWriter(outDir) {
  const jobs = new Map(); // output rel path -> { src, width }
  const use = (img, widths = [960], { format = 'webp' } = {}) => {
    if (!img) return null;
    const ratio = img.width && img.height ? img.height / img.width : null;
    const id = crypto.createHash('sha1').update(img.src).digest('hex').slice(0, 10);
    const name = path.basename(img.src).replace(/\.[a-z]+$/i, '').replace(/[^a-z0-9-]+/gi, '-').toLowerCase().slice(0, 60);
    const sizes = [...new Set(widths.map((w) => (img.width ? Math.min(w, img.width) : w)))].sort((a, b) => a - b);
    const variants = sizes.map((w) => {
      const ext = hasMagick() ? format : path.extname(img.src).slice(1);
      const rel = `assets/img/${name}-${id}-${w}.${ext}`;
      jobs.set(rel, { src: img.src, width: w, format: ext });
      return { rel, w, h: ratio ? Math.round(w * ratio) : null };
    });
    const largest = variants[variants.length - 1];
    return {
      src: `/${largest.rel}`,
      srcset: variants.length > 1 ? variants.map((v) => `/${v.rel} ${v.w}w`).join(', ') : '',
      width: largest.w,
      height: largest.h,
      alt: img.alt,
    };
  };
  const write = () => {
    const cacheDir = path.join(PATHS.cache, 'img');
    fs.mkdirSync(cacheDir, { recursive: true });
    let made = 0;
    for (const [rel, job] of jobs) {
      const dest = path.join(outDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const stat = fs.statSync(job.src);
      const key = crypto.createHash('sha1').update(`${job.src}|${stat.mtimeMs}|${job.width}|${job.format}`).digest('hex');
      const cached = path.join(cacheDir, `${key}.${job.format}`);
      if (!fs.existsSync(cached)) {
        const tool = hasMagick();
        if (tool) execFileSync(tool, [job.src, '-auto-orient', '-strip', '-resize', `${job.width}x>`, '-quality', job.format === 'jpg' ? '82' : '78', cached]);
        else fs.copyFileSync(job.src, cached);
        made++;
      }
      fs.copyFileSync(cached, dest);
    }
    return { files: jobs.size, resized: made };
  };
  return { use, write, has: (rel) => jobs.has(rel.replace(/^\//, '')) };
}

// Related photos for services that have no photo of their own, closest first.
const SERVICE_FALLBACKS = {
  'garage-door-service': ['maintenance', 'garage-door-repair', 'roller-replacement', 'spring-repair'],
  'garage-door-replacement': ['new-door-installation', 'panel-replacement'],
  'commercial-garage-door': ['new-door-installation', 'garage-door-repair', 'off-track-repair'],
  'emergency-garage-door': ['garage-door-repair', 'spring-repair', 'cable-repair'],
  maintenance: ['garage-door-service', 'roller-replacement'],
  'garage-door-repair': ['spring-repair', 'cable-repair'],
  'new-door-installation': ['garage-door-replacement', 'panel-replacement'],
};

/**
 * One photo per published service, so every service card is an image card.
 * Order: the service's own photo; a related service photo the site does not
 * already use; any unused service photo; an unused gallery/area photo; then
 * a repeat as the last resort. Returns Map(id → { img, fallback }).
 */
export function assignServiceImages(services, lib) {
  const out = new Map();
  if (!lib) return out;
  const used = new Set();
  const take = (id, img, fallback) => { out.set(id, { img, fallback }); used.add(img.src); };
  for (const s of services) {
    const own = lib.services.get(s.id);
    if (own && !used.has(own.src)) take(s.id, own, null);
  }
  const pool = [...lib.services.values(), ...lib.gallery, ...lib.areas, ...(lib.cta ? [lib.cta] : []), ...(lib.hero ? [lib.hero] : [])];
  for (const s of services) {
    if (out.has(s.id)) continue;
    const related = (SERVICE_FALLBACKS[s.id] || []).map((x) => lib.services.get(x)).filter(Boolean);
    const pick = related.find((im) => !used.has(im.src)) || pool.find((im) => !used.has(im.src)) || related[0] || pool[0];
    if (pick) take(s.id, pick, pick.file);
  }
  return out;
}

/**
 * One house photo per published community, so area cards (and each suburb
 * page's header) never repeat a photo until the library runs out: the
 * service-area photos first, then the door-style house photos.
 * Returns Map(slug → img).
 */
export function assignAreaImages(suburbs, lib) {
  const out = new Map();
  if (!lib) return out;
  const pool = [...new Map([...lib.areas, ...lib.doorStyles.values()].map((im) => [im.src, im])).values()];
  if (!pool.length) return out;
  suburbs.forEach((s, i) => out.set(s.slug, pool[i % pool.length]));
  return out;
}
