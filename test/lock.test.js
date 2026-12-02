// Built sites are locked; `update` changes one section and nothing else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PATHS } from '../config/paths.js';
import { buildOne } from '../src/build.js';
import { readLock, driftFromLock } from '../src/lock.js';
import { updateOne, spliceCss, blocks, alignBlocks, swapRuns } from '../src/update.js';

test('whole-page update swaps the sections between header and footer, even reordered', () => {
  const page = (secs, foot = 'site-footer') => `<html><body><header class="site-header">H</header><main>${secs.join('\n')}</main><footer class="${foot}">F</footer><script src="/s.js"></script></body></html>`;
  const whole = (b) => b.name !== 'header' && b.name !== 'footer' && b.tag !== 'script';
  const oldH = page(['<section class="a">1</section>', '<section class="b">2</section>']);
  const newH = page(['<section data-s="b" class="b">2</section>', '<section data-s="c" class="c">3</section>', '<section data-s="a" class="a">1</section>']);
  const r = swapRuns(oldH, newH, blocks(oldH), blocks(newH), whole);
  assert.equal(r.html, newH); // the fresh sections in their new order; header/footer/script were already the same
  assert.equal(swapRuns(oldH, page(['<section class="a">1</section>'], 'other-footer'), blocks(oldH), blocks(page(['<section class="a">1</section>'], 'other-footer')), whole), null); // footer changed → refused
});

test('CSS splice: only in-scope rules change, the rest of the file stays byte for byte', () => {
  const oldCss = '/* base */\n.btn { color: red; }\n.faq { margin: 0; }\n@media (max-width: 560px) {\n  .btn { padding: 4px; }\n}\n.footer { color: blue; }\n';
  const newCss = '/* base */\n.btn { color: green; }\n.faq { margin: 2px; }\n.faq .answer { gap: 1px; }\n@media (max-width: 560px) {\n  .btn { padding: 4px; }\n  .faq summary { padding: 9px; }\n}\n.footer { color: blue; }\n';
  const inScope = (it) => /\.faq|\.answer/.test(it.prelude);
  const r = spliceCss(oldCss, newCss, inScope);
  assert.ok(r.ok);
  assert.match(r.text, /\.btn \{ color: red; \}/); // out of scope: kept
  assert.match(r.text, /\.faq \{ margin: 2px; \}/); // changed
  assert.match(r.text, /\.faq \.answer \{ gap: 1px; \}/); // added
  assert.match(r.text, /@media \(max-width: 560px\) \{[^}]*\.btn \{ padding: 4px; \}\s*\.faq summary \{ padding: 9px; \}/); // added inside its @media
  assert.deepEqual(r.skipped, ['changed .btn']);
  assert.ok(r.text.startsWith('/* base */\n.btn { color: red; }\n'));
});

test('CSS splice: new rules after an @media block keep their order (desktop rule before its phone rule)', () => {
  const oldCss = '.a { x: 1; }\n@media (max-width: 9px) {\n  .a { x: 2; }\n}\n.z { x: 3; }\n';
  const newCss = '.a { x: 1; }\n@media (max-width: 9px) {\n  .a { x: 2; }\n}\n.b { y: 1; }\n@media (max-width: 9px) {\n  .b { y: 2; }\n}\n.z { x: 3; }\n';
  const r = spliceCss(oldCss, newCss, (it) => /\.b/.test(it.prelude));
  assert.ok(r.ok);
  assert.match(r.text, /\.b \{ y: 1; \}[\s\S]*@media \(max-width: 9px\) \{\s*\.b \{ y: 2; \}/); // desktop .b first, then its phone rule
});

test('page blocks are named by section', () => {
  const html = '<!doctype html><html><head><title>x</title></head><body><a class="skip-link" href="#main">Skip</a><header class="site-header"><nav><a href="/">a</a></nav></header><main id="main"><section data-s="homeHero" class="hero"><img src="/a.png" alt=""><svg><path d="M0"/></svg></section><div class="trustbar"><span>x</span></div><section data-s="faq" class="section"><details><summary>q</summary><p>a</p></details></section></main><footer class="site-footer"></footer><script src="/s.js" defer></script></body></html>';
  assert.deepEqual(blocks(html).map((b) => b.name), ['skipLink', 'header', 'homeHero', 'trustBar', 'faq', 'footer', null]);
});

test('update can add a named section; anything else that moved leaves the page alone', () => {
  const page = (secs) => `<html><body><header class="site-header"></header><main>${secs.join('\n')}</main><footer class="site-footer"></footer></body></html>`;
  const oldB = blocks(page(['<section class="section tone-paper how">h</section>', '<section class="section tone-white expect">e</section>']));
  const newB = blocks(page(['<section data-s="howItWorks" class="section tone-paper how">h</section>', '<section data-s="aboutHighlights" class="section tone-white who">w</section>', '<section data-s="whatToExpect" class="section tone-paper expect">e</section>']));
  const steps = alignBlocks(oldB, newB, (b) => ['aboutHighlights', 'whatToExpect'].includes(b.name));
  assert.deepEqual(steps.map((s) => [s.o, s.n]), [[0, 0], [1, 1], [null, 2], [2, 3], [3, 4]]);
  // "who" alone: "expect" changed its tone but is not being updated → refused
  assert.equal(alignBlocks(oldB, newB, (b) => b.name === 'aboutHighlights'), null);
});

const folder = path.join(PATHS.contentRoot, 'acworthgaragedoorpros.com');
test('a built site is locked; build refuses; update with no engine change changes nothing', { skip: !fs.existsSync(folder) && 'content folder not found' }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-lock-'));
  try {
    buildOne({ contentDir: folder, outRoot: out, quiet: true, images: false, theme: 'variant-2' });
    const lock = readLock(out, 'acworthgaragedoorpros.com');
    assert.equal(lock.theme, 'variant-2');
    assert.ok(Object.keys(lock.files).length > 98);
    assert.throws(() => buildOne({ contentDir: folder, outRoot: out, quiet: true, images: false }), /already built and locked/);
    const r = updateOne({ domain: 'acworthgaragedoorpros.com', outRoot: out, sections: ['faq', 'hero'], log: () => {} });
    assert.equal(r.files, 0);
    assert.deepEqual(r.css.applied, []);
    assert.deepEqual(driftFromLock(out, 'acworthgaragedoorpros.com'), []);
    assert.throws(() => updateOne({ domain: 'acworthgaragedoorpros.com', outRoot: out, sections: ['pricing'], log: () => {} }), /no section "pricing"/);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
