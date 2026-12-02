#!/usr/bin/env node
// Usage:
//   node src/cli.js build   <domain | content-folder> [--domain d] [--out dir] [--no-images] [--theme variant-1 … variant-10] [--rebuild]
//   node src/cli.js update  <domain> --section faq[,hero] [--page /url/[,/url/]] [--out dir] [--dry-run]   change one part of a locked site
//   node src/cli.js lock    <domain> [--out dir]   lock a site that is already built (no rebuild)
//   node src/cli.js batch   <domains… | list.txt | folder-of-content-folders> [--jobs N] [--dry-run] [--out dir] [--no-images]
//   node src/cli.js list    [folder]            content folders available + which are built
//   node src/cli.js inspect <domain | content-folder>
import fs from 'node:fs';
import path from 'node:path';
import { buildOne } from './build.js';
import { THEME_NAMES } from './design/theme.js';
import { loadBusiness } from './inputs/business.js';
import { locateContent } from './content/locate.js';
import { loadContent } from './content/clean.js';
import { createReport } from './content/report.js';
import { resolveTargets, runBatch, defaultJobs, isContentFolder } from './batch.js';
import { PATHS } from '../config/paths.js';
import { lockExisting, readLock } from './lock.js';
import { updateOne } from './update.js';

const USAGE = `usage:
  node src/cli.js build   <domain | content-folder> [--domain d] [--out dir] [--no-images] [--theme name] [--rebuild]
  node src/cli.js update  <domain> --section <name>[,<name>] [--page /url/[,/url/]] [--out dir] [--dry-run]
  node src/cli.js lock    <domain> [--out dir]
  node src/cli.js batch   <domains… | list.txt | folder> [--jobs N] [--dry-run] [--out dir] [--no-images]
  node src/cli.js list    [folder]
  node src/cli.js inspect <domain | content-folder>`;

// Split argv into positional args and --flags (flags with values: domain, out, jobs).
const VALUE_FLAGS = new Set(['domain', 'out', 'jobs', 'theme', 'section', 'page']);
const [cmd, ...argv] = process.argv.slice(2);
const args = [];
const flags = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const name = a.slice(2);
    if (VALUE_FLAGS.has(name)) flags[name] = argv[++i];
    else flags[name] = true;
  } else args.push(a);
}
const outRoot = flags.out ? path.resolve(flags.out) : undefined;

function resolveTarget(t) {
  if (!t) return {};
  const asPath = path.resolve(t);
  if (fs.existsSync(asPath) && fs.statSync(asPath).isDirectory()) return { contentDir: asPath, domain: flags.domain || path.basename(asPath) };
  return { domain: t };
}

try {
  if (flags.theme && !THEME_NAMES.includes(flags.theme)) throw new Error(`unknown --theme "${flags.theme}"; use one of ${THEME_NAMES.join(', ')}`);
  if (cmd === 'build') {
    const { domain, contentDir } = resolveTarget(args[0]);
    const { report } = buildOne({ domain, contentDir, outRoot, images: !flags['no-images'], theme: flags.theme || null, rebuild: Boolean(flags.rebuild) });
    process.exitCode = report.qa.passed ? 0 : 1;
  } else if (cmd === 'update') {
    const { domain } = resolveTarget(args[0]);
    if (!domain) throw new Error('update needs a domain');
    const list = (v) => (typeof v === 'string' ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);
    const r = updateOne({ domain, outRoot: outRoot || PATHS.dist, sections: list(flags.section), pages: list(flags.page), dryRun: Boolean(flags['dry-run']) });
    const secs = Object.entries(r.sections).map(([k, n]) => `${k} ×${n}`).join(', ');
    console.log(`${r.dryRun ? 'WOULD UPDATE' : 'UPDATED'} ${domain} (${r.theme}): ${secs || 'no section changed'}${r.pages.length ? ` on ${r.pages.length} page${r.pages.length === 1 ? '' : 's'}` : ''}; ${r.css.applied.length} CSS rule${r.css.applied.length === 1 ? '' : 's'}${r.css.file ? ` → ${r.css.file} (every page's stylesheet link points to it)` : ''}${r.assets.length ? `; ${r.assets.length} photo file(s) added` : ''}`);
    for (const a of r.css.applied.slice(0, 12)) console.log(`  css ✓ ${a}`);
    if (r.css.skipped.length) console.log(`  not applied (would change more than the named section): ${r.css.skipped.length} CSS rule(s), e.g.\n${r.css.skipped.slice(0, 6).map((x) => `    - ${x}`).join('\n')}`);
    if (r.jsSkipped) console.log('  not applied: site.js differs in the engine (it runs on every page)');
    for (const p of r.problems) console.log(`  ! ${p}`);
    console.log(r.dryRun ? '  dry run: nothing written' : r.files ? '  everything else is unchanged; lock updated' : '  nothing changed');
  } else if (cmd === 'lock') {
    const { domain } = resolveTarget(args[0]);
    if (!domain) throw new Error('lock needs a domain');
    const { lock, already } = lockExisting(outRoot || PATHS.dist, domain);
    console.log(`${already ? 'already locked' : 'LOCKED'} ${domain} (${lock.theme}, ${Object.keys(lock.files).length} files)`);
  } else if (cmd === 'batch') {
    if (!args.length) throw new Error('batch needs at least one domain, list file or folder');
    const targets = resolveTargets(args);
    if (!targets.length) throw new Error('no sites found in the given arguments');
    const jobs = Math.max(1, Number(flags.jobs) || defaultJobs());
    console.log(`${flags['dry-run'] ? 'Would build' : 'Building'} ${targets.length} site${targets.length === 1 ? '' : 's'} (${jobs} at a time) → ${outRoot || PATHS.dist}`);
    if (flags['dry-run']) {
      targets.forEach((t, i) => console.log(`  ${String(i + 1).padStart(3)}. ${t.label}${t.target !== t.label ? `  (${t.target})` : ''}`));
    } else {
      const { results, seconds, report } = await runBatch(targets, { jobs, images: !flags['no-images'], out: outRoot });
      const bad = results.filter((r) => r.status !== 'PASS' && r.status !== 'LOCKED');
      const lockedN = results.filter((r) => r.status === 'LOCKED').length;
      if (lockedN) console.log(`${lockedN} site(s) already built and locked: not rebuilt (use update --section to change one part)`);
      console.log(`Done: ${results.length - bad.length - lockedN}/${results.length - lockedN} built and passed, ${results.reduce((a, r) => a + r.pages, 0)} pages in ${seconds.toFixed(1)} s`);
      console.log(`Batch report: ${path.relative(process.cwd(), report)}`);
      process.exitCode = bad.length ? 1 : 0;
    }
  } else if (cmd === 'list') {
    const root = args[0] ? path.resolve(args[0]) : PATHS.contentRoot;
    const folders = fs.readdirSync(root).filter((d) => isContentFolder(path.join(root, d))).sort();
    const built = (d) => fs.existsSync(path.join(outRoot || PATHS.dist, d, 'index.html'));
    const locked = (d) => Boolean(readLock(outRoot || PATHS.dist, d));
    console.log(`${folders.length} content folders in ${root}; ${folders.filter(built).length} built in ${outRoot || PATHS.dist}`);
    for (const d of folders) console.log(`  ${locked(d) ? '[locked]' : built(d) ? '[built] ' : '        '} ${d}`);
  } else if (cmd === 'inspect') {
    const { domain, contentDir } = resolveTarget(args[0]);
    const b = loadBusiness(domain);
    const dir = locateContent(domain, b, contentDir);
    const r = createReport(domain);
    const c = dir ? loadContent(dir, b, r) : null;
    const { claims, ...biz } = b;
    console.log(JSON.stringify({
      business: biz, claims, contentFolder: dir,
      content: c && {
        services: c.services.map((s) => s.id),
        suburbs: c.suburbs.map((s) => `${s.name} (${s.services.length})`),
        guides: c.guides.map((g) => g.slug),
        single: Object.fromEntries(Object.entries(c.single).map(([k, v]) => [k, v ? v.rel : null])),
      },
      dropped: r.dropped,
    }, null, 2));
  } else {
    console.log(USAGE);
    process.exitCode = cmd ? 1 : 0;
  }
} catch (err) {
  console.error(`error: ${err.message}`);
  process.exitCode = 1;
}
