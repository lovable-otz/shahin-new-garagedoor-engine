// Spec §2.3 + §3.3: read every .json file recursively, skip what the spec
// says to skip, classify by page.type with the file name as the fallback.
import fs from 'node:fs';
import path from 'node:path';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const TRUST_KINDS = { about: 'about', contact: 'contact', faq: 'faq', 'request-a-quote': 'quote', quote: 'quote', financing: 'financing', 'maintenance-plans': 'maintenance-plans' };
const LEGAL = new Set(['privacy', 'terms', 'accessibility']);

// Returns the kind from the file name alone (spec §2.2).
export function kindFromFileName(base) {
  if (LEGAL.has(base)) return { kind: base };
  let m;
  if ((m = base.match(/^(.+)-([a-z]{2})-ss-(.+)$/))) return { kind: 'subsvc', prefix: m[1], st: m[2], tail: m[3] };
  if ((m = base.match(/^p-(.+)$/))) return { kind: 'service', tail: m[1] };
  if ((m = base.match(/^(.+?)-svc-(.+)$/))) return { kind: 'service', prefix: m[1], tail: m[2] };
  if ((m = base.match(/^(.+?)-hub-service-areas$/))) return { kind: 'hub', prefix: m[1] };
  if ((m = base.match(/^(.+?)-home$/))) return { kind: 'home', prefix: m[1] };
  if ((m = base.match(/^(.+?)-sub-(.+)$/))) return { kind: 'suburb', prefix: m[1], slug: m[2] };
  if ((m = base.match(/^(.+?)-nb-(.+)$/))) return { kind: 'neighborhood', prefix: m[1], slug: m[2] };
  if ((m = base.match(/^(.+?)-top-(.+)$/))) return { kind: 'guide', prefix: m[1], slug: m[2] };
  if ((m = base.match(/^(.+?)-trust-(.+)$/)) && TRUST_KINDS[m[2]]) return { kind: TRUST_KINDS[m[2]], prefix: m[1] };
  return { kind: null };
}

function classify(json, base) {
  const fromName = kindFromFileName(base);
  const type = json.page?.type;
  const cid = String(json.page?.custom_id || '');
  const url = String(json.page?.url || '');
  let kind = null;
  switch (type) {
    case 'home': kind = 'home'; break;
    case 'hub': kind = 'hub'; break;
    case 'service': kind = 'service'; break;
    case 'topic': case 'guide': kind = 'guide'; break;
    case 'suburb': kind = 'suburb'; break;
    case 'neighborhood': kind = 'neighborhood'; break;
    case 'subsvc': kind = 'subsvc'; break;
    case 'trust': {
      const part = cid.split('|').pop();
      const urlPart = url.replace(/^\/|\/$/g, '');
      kind = TRUST_KINDS[part] || (LEGAL.has(base) ? base : null) || (LEGAL.has(urlPart) ? urlPart : null) || TRUST_KINDS[urlPart] || fromName.kind;
      break;
    }
    default: kind = null;
  }
  if (!kind) kind = fromName.kind;
  return { kind, fromName, byFileName: !type };
}

export function readContentFolder(dir, report) {
  const files = [];
  for (const file of walk(dir).sort()) {
    const rel = path.relative(dir, file);
    const base = path.basename(file);
    const top = rel.split(path.sep)[0];
    if (top === '06-technical') { report.skipped.push({ file: rel, reason: 'export technical file (ignored, spec §3.7)' }); continue; }
    if (base.startsWith('_') || base.startsWith('.') || base === 'index.json') { report.skipped.push({ file: rel, reason: 'manifest' }); continue; }
    if (base.endsWith('.txt')) { report.skipped.push({ file: rel, reason: 'writer refusal note: no page (spec §2.3)' }); continue; }
    if (!base.endsWith('.json')) { report.skipped.push({ file: rel, reason: 'not a page file' }); continue; }
    let json;
    try { json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { report.drop(rel, '?', `invalid JSON: ${e.message}`); continue; }
    if (json.status && json.status !== 'ok') { report.drop(rel, json.page?.type || '?', `status "${json.status}"`); continue; }
    const name = base.replace(/\.json$/, '');
    const { kind, fromName, byFileName } = classify(json, name);
    if (!kind) { report.drop(rel, '?', 'unknown page type and file name pattern'); continue; }
    files.push({ rel, base: name, kind, fromName, byFileName, json });
  }
  return files;
}
