// Spec §3.4: clean up while loading. Everything happens in memory; every
// drop and every text edit goes into the report.
import fs from 'node:fs';
import path from 'node:path';
import { readContentFolder } from './read.js';
import { serviceFromFile, slugFromFile, splitSubsvc, suburbName } from './ids.js';
import { normalizeBreaks, formatPhoneDigits, removeName, stripFactCodes } from './text.js';
import { serviceOrder, SERVICES } from '../../config/services.js';
import { RESERVED_SLUGS } from '../../config/reserved-slugs.js';

const SINGLETONS = ['home', 'hub', 'about', 'contact', 'faq', 'quote', 'privacy', 'terms', 'accessibility', 'financing', 'maintenance-plans'];

function eachText(json, fn) {
  for (const k of ['title', 'meta', 'h1']) if (typeof json[k] === 'string') json[k] = fn(json[k], k);
  for (const s of json.sections || []) { s.h2 = fn(s.h2 || '', 'h2'); s.body = fn(s.body || '', 'body'); }
  for (const q of json.faq || []) { q.q = fn(q.q || '', 'faq.q'); q.a = fn(q.a || '', 'faq.a'); }
}

function normalizeFile(f, business, report) {
  const j = f.json;
  j.sections = Array.isArray(j.sections) ? j.sections : [];
  j.faq = Array.isArray(j.faq) ? j.faq.filter((q) => q && q.q && q.a) : [];
  let phoneHits = 0;
  let factCodes = 0;
  let factLeft = 0;
  eachText(j, (s) => {
    const r = formatPhoneDigits(normalizeBreaks(s), business.phone);
    phoneHits += r.count;
    const fc = stripFactCodes(r.text);
    factCodes += fc.count;
    factLeft += fc.left;
    return fc.text;
  });
  if (phoneHits) report.edit(f.rel, 'phone-format', `${phoneHits} bare phone number(s) → ${business.phone.display}`);
  if (factCodes) report.edit(f.rel, 'fact-code', `${factCodes} leaked fact code(s) removed (G15)`);
  if (factLeft) report.note(`${f.rel}: ${factLeft} fact code(s) like "F1" left inside a sentence; needs rewording at the source (G15)`);
  // Gap G12: a section with no body is skipped, never shown as an empty H2.
  const before = j.sections.length;
  j.sections = j.sections.filter((s) => String(s.body || '').trim());
  if (j.sections.length !== before) report.edit(f.rel, 'empty-section', `${before - j.sections.length} empty section(s) skipped`);
}

export function loadContent(dir, business, report) {
  report.contentFolder = dir;
  const files = readContentFolder(dir, report);
  const home = files.find((f) => f.kind === 'home');
  const prefix = home?.fromName.prefix || business.citySlug;
  const st = files.find((f) => f.fromName.st)?.fromName.st || business.state.toLowerCase();
  const ctx = { prefix, st };
  for (const f of files) normalizeFile(f, business, report);
  const drop = (f, reason, redirect) => { f.dropped = reason; f.redirect = redirect || null; report.drop(f.rel, f.kind, reason); };

  // Single pages: the first file of each kind wins.
  const single = {};
  for (const kind of SINGLETONS) {
    const list = files.filter((f) => f.kind === kind);
    single[kind] = list[0] || null;
    if (list[0]) list[0].target = { type: kind };
    for (const extra of list.slice(1)) drop(extra, `duplicate ${kind} file (kept ${list[0].rel})`, { type: kind });
  }

  // §3.4.2 Services: only those with a file in 02-service-lines/, in list order.
  const services = [];
  for (const f of files.filter((x) => x.kind === 'service')) {
    const svc = serviceFromFile(f, ctx);
    const have = services.find((s) => s.id === svc.id);
    if (have) { drop(f, `duplicate of service "${svc.id}" (kept ${have.file.rel})`, { type: 'service', id: svc.id }); continue; }
    if (svc.unknown) report.note(`service slug "${svc.id}" is not on the service list; published as "${svc.name}" (spec §4.1)`);
    if (f.byFileName) report.edit(f.rel, 'page-less-file', `no page block; classified as service "${svc.id}" from the file name (G1)`);
    f.target = { type: 'service', id: svc.id };
    services.push({ ...svc, file: f });
  }
  services.sort((a, b) => serviceOrder(a.id) - serviceOrder(b.id) || a.id.localeCompare(b.id));
  const serviceIds = new Set(services.map((s) => s.id));
  const allServiceSlugs = new Set([...SERVICES.flatMap((s) => s.aliases), ...services.map((s) => s.slug)]);

  // Guides.
  const guides = [];
  for (const f of files.filter((x) => x.kind === 'guide')) {
    const slug = slugFromFile(f, 'top');
    if (guides.some((g) => g.slug === slug)) { drop(f, `duplicate guide slug "${slug}"`, { type: 'guide', slug }); continue; }
    f.target = { type: 'guide', slug };
    guides.push({ slug, file: f });
  }

  // §3.4.3 Suburbs (and neighborhoods from older exports).
  const candidates = [];
  const suburbFiles = files.filter((x) => x.kind === 'suburb');
  const nbFiles = files.filter((x) => x.kind === 'neighborhood');
  for (const f of [...suburbFiles, ...nbFiles]) {
    const slug = slugFromFile(f, f.kind === 'suburb' ? 'sub' : 'nb');
    f.slug = slug;
    const same = candidates.find((c) => c.slug === slug);
    if (same) {
      drop(f, same.kind === 'suburb' && f.kind === 'neighborhood' ? `neighborhood duplicates suburb "${slug}"; suburb wins` : `duplicate ${f.kind} slug "${slug}"`, { type: 'suburb', slug });
      continue;
    }
    candidates.push({ slug, kind: f.kind, file: f });
  }
  const knownSlugs = new Set(candidates.map((c) => c.slug));
  const live = [];
  const droppedNames = [];
  for (const c of candidates) {
    c.name = suburbName(c.slug, [c.file]);
    if (RESERVED_SLUGS.has(c.slug)) drop(c.file, `slug "${c.slug}" is a reserved root page`);
    else if (c.slug === business.citySlug) drop(c.file, `slug "${c.slug}" is the city slug`);
    else if (allServiceSlugs.has(c.slug)) drop(c.file, `slug "${c.slug}" is a service slug`);
    else { live.push(c); continue; }
    if (c.kind === 'suburb') droppedNames.push(c.name);
  }

  // §3.4.4 Suburb × service pages.
  const subsvcFiles = files.filter((x) => x.kind === 'subsvc');
  const bySuburb = new Map(live.map((c) => [c.slug, []]));
  for (const f of subsvcFiles) {
    const split = splitSubsvc(f, knownSlugs, ctx);
    if (!split) { drop(f, 'could not tell suburb and service apart (no custom_id, no usable page.url, file name ambiguous)'); continue; }
    if (split.via !== 'custom_id') report.edit(f.rel, 'subsvc-split', `suburb "${split.suburb}", service "${split.svc.id}" via ${split.via}`);
    f.split = split;
    const list = bySuburb.get(split.suburb);
    if (!list) { drop(f, `parent suburb "${split.suburb}" is not published`, { type: 'suburb', slug: split.suburb }); continue; }
    if (!serviceIds.has(split.svc.id)) { drop(f, `service "${split.svc.id}" has no city-wide service page`, { type: 'suburb', slug: split.suburb }); continue; }
    const dup = list.find((x) => x.svc.id === split.svc.id);
    if (dup) { drop(f, `duplicate "${split.svc.id}" in "${split.suburb}" (kept ${dup.file.rel})`, { type: 'subsvc', suburb: split.suburb, id: split.svc.id }); continue; }
    f.target = { type: 'subsvc', suburb: split.suburb, id: split.svc.id };
    list.push({ svc: services.find((s) => s.id === split.svc.id), file: f });
  }

  const has07 = fs.existsSync(path.join(dir, '07-suburb-services')) || subsvcFiles.some((f) => f.rel.startsWith('07-suburb-services'));
  const suburbs = [];
  for (const c of live) {
    const list = bySuburb.get(c.slug);
    if (has07 && !list.length) {
      drop(c.file, `${c.kind} has no suburb-service page (spec §3.4.3)`);
      if (c.kind === 'suburb') droppedNames.push(c.name);
      continue;
    }
    list.sort((a, b) => serviceOrder(a.svc.id) - serviceOrder(b.svc.id));
    c.file.target = { type: 'suburb', slug: c.slug };
    suburbs.push({ slug: c.slug, name: c.name, kind: c.kind, file: c.file, services: list });
  }
  suburbs.sort((a, b) => a.name.localeCompare(b.name));

  // §3.4.6 Remove names of unpublished suburbs (list-aware, gap G4). Only
  // dropped *suburbs* count: a neighborhood is part of the city the site
  // already serves, so naming it is not a service-area claim (gap G5).
  const keepNames = new Set([business.city, ...suburbs.map((s) => s.name)].map((n) => n.toLowerCase()));
  const toRemove = [...new Set(droppedNames)].filter((n) => !keepNames.has(n.toLowerCase()) && n.length > 2);
  if (toRemove.length) {
    for (const f of files.filter((x) => !x.dropped)) {
      eachText(f.json, (s, field) => {
        let text = s;
        for (const name of toRemove) {
          const r = removeName(text, name);
          for (const e of r.edits) report.edit(`${f.rel} ${field}`, e.rule, e.detail);
          text = r.text;
        }
        return text;
      });
    }
  }

  return { dir, prefix, st, single, services, guides, suburbs, files, has07 };
}
