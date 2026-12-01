// Where the inputs live. Every path can be overridden with an environment
// variable so the engine works on any machine. Inputs are read-only.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OLD = path.resolve(ROOT, '..', 'garagedoor-engine');
const env = (name, fallback) => (process.env[name] ? path.resolve(process.env[name]) : fallback);

export const PATHS = {
  // Business list + city facts (two tabs in one workbook).
  workbook: env('GDE_WORKBOOK', path.join(OLD, 'GarageDoor_1000_SITE_BUILD_SHEET.xlsx')),
  // Real phone + address per domain (imported once by scripts/import-contacts.mjs).
  contacts: env('GDE_CONTACTS', path.join(ROOT, 'data', 'contacts.json')),
  // One content folder per site, named after the domain.
  contentRoot: env('GDE_CONTENT', path.join(OLD, 'contents')),
  // Optional per-domain photos (<root>/<domain>/images.json + files).
  imagesRoot: env('GDE_IMAGES', path.join(OLD, 'engine', 'images', 'site-wise-images')),
  // Per-site claims and per-page overrides.
  settings: path.join(ROOT, 'config', 'site-settings.json'),
  overrides: path.join(ROOT, 'config', 'overrides.json'),
  // Output.
  dist: env('GDE_DIST', path.join(ROOT, 'dist')),
  cache: path.join(ROOT, '.cache'),
};
