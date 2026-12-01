// Golden site: Acworth must build to exactly the spec §4.3 page list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PATHS } from '../config/paths.js';
import { buildOne } from '../src/build.js';

const folder = path.join(PATHS.contentRoot, 'acworthgaragedoorpros.com');

test('Acworth = 98 pages with the §4.3 breakdown and a clean QA gate', { skip: !fs.existsSync(folder) && 'content folder not found' }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-golden-'));
  const { site, report } = buildOne({ contentDir: folder, outRoot: out, quiet: true, images: false });
  const count = (...kinds) => site.pages.filter((p) => kinds.includes(p.kind)).length;
  assert.equal(site.pages.length, 98);
  assert.equal(count('home', 'about', 'contact', 'quote', 'garage-doors'), 5);
  assert.equal(count('service'), 8);
  assert.equal(count('city-hub', 'service-areas'), 2);
  assert.equal(count('suburb'), 8);
  assert.equal(count('subsvc'), 64);
  assert.equal(count('blog', 'post'), 7);
  assert.equal(count('faq', 'legal'), 4);
  assert.deepEqual(report.qa.failures, []);
  assert.equal(report.counts.theme, 'variant-1'); // Acworth is pinned to the original look
  assert.equal(report.counts.brandColour, '#FF6B35'); // variant-1's own orange
  assert.equal(report.dropped.length, 0);
  // Flat URLs, made by the engine (spec §4).
  for (const url of ['/', '/acworth/', '/service-areas/', '/garage-door-repair/', '/new-door-installation/', '/austell/', '/austell/cable-repair/', '/blog/', '/blog/noises-that-mean-something/', '/about/', '/contact/', '/faq/', '/request-a-quote/', '/garage-doors/', '/privacy/', '/terms/', '/accessibility/']) {
    assert.ok(site.byUrl.has(url), url);
  }
  // Every page written, sitemap matches, no claim pages without data.
  const sitemap = fs.readFileSync(path.join(out, 'acworthgaragedoorpros.com', 'sitemap.xml'), 'utf8');
  assert.equal((sitemap.match(/<loc>/g) || []).length, 98);
  for (const p of site.pages) assert.ok(fs.existsSync(path.join(out, 'acworthgaragedoorpros.com', p.url, 'index.html')), p.url);
  for (const url of ['/reviews/', '/financing/', '/maintenance-plans/']) assert.ok(!site.byUrl.has(url), url);
  // Breadcrumbs follow the URL (spec §4.2).
  assert.deepEqual(site.byUrl.get('/austell/cable-repair/').crumbs.map((c) => c.url), ['/', '/austell/', '/austell/cable-repair/']);
  assert.deepEqual(site.byUrl.get('/blog/noises-that-mean-something/').crumbs.map((c) => c.url), ['/', '/blog/', '/blog/noises-that-mean-something/']);
  // Service ↔ guide linking: the most relevant guide leads each service.
  assert.equal(site.guidesForService('opener-installation')[0].slug, 'openers-and-power-cuts');
  assert.equal(site.guidesForService('garage-door-repair')[0].slug, 'when-a-spring-goes-in-cold-weather');
  const svcHtml = fs.readFileSync(path.join(out, 'acworthgaragedoorpros.com', 'opener-installation', 'index.html'), 'utf8');
  assert.ok(svcHtml.includes('class="section tone-') && svcHtml.includes('related-guides') && svcHtml.includes('href="/blog/openers-and-power-cuts/"'));
  fs.rmSync(out, { recursive: true, force: true });
});
