// Built sites are locked (user decision 2026-12-02): once a site builds
// cleanly, <out>/_locks/<domain>.json records its theme and a hash of every
// file. `build` refuses to overwrite a locked site; a change reaches it only
// through `update` (one section / page at a time, src/update.js), or through
// an explicit full rebuild (`build --rebuild`) when the user asks for one.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const lockFile = (outRoot, domain) => path.join(outRoot, '_locks', `${domain}.json`);

export function readLock(outRoot, domain) {
  const f = lockFile(outRoot, domain);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}

export function engineVersion() {
  try { return execFileSync('git', ['-C', ROOT, 'describe', '--tags', '--always', '--dirty'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'unknown'; }
}

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);

// Every file of a built site → short sha256, by path relative to the site folder.
export function hashSite(siteDir) {
  const out = {};
  const walk = (dir) => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, d.name);
      if (d.isDirectory()) walk(p);
      else out[path.relative(siteDir, p).split(path.sep).join('/')] = sha(fs.readFileSync(p));
    }
  };
  walk(siteDir);
  return out;
}

export function writeLock(outRoot, domain, info) {
  const f = lockFile(outRoot, domain);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const lock = { domain, ...info, files: hashSite(path.join(outRoot, domain)) };
  fs.writeFileSync(f, JSON.stringify(lock, null, 1));
  return lock;
}

// Lock a site that is already built (no rebuild): theme read from its home page.
export function lockExisting(outRoot, domain) {
  const siteDir = path.join(outRoot, domain);
  const home = path.join(siteDir, 'index.html');
  if (!fs.existsSync(home)) throw new Error(`${domain} is not built in ${outRoot}`);
  const prev = readLock(outRoot, domain);
  if (prev) return { lock: prev, already: true };
  const theme = (fs.readFileSync(home, 'utf8').match(/<html[^>]*\sdata-theme="([^"]+)"/) || [])[1] || null;
  const images = fs.existsSync(path.join(siteDir, 'assets', 'img'));
  return { lock: writeLock(outRoot, domain, { theme, images, contentDir: null, builtAt: fs.statSync(home).mtime.toISOString(), lockedAt: new Date().toISOString(), engine: engineVersion(), updates: [] }), already: false };
}

// Files that differ from the lock (changed by hand, added or removed).
export function driftFromLock(outRoot, domain, lock = readLock(outRoot, domain)) {
  if (!lock) return null;
  const now = hashSite(path.join(outRoot, domain));
  const keys = new Set([...Object.keys(now), ...Object.keys(lock.files)]);
  return [...keys].filter((k) => now[k] !== lock.files[k]).sort();
}

export function lockedError(domain, lock, outRoot) {
  const out = outRoot ? ` --out ${path.relative(process.cwd(), outRoot) || '.'}` : '';
  return new Error(`${domain} is already built and locked (${lock.theme || 'theme ?'}, built ${String(lock.builtAt).slice(0, 10)}). Nothing was changed.
  change one section: node src/cli.js update ${domain} --section <name>${out}   (add --page /url/ to limit it to pages; --dry-run to preview)
  full rebuild (only when asked): node src/cli.js build ${domain} --rebuild${out}`);
}
