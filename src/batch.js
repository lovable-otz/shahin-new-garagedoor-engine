// Build many sites in one run (user decision 2026-11-30: 20–30+ sites a day).
// Each site is built in its own child process (`cli.js build`), a few at a
// time; one site failing never stops the others. A summary report is written
// to <out>/_reports/_batch-<timestamp>.md.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PATHS } from '../config/paths.js';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cli.js');

const isDir = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory();
const isFile = (p) => fs.existsSync(p) && fs.statSync(p).isFile();
// A content folder in the 01-…07- export format.
export const isContentFolder = (dir) => isDir(dir) && ['01-money-pages', '02-service-lines', '07-suburb-services'].some((d) => isDir(path.join(dir, d)));

/**
 * Turn batch arguments into build targets. Each argument can be:
 *  - a text file: one domain or content-folder path per line (# comments ok)
 *  - a content folder: built as one site
 *  - a folder of content folders: every content folder inside it
 *  - a domain: looked up in the content root (like `build <domain>`)
 */
export function resolveTargets(args) {
  const out = [];
  const add = (target, label) => { if (!out.some((t) => t.target === target)) out.push({ target, label }); };
  for (const raw of args) {
    const p = path.resolve(raw);
    if (isFile(p)) {
      for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
        const t = line.replace(/#.*$/, '').trim();
        if (!t) continue;
        const tp = path.resolve(path.dirname(p), t);
        if (isContentFolder(tp)) add(tp, path.basename(tp));
        else add(t.toLowerCase(), t.toLowerCase());
      }
    } else if (isContentFolder(p)) {
      add(p, path.basename(p));
    } else if (isDir(p)) {
      for (const d of fs.readdirSync(p).sort()) {
        const sub = path.join(p, d);
        if (isContentFolder(sub)) add(sub, d);
      }
    } else {
      add(raw.toLowerCase(), raw.toLowerCase());
    }
  }
  return out;
}

function buildInChild({ target }, { images, out }) {
  return new Promise((resolve) => {
    const args = [CLI, 'build', target];
    if (!images) args.push('--no-images');
    if (out) args.push('--out', out);
    const t0 = Date.now();
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => {
      const first = stdout.split('\n')[0] || '';
      const m = first.match(/^(PASS|FAIL) (\S+): (\d+) pages, (\d+) dropped, (\d+) QA failures/);
      resolve({
        ok: code === 0,
        status: m ? m[1] : /is already built and locked/.test(stderr) ? 'LOCKED' : 'ERROR',
        domain: m ? m[2] : null,
        pages: m ? +m[3] : 0,
        dropped: m ? +m[4] : 0,
        qaFailures: m ? +m[5] : 0,
        seconds: (Date.now() - t0) / 1000,
        theme: (first.match(/theme ([\w-]+)/) || [])[1] || '',
        error: m ? '' : /is already built and locked/.test(stderr) ? 'already built, locked: not rebuilt' : (stderr || stdout).trim().split('\n').slice(-1)[0] || `exit ${code}`,
        log: stdout,
      });
    });
  });
}

export async function runBatch(targets, { jobs = defaultJobs(), images = true, out } = {}) {
  const outRoot = out ? path.resolve(out) : PATHS.dist;
  const results = new Array(targets.length);
  let next = 0;
  let done = 0;
  const t0 = Date.now();
  const worker = async () => {
    while (next < targets.length) {
      const i = next++;
      const r = await buildInChild(targets[i], { images, out });
      results[i] = { ...r, label: targets[i].label, domain: r.domain || targets[i].label };
      done++;
      const tag = r.status === 'PASS' ? 'PASS ' : r.status === 'FAIL' ? 'FAIL ' : r.status === 'LOCKED' ? 'LOCK ' : 'ERROR';
      console.log(`[${String(done).padStart(String(targets.length).length)}/${targets.length}] ${tag} ${results[i].domain}  ${r.pages ? `${r.pages} pages, ` : ''}${r.theme ? `${r.theme}, ` : ''}${r.seconds.toFixed(1)} s${r.error ? `  ${r.error}` : ''}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, targets.length) }, worker));
  const seconds = (Date.now() - t0) / 1000;
  const report = writeBatchReport(results, { outRoot, seconds, jobs, images });
  return { results, seconds, report };
}

export const defaultJobs = () => Math.max(1, Math.min(4, os.cpus().length - 1));

function writeBatchReport(results, { outRoot, seconds, jobs, images }) {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const dir = path.join(outRoot, '_reports');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `_batch-${stamp}.md`);
  const pass = results.filter((r) => r.status === 'PASS').length;
  const locked = results.filter((r) => r.status === 'LOCKED').length;
  const lines = [
    `# Batch build — ${stamp}`,
    '',
    `- Sites: ${results.length} (${pass} pass, ${locked} already built and locked (not rebuilt), ${results.length - pass - locked} need attention)`,
    `- Pages: ${results.reduce((a, r) => a + r.pages, 0)}`,
    `- Time: ${seconds.toFixed(1)} s with ${jobs} at a time${images ? '' : ' (no photos)'}`,
    '',
    '| Site | Result | Theme | Pages | Dropped | QA failures | Time | Report |',
    '|---|---|---|---|---|---|---|---|',
    ...results.map((r) => `| ${r.domain} | ${r.status}${r.error ? `: ${r.error.replace(/\|/g, '/')}` : ''} | ${r.theme || '—'} | ${r.pages} | ${r.dropped} | ${r.qaFailures} | ${r.seconds.toFixed(1)} s | ${r.status === 'ERROR' || r.status === 'LOCKED' ? '—' : `_reports/${r.domain}.md`} |`),
    '',
  ];
  fs.writeFileSync(file, lines.join('\n'));
  return file;
}
