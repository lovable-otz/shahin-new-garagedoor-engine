// One-time import of the real contact list into data/contacts.json.
// The source is a JS data file; it is parsed as text, never executed.
//   node scripts/import-contacts.mjs [path/to/business-contacts.js]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config/paths.js';

const src = process.argv[2] || path.resolve(ROOT, '..', 'garagedoor-engine', 'engine', 'config', 'business-contacts.js');
const text = fs.readFileSync(src, 'utf8');
const str = `(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`;
const entry = new RegExp(`${str}\\s*:\\s*\\{\\s*phone\\s*:\\s*${str}\\s*,\\s*address\\s*:\\s*${str}\\s*\\}`, 'g');
const out = {};
for (const m of text.matchAll(entry)) {
  const domain = (m[1] ?? m[2]).toLowerCase();
  const phone = (m[3] ?? m[4] ?? '').trim();
  const address = (m[5] ?? m[6] ?? '').replace(/\\(.)/g, '$1').trim();
  out[domain] = { phone, address };
}
const dest = path.join(ROOT, 'data', 'contacts.json');
fs.writeFileSync(dest, JSON.stringify(out, null, 1) + '\n');
console.log(`imported ${Object.keys(out).length} contacts -> ${path.relative(ROOT, dest)}`);
