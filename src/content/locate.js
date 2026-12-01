// Spec §3.2: folder named after the domain, then <city>-<state>, then <city>.
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../../config/paths.js';

const isDir = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory();

export function locateContent(domain, { citySlug, state } = {}, explicit) {
  if (explicit) return isDir(explicit) ? path.resolve(explicit) : null;
  const tries = [domain];
  if (citySlug && state) tries.push(`${citySlug}-${state.toLowerCase()}`);
  if (citySlug) tries.push(citySlug);
  for (const name of tries) {
    const p = path.join(PATHS.contentRoot, name);
    if (isDir(p)) return p;
  }
  return null;
}
