import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serviceByAlias, unknownService } from '../config/services.js';
import { serviceFromFile, splitSubsvc } from '../src/content/ids.js';
import { kindFromFileName } from '../src/content/read.js';
import { formatPhoneDigits, removeName, rewriteLinks, addContextLinks, stripFactCodes } from '../src/content/text.js';
import { pagePart, fitTitle, fitDescription } from '../src/site/meta.js';
import { exportKey } from '../src/site/urls.js';
import { HOME_ORDER } from '../src/render/templates.js';
import { readFileSync, readdirSync } from 'node:fs';
import { themeTokens, contrast, THEMES, THEME_NAMES, themeFor, PARTS, themeVariants, HOME_PARTS } from '../src/design/theme.js';
import { markdown } from '../src/render/markdown.js';

const biz = { name: 'Acworth Garage Door Pros', city: 'Acworth', state: 'GA' };
const ctx = { prefix: 'acworth', st: 'ga' };
const file = (base, json = {}) => ({ base, fromName: kindFromFileName(base), json });

test('aliases map to one service and URL slug (spec §4.1)', () => {
  assert.equal(serviceByAlias('garage-door-installation').slug, 'new-door-installation');
  assert.equal(serviceByAlias('broken-spring').slug, 'spring-repair');
  assert.equal(serviceByAlias('emergency-garage-door-repair').slug, 'emergency-garage-door');
  assert.equal(unknownService('gate-repair').name, 'Gate Repair');
});

test('service id from both city-service file name shapes (spec §3.3)', () => {
  assert.equal(serviceFromFile(file('acworth-svc-garage-door-installation-acworth-ga'), ctx).id, 'new-door-installation');
  assert.equal(serviceFromFile(file('p-acworth-ga-cable-repair'), ctx).id, 'cable-repair');
  assert.equal(serviceFromFile(file('p-long-beach-ca-commercial-garage-door'), { prefix: 'long-beach', st: 'ca' }).id, 'commercial-garage-door');
});

test('suburb × service split: custom_id, then page.url for hash ids (G10), then file name (G1)', () => {
  const known = new Set(['austell', 'view-park-windsor-hills', 'east-hanover']);
  assert.deepEqual(
    (({ suburb, svc }) => [suburb, svc.id])(splitSubsvc(file('acworth-ga-ss-austell-cable-repair', { page: { custom_id: 'acworth-ga|ss|austell|cable-repair' } }), known, ctx)),
    ['austell', 'cable-repair'],
  );
  const g10 = splitSubsvc(file('x-ss-view-park-windsor-hills-ddb28cab', { page: { custom_id: 'h|ss|view-park-windsor-hills|ddb28cab', url: '/view-park-windsor-hills-garage-door-repair/emergency-garage-door/' } }), known, ctx);
  assert.equal(g10.suburb, 'view-park-windsor-hills');
  assert.equal(g10.svc.id, 'emergency-garage-door');
  const g1 = splitSubsvc(file('acworth-ga-ss-east-hanover-garage-door-repair'), known, ctx);
  assert.equal(g1.suburb, 'east-hanover');
  assert.equal(g1.svc.id, 'garage-door-repair');
  assert.equal(splitSubsvc(file('acworth-ga-ss-nowhere-garage-door-repair'), known, ctx), null);
});

test('phone digits: only the exact business number changes; tel: links stay valid', () => {
  const ph = { digits: '7702305947', display: '(770) 230-5947', href: 'tel:+17702305947' };
  assert.equal(formatPhoneDigits('Call 17702305947 today', ph).text, 'Call (770) 230-5947 today');
  assert.equal(formatPhoneDigits('Built 19642007, call 7702305948', ph).text, 'Built 19642007, call 7702305948');
  assert.equal(formatPhoneDigits('[17702305947](tel:17702305947)', ph).text, '[(770) 230-5947](tel:+17702305947)');
  assert.equal(formatPhoneDigits('[12125550000](tel:12125550000)', ph).text, '12125550000');
});

test('unpublished suburb names are removed list-aware (G4)', () => {
  assert.equal(removeName('We cover Austell, Hiram and Dallas.', 'Hiram').text, 'We cover Austell and Dallas.');
  assert.equal(removeName('We cover Austell, Dallas and Hiram.', 'Hiram').text, 'We cover Austell and Dallas.');
  assert.equal(removeName('We cover Hiram, Austell and Dallas.', 'Hiram').text, 'We cover Austell and Dallas.');
  assert.equal(removeName('We cover Austell, Hiram, and Dallas.', 'Hiram').text, 'We cover Austell, and Dallas.'.replace(', and', ' and'));
  const lone = removeName('Hiram sits 12 miles out. We drive there often.', 'Hiram');
  assert.equal(lone.text, 'We drive there often.');
  assert.ok(lone.edits.length === 1);
});

test('leaked fact codes are removed only where they carry no meaning (G15)', () => {
  assert.equal(stripFactCodes('built around 1990 (F1). Out here').text, 'built around 1990. Out here');
  assert.equal(stripFactCodes('(median 1971 per F1/F2). That').text, '(median 1971). That');
  assert.equal(stripFactCodes('the climate here (F3: mild temperate) is').text, 'the climate here is');
  assert.equal(stripFactCodes('different eras - F2 confirms it: the towns').text, 'different eras: the towns');
  const woven = stripFactCodes('F1 puts the range at 1964');
  assert.equal(woven.text, 'F1 puts the range at 1964');
  assert.equal(woven.left, 1);
  assert.equal(stripFactCodes('an F150 in the drive').text, 'an F150 in the drive');
});

test('in-text links go through the resolver; external links are left alone', () => {
  const r = rewriteLinks('See [repair](/garage-door-repair-acworth-ga) and [x](https://example.com).', (h) => (h.startsWith('/garage') ? '/garage-door-repair/' : '/service-areas/'));
  assert.equal(r.text, 'See [repair](/garage-door-repair/) and [x](https://example.com).');
  assert.equal(exportKey('/coverage/x/'), '/coverage/x');
  assert.equal(exportKey('https://acworthgaragedoorpros.com/about/', 'acworthgaragedoorpros.com'), '/about');
});

test('contextual links: first mention, 2-word phrases, no self-links, caps (user decision)', () => {
  const targets = [
    { url: '/cable-repair/', patterns: ['cable repairs?', 'snapped cables?'] },
    { url: '/garage-door-repair/', patterns: ['torsion springs?'] },
    { url: '/hiram/', patterns: ['Hiram'], caseSensitive: true },
  ];
  const sections = [
    { h2: 'A', body: 'A snapped cable and a torsion spring. Another snapped cable. Already [a link](/x/).' },
    { h2: 'B', body: 'We drive to Hiram, not hiram. More cable repair talk.' },
  ];
  const r = addContextLinks(sections, targets);
  assert.equal(r.sections[0].body, 'A [snapped cable](/cable-repair/) and a [torsion spring](/garage-door-repair/). Another snapped cable. Already [a link](/x/).');
  assert.equal(r.sections[1].body, 'We drive to [Hiram](/hiram/), not hiram. More cable repair talk.');
  assert.equal(r.added.length, 3);
  // Never the page itself, never inside an existing link, caps respected.
  const self = addContextLinks([{ h2: 'A', body: 'cable repair' }], targets, { skip: new Set(['/cable-repair/']) });
  assert.equal(self.added.length, 0);
  const nested = addContextLinks([{ h2: 'A', body: 'see [cable repair tips](/blog/x/)' }], targets);
  assert.equal(nested.sections[0].body, 'see [cable repair tips](/blog/x/)');
  const capped = addContextLinks([{ h2: 'A', body: 'snapped cable, torsion spring, Hiram' }], targets, { perSection: 2 });
  assert.equal(capped.added.length, 2);
});

test('titles: brand stripped (G11), fitted to 60 with no ellipsis (G3)', () => {
  assert.equal(pagePart('Garage Door Repair in Acworth, GA | Acworth Garage Door Pros', biz), 'Garage Door Repair in Acworth, GA');
  assert.equal(pagePart('Acworth Garage Door Pros: FAQ for Local Homeowners', biz), 'FAQ for Local Homeowners');
  assert.equal(pagePart('Cable Repair in Austell, GA | Acworth Pros', biz), 'Cable Repair in Austell, GA');
  assert.equal(pagePart('Contact Acworth Garage Door Pros | 5333 Bells Ferry Rd', biz), 'Contact Acworth Garage Door Pros | 5333 Bells Ferry Rd');
  assert.equal(pagePart('Austell GA Garage Door Repair - Acworth Garage Door Pros', biz), 'Austell GA Garage Door Repair');
  assert.equal(fitTitle('Garage Door Repair in Acworth, GA', biz).text, 'Garage Door Repair in Acworth, GA | Acworth Garage Door Pros');
  assert.equal(fitTitle('Garage Door Cable Repair in Acworth, GA', biz).text, 'Garage Door Cable Repair in Acworth, GA | Garage Door Pros');
  assert.equal(fitTitle('Emergency Garage Door Repair in Holly Springs, GA | Fast Help', biz).text, 'Emergency Garage Door Repair in Holly Springs, GA');
  const long = fitTitle('An Extremely Long Garage Door Title That Has No Separator At All Anywhere In It', biz);
  assert.ok(long.text.length <= 60 && !long.text.includes('…'));
  const d = fitDescription('word '.repeat(60));
  assert.ok(d.text.length <= 158 && d.cut);
});

test('home order: services, how it works, who we are, then the rest', () => {
  const o = HOME_ORDER;
  assert.deepEqual(o.slice(0, 3), ['services', 'how', 'about']);
  assert.ok(o.indexOf('expect') < o.indexOf('gallery'));
  assert.equal(o[o.length - 1], 'faq');
  assert.equal(new Set(o).size, o.length);
});

test('every variant, with its own colour or any other, meets AA contrast', () => {
  for (const name of THEME_NAMES) {
    const T = THEMES[name];
    assert.ok(contrast(T.ink, T.paper) >= 7, `${name} ink`);
    assert.ok(contrast(T.muted, T.paper) >= 4.5 && contrast(T.muted, T.surface) >= 4.5, `${name} muted`);
    assert.ok(contrast(T.nightText, T.night) >= 4.5, `${name} night text`);
    for (const c of [T.brand, '#FF6B35', '#FFD400', '#1E3A8A', '#22C55E', '#FFFFFF', '#000000', 'bad']) {
      const t = themeTokens(name, c);
      assert.ok(contrast(t['--brand-ink'], T.surface) >= 4.5, `${name} ${c} ink`);
      assert.ok(contrast(t['--brand-ink-paper'], T.paper) >= 4.5, `${name} ${c} ink on paper`);
      assert.ok(contrast(t['--brand-on-night'], T.night) >= 4.5, `${name} ${c} on night`);
    }
  }
});

test('theme: settings win, else a stable pick from the domain', () => {
  assert.equal(themeFor('x.com', 'variant-4'), 'variant-4');
  assert.equal(themeFor('x.com', 'nope'), themeFor('x.com'));
  assert.equal(themeFor('acworthgaragedoorpros.com'), themeFor('acworthgaragedoorpros.com'));
  const seen = new Set(['a.com', 'b.com', 'c.com', 'd.com', 'e.com', 'f.com', 'g.com', 'h.com', 'i.com', 'j.com'].map((d) => themeFor(d)));
  assert.ok(seen.size >= 3, 'domains spread across themes');
});

test('home page: every section has a different design on each of the 10 variants', () => {
  assert.equal(THEME_NAMES.length, 10);
  for (const part of HOME_PARTS) {
    const used = THEME_NAMES.map((n) => themeVariants(n)[part]);
    assert.equal(new Set(used).size, 10, `${part}: ${used.join(' ')}`);
  }
  // variant-1 (Acworth, as approved) uses every base design.
  assert.ok(Object.entries(themeVariants('variant-1')).every(([part, v]) => v === PARTS[part][0]));
  // Every design a variant uses is written in the CSS (base designs live in site.css).
  const dir = new URL('../src/design/', import.meta.url);
  const css = [readFileSync(new URL('variants.css', dir), 'utf8'), ...readdirSync(new URL('parts/', dir)).filter((f) => f.endsWith('.css')).map((f) => readFileSync(new URL(`parts/${f}`, dir), 'utf8'))].join('\n');
  for (const [part, options] of Object.entries(PARTS)) {
    for (const o of options.slice(1)) assert.ok(css.includes(`[data-${part}="${o}"]`), `no CSS for ${part}=${o}`);
  }
});

test('variants are named variant-1 … variant-10, each with its own colour', () => {
  assert.deepEqual(THEME_NAMES, Array.from({ length: 10 }, (_, i) => `variant-${i + 1}`));
  const colours = THEME_NAMES.map((n) => THEMES[n].brand);
  assert.equal(new Set(colours).size, 10);
  for (const n of THEME_NAMES) assert.equal(themeTokens(n)['--brand'], THEMES[n].brand.toUpperCase());
  assert.equal(THEMES['variant-1'].brand, '#FF6B35'); // Acworth keeps its look
});

test('"How it works" and "What to expect" never look alike on one site', () => {
  // Step designs and the expect designs with the same shape (user feedback
  // 2026-11-30: a row of cards above a row of cards read as one section twice).
  const LOOKALIKE = {
    line: [], outlined: [], boxed: ['panel'], grid: ['dashed', 'list', 'bubbles'], timeline: ['split', 'column'],
    arrows: ['brand', 'dark', 'icons'], watermark: ['ticks', 'icons'], zigzag: ['split', 'column'], stair: ['panel'], dark: ['dark', 'brand'],
  };
  for (const n of THEME_NAMES) {
    const v = themeVariants(n);
    assert.ok(!LOOKALIKE[v.steps].includes(v.expect), `${n}: steps ${v.steps} vs expect ${v.expect}`);
  }
});

test('markdown escapes HTML and renders lists, bold and links', () => {
  assert.equal(markdown('a < b & **c**'), '<p>a &lt; b &amp; <strong>c</strong></p>');
  assert.equal(markdown('- one\n- [two](/x/)'), '<ul><li>one</li><li><a href="/x/">two</a></li></ul>');
});
