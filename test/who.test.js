// "Who we are" sits above "What to expect" on inner pages ONLY when the home
// page has it (user decision 2026-12-02).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PATHS } from '../config/paths.js';
import { buildOne } from '../src/build.js';
import { checkWho } from '../src/qa/checks.js';

const DOMAIN = 'acworthgaragedoorpros.com';
const folder = path.join(PATHS.contentRoot, DOMAIN);
const WHO = 'data-s="aboutHighlights"';

const pagesWith = (siteDir, needle) => {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'assets') walk(p); } else if (e.name === 'index.html' && fs.readFileSync(p, 'utf8').includes(needle)) out.push(`/${path.relative(siteDir, path.dirname(p)).split(path.sep).join('/')}${path.dirname(p) === siteDir ? '' : '/'}`);
    }
  };
  walk(siteDir);
  return out.sort();
};

test('QA: "Who we are" on an inner page without it on the home page fails', () => {
  const report = { qa: { failures: [] } };
  checkWho([{ kind: 'service', url: '/a/' }], report);
  assert.deepEqual(report.qa.failures.map((f) => f.check), ['who-not-on-home']);
  const ok = { qa: { failures: [] } };
  checkWho([{ kind: 'home', url: '/' }, { kind: 'service', url: '/a/' }], ok);
  assert.equal(ok.qa.failures.length, 0);
});

test('"Who we are" follows the home page: with About data it is above "What to expect"; without it, nowhere', { skip: !fs.existsSync(folder) && 'content folder not found' }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-who-'));
  try {
    // 1. The real content: home has it, and every inner page that has it shows it right above "What to expect".
    buildOne({ contentDir: folder, outRoot: path.join(tmp, 'with'), quiet: true, images: false });
    const site = path.join(tmp, 'with', DOMAIN);
    const withWho = pagesWith(site, WHO);
    assert.ok(withWho.includes('/'), 'home page has "Who we are"');
    assert.ok(withWho.includes('/garage-door-repair/') && withWho.includes('/request-a-quote/'));
    assert.ok(!withWho.includes('/about/'), 'not on /about/ itself');
    // /about/ = its text, then the home page's sections in the home order (minus Who we are / About our work).
    const names = (url) => [...fs.readFileSync(path.join(site, url, 'index.html'), 'utf8').matchAll(/<section data-s="([^"]+)"/g)].map((m) => m[1]);
    const homeNames = names('/').filter((n) => !['homeHero', 'aboutHighlights', 'aboutWork', 'closingCta'].includes(n));
    const aboutNames = names('/about/').filter((n) => !['pageHero', 'closingCta'].includes(n));
    assert.deepEqual(aboutNames, ['aboutStory', ...homeNames]);
    for (const url of withWho.filter((u) => u !== '/')) {
      const html = fs.readFileSync(path.join(site, url, 'index.html'), 'utf8');
      assert.match(html, /data-s="aboutHighlights"[\s\S]*?<\/section>\s*<section data-s="whatToExpect"/, `${url}: right above "What to expect"`);
    }

    // 2. A copy of the content without its About file: the home page has no "Who we are", so no page has it.
    const copy = path.join(tmp, 'content', DOMAIN);
    fs.cpSync(folder, copy, { recursive: true });
    for (const d of fs.readdirSync(copy)) {
      const sub = path.join(copy, d);
      if (fs.statSync(sub).isDirectory()) for (const f of fs.readdirSync(sub)) if (/-about\.json$/.test(f)) fs.rmSync(path.join(sub, f));
    }
    const { report } = buildOne({ contentDir: copy, outRoot: path.join(tmp, 'without'), quiet: true, images: false });
    assert.ok(report.qa.passed, 'builds clean without About');
    assert.deepEqual(pagesWith(path.join(tmp, 'without', DOMAIN), WHO), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
