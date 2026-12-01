// Regression run: build every content folder (no photos) into a scratch
// folder and summarise QA. Usage: node scripts/check-all.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { PATHS } from '../config/paths.js';
import { buildOne } from '../src/build.js';

const out = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'gde-check-')));
const folders = fs.readdirSync(PATHS.contentRoot).filter((d) => fs.statSync(path.join(PATHS.contentRoot, d)).isDirectory());
let pages = 0, failed = 0, errors = 0;
const failures = {};
const t0 = Date.now();
for (const d of folders) {
  try {
    const { site, report } = buildOne({ contentDir: path.join(PATHS.contentRoot, d), outRoot: out, quiet: true, images: false });
    pages += site.pages.length;
    if (!report.qa.passed) { failed++; for (const f of report.qa.failures) (failures[f.check] ||= []).push(`${d} ${f.url} ${f.detail}`); }
  } catch (err) { errors++; console.log(`ERROR ${d}: ${err.message}`); }
}
console.log(`${folders.length} folders, ${pages} pages, ${failed} with QA failures, ${errors} errors (${((Date.now() - t0) / 1000).toFixed(0)} s) → ${out}`);
for (const [k, v] of Object.entries(failures)) { console.log(`  ${k}: ${v.length}`); for (const x of v.slice(0, 5)) console.log(`    ${x}`); }
process.exitCode = failed || errors ? 1 : 0;
