// Spec §3.1: the business row + its city facts + the real contact + the
// site settings. Nothing here is invented: a missing value stays empty.
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../../config/paths.js';
import { readWorkbook, sheetObjects } from './xlsx.js';
import { slugify } from '../util/text.js';

const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

// Parsing the 1000-row workbook takes ~0.5 s; cache it by file mtime.
function workbookTables() {
  if (!fs.existsSync(PATHS.workbook)) return { sites: [], cities: [] };
  const stat = fs.statSync(PATHS.workbook);
  const cacheFile = path.join(PATHS.cache, 'workbook.json');
  const cached = readJson(cacheFile, null);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached.tables;
  const wb = readWorkbook(PATHS.workbook);
  const tables = {
    sites: wb['Site Build Sheet'] ? sheetObjects(wb['Site Build Sheet']()) : [],
    cities: wb['GDR-1000-TAB1-CITIES'] ? sheetObjects(wb['GDR-1000-TAB1-CITIES']()) : [],
  };
  fs.mkdirSync(PATHS.cache, { recursive: true });
  fs.writeFileSync(cacheFile, JSON.stringify({ mtimeMs: stat.mtimeMs, size: stat.size, tables }));
  return tables;
}

export function formatPhone(raw) {
  const d = String(raw || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (d.length !== 10) return null;
  return { display: `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`, digits: d, href: `tel:+1${d}` };
}

export function parseAddress(address) {
  const m = String(address || '').match(/^(.+?),\s*([^,]+?),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
  if (!m) return null;
  return { street: m[1].trim(), locality: m[2].trim(), region: m[3], postalCode: m[4] };
}

export function loadSettings(domain) {
  const all = readJson(PATHS.settings, {});
  const base = all['*'] || {};
  const own = all[domain] || {};
  return {
    business: { ...(base.business || {}), ...(own.business || {}) },
    claims: { ...(base.claims || {}), ...(own.claims || {}) },
    theme: own.theme || null,
  };
}

export function loadOverrides(domain) {
  const all = readJson(PATHS.overrides, {});
  return all[domain] || {};
}

/**
 * Build the business record for a domain. `hints` (from the content folder)
 * are used only when the domain is missing from the workbook, and only for
 * name/city/state, never for contact facts.
 */
export function loadBusiness(domain, hints = {}) {
  domain = domain.toLowerCase();
  const { sites, cities } = workbookTables();
  const row = sites.find((r) => (r['Domain (Purchased)'] || '').toLowerCase() === domain);
  const notes = [];
  const settings = loadSettings(domain);

  const name = settings.business.name || row?.['Business Name'] || hints.name || '';
  const city = row?.City || hints.city || '';
  const state = (row?.State || hints.state || '').toUpperCase();
  if (!row) notes.push('domain not in the business list; name/city/state taken from the content folder');
  if (!name || !city || !state) throw new Error(`${domain}: business name, city and state are required (not in the workbook and not derivable from content)`);

  // Join city facts by Purchased Domain, then by city + state (plan, Phase 1).
  let facts = cities.find((c) => (c['Purchased Domain'] || '').toLowerCase() === domain);
  if (!facts) facts = cities.find((c) => c.city?.toLowerCase() === city.toLowerCase() && c.state?.toUpperCase() === state);
  if (!facts) notes.push('no city-facts row; population and coordinates unknown');

  // Real contact list wins; a site with no real phone gets no phone (spec §1).
  const contacts = readJson(PATHS.contacts, {});
  const contact = contacts[domain] || {};
  const phone = formatPhone(settings.business.phone || contact.phone);
  if (!phone) notes.push('no real phone: no call button anywhere');
  const address = settings.business.address || contact.address || '';

  return {
    domain,
    serial: num(row?.['#']),
    name,
    city,
    citySlug: slugify(city),
    state,
    stateName: STATES[state] || state,
    address,
    addressParts: parseAddress(address),
    phone,
    email: settings.business.email || '',
    hours: settings.business.hours || '',
    primaryColor: /^#[0-9a-f]{6}$/i.test(row?.['Primary Color'] || '') ? row['Primary Color'] : '',
    population: num(facts?.population),
    lat: num(facts?.lat),
    lng: num(facts?.lng),
    county: facts?.county_fips ? String(num(facts.county_fips)) : '',
    tier: facts?.tier || '',
    claims: settings.claims,
    notes,
  };
}
