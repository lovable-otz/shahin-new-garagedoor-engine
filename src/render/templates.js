// One template per page type, each in the exact section order of spec §6.
import { escapeHtml as e } from '../util/text.js';
import { markdown } from './markdown.js';
import { icon, doorArt } from './icons.js';
import { callButton, quoteButton } from './layout.js';
import { QUOTE_FORM } from '../../config/quote-form.js';
import * as SX from './sections.js';

// Every top-level section carries data-s="<name>" (the section function's
// name) so a locked site can be updated one section at a time (src/update.js).
const named = (name, html) => (typeof html === 'string' && /^\s*<section\b/.test(html) && !/^\s*<section\b[^>]*\sdata-s=/.test(html)
  ? html.replace(/<section\b/, `<section data-s="${name}"`) : html);
const S = Object.fromEntries(Object.entries(SX).map(([k, fn]) => [k, typeof fn !== 'function' || k === 'compose' || k === 'C' ? fn : (...a) => {
  const r = fn(...a);
  return r && typeof r === 'object' && typeof r.html === 'function' ? { ...r, html: (t) => named(k, r.html(t)) } : named(k, r);
}]));

const { C } = S;

// ---------- 6.1 Home ----------
// Fixed story order (user decision 2026-11-30, replaces the per-site
// shuffle): lead with the services, then how it works, then who we are,
// then the supporting sections. Still kept from §6.1: hero first, trust bar
// right after it, Gallery after What to expect, FAQ right before the closing
// CTA. Changed (user decisions 2026-11-30): About ("Who we are") moves up
// from before the FAQ; no mid-page CTA band; "About our work" (the home
// file's own sections) sits right after Service areas, so From the blog
// now follows it instead of following Service areas directly.
// Sections with no data (brands, reviews, …) drop out and the rest close up.
export const HOME_ORDER = ['services', 'how', 'about', 'stats', 'expect', 'gallery', 'areas', 'work', 'blog', 'reviews', 'brands', 'faq'];

// "Who we are" is reused on inner pages (right above "What to expect") ONLY
// when the home page shows it (user decision 2026-12-02): same function, same
// data, and only while the home order has it. A site whose home page has no
// "Who we are" (no About data) gets it nowhere; the QA gate checks this.
const whoSection = (site) => (HOME_ORDER.includes('about') ? S.aboutHighlights(site) : '');

// The home page's sections, by HOME_ORDER name (also used by /about/).
function homeUnits(site, page, ctx) {
  return {
    services: () => [S.servicesGrid(site, {
      eyebrow: 'Our services',
      title: `Garage door services in ${site.business.city}`,
      lead: `Every garage door service we offer in ${site.business.city}, each with its own page.`,
      foot: site.has.services ? { url: site.urls.cityHub, label: `All services in ${site.business.city}` } : null,
    })],
    how: () => [S.howItWorks()],
    about: () => [S.aboutHighlights(site)],
    stats: () => [S.stats(site)],
    expect: () => [S.whatToExpect()],
    gallery: () => [S.gallery(site, ctx)],
    areas: () => [S.areaCards(site, { eyebrow: 'Service areas', title: `Communities we serve near ${site.business.city}`, note: false })],
    work: () => [S.aboutWork(site, page)],
    blog: () => [S.fromBlog(site, ctx)],
    reviews: () => [S.reviews(site)],
    brands: () => [S.brandsBar(site)],
    faq: () => [S.faq(page.faq, { title: `Garage door questions from ${site.business.city}` })],
  };
}

function home(site, page, ctx) {
  const units = homeUnits(site, page, ctx);
  return [
    S.homeHero(site, page, ctx),
    S.trustBar(site),
    S.compose(HOME_ORDER.flatMap((u) => units[u]())),
    S.closingCta(site),
  ].join('\n');
}

// /about/ (user decision 2026-12-02): page header, trust bar, the About text
// (numbered blocks + "At a glance"), then the HOME page's sections in the home
// order (the page's own FAQ in the FAQ slot). Left out because they would
// repeat text: "Who we are" (an excerpt of this page, linking to itself) and
// "About our work" (it shows the page's own sections as tiles).
const ABOUT_SKIP = new Set(['about', 'work']);
function aboutPage(site, page, ctx) {
  const units = homeUnits(site, page, ctx);
  return [
    S.pageHero(site, page, ctx, { media: ctx.img.cta(), eyebrow: `About ${site.business.name}` }),
    S.trustBar(site),
    S.compose([
      wrapC(S.aboutStory(site, page)),
      ...HOME_ORDER.filter((u) => !ABOUT_SKIP.has(u)).flatMap((u) => units[u]()),
    ], 'paper'),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.2 Content pages ----------
// No mid CTA banner on any page (user decision 2026-11-30, spec §6.2 row 7).
const MATRIX = {
  //               trust what  how  exp  stats gal  brands grid  areas rev  more
  about:          [1,    0,    1,   1,   1,    1,   0,     1,    0,    1,   0],
  service:        [1,    0,    1,   1,   1,    1,   1,     1,    1,    1,   0],
  suburb:         [1,    1,    1,   1,   1,    1,   0,     2,    0,    1,   0],
  subsvc:         [1,    0,    1,   1,   1,    1,   0,     0,    0,    1,   1],
  post:           [0,    0,    1,   1,   0,    0,   0,     1,    0,    0,   0],
};
MATRIX.financing = MATRIX.about;
MATRIX['maintenance-plans'] = MATRIX.about;

function content(site, page, ctx) {
  const [trust, what, how, exp, stats, gal, brands, grid, areas, rev, more] = MATRIX[page.kind];
  let media = null;
  if (page.kind === 'service') media = ctx.img.service(page.service.id);
  else if (page.kind === 'subsvc') media = ctx.img.service(page.service.id) || ctx.img.area(page.suburb.slug);
  else if (page.kind === 'suburb') media = ctx.img.area(page.suburb.slug);
  else if (page.kind === 'post') media = ctx.img.blog(page.guide.slug);
  else if (page.kind === 'about') media = ctx.img.cta();
  const eyebrow = {
    service: `${site.business.city}, ${site.business.state}`,
    suburb: `Serving ${page.suburb?.name}, ${site.business.state}`,
    subsvc: `${page.suburb?.name} · ${page.service?.name}`,
    post: 'Homeowner guide',
    about: `About ${site.business.name}`,
  }[page.kind];
  const showGrid = grid === 1 || (grid === 2 && !page.suburb?.services.length);
  return [
    S.pageHero(site, page, ctx, { media, eyebrow }),
    trust ? S.trustBar(site) : '',
    S.compose([
      what ? S.suburbServices(site, page) : '',
      // /about/: the text as numbered blocks beside an "At a glance" panel
      // (user decision 2026-12-01); other content pages keep text + sidebar.
      wrapC(page.kind === 'about' ? S.aboutStory(site, page) : S.mainText(site, page)),
      how ? S.howItWorks() : '',
      // "Who we are" right above "What to expect" wherever it is reused (user
      // decision 2026-12-02) — not on /about/ itself, which it would repeat.
      exp && page.kind !== 'about' ? whoSection(site) : '',
      exp ? S.whatToExpect() : '',
      stats ? S.stats(site) : '',
      gal ? S.gallery(site, ctx) : '',
      brands ? S.brandsBar(site) : '',
      showGrid ? S.servicesGrid(site, { current: page.url, title: page.kind === 'service' ? `All garage door services in ${site.business.city}` : undefined }) : '',
      areas ? S.areaCards(site, {
        eyebrow: 'Service areas',
        title: `Where we provide ${page.service?.name.toLowerCase()} near ${site.business.city}`,
        lead: `${page.service?.name} in each community we serve around ${site.business.city}.`,
        focus: page.service,
        note: false,
      }) : '',
      (page.kind === 'service' || page.kind === 'subsvc') ? S.guidesForService(site, ctx, page.service) : '',
      rev ? S.reviews(site) : '',
      more ? S.moreInSuburb(site, page) : '',
      wrapC(S.faq(page.faq, { title: 'Common questions' })),
    ], 'paper'),
    S.closingCta(site),
  ].join('\n');
}

// Mark a toned section's output as content-derived (for the QA claim check).
function wrapC(section) {
  if (!section) return '';
  return { tone: true, html: (tone) => C(section.html(tone)) };
}

// ---------- 6.2 Blog post (article layout, user decision 2026-11-30) ----------
// Spec §6.2 post column: breadcrumbs, page hero, main text + sidebar items,
// how it works, what to expect, services grid, FAQ, closing CTA (no trust
// bar, no mid CTA). Sidebar items: contents + call card beside the text,
// services and nearby areas after it; plus "Keep reading" guides.
function postPage(site, page, ctx) {
  return [
    S.postHero(site, page, ctx),
    S.compose([
      S.postBody(site, page),
      S.fromBlog(site, ctx, { exclude: page.url, like: page.guide.slug, eyebrow: 'Keep reading', title: `More guides for ${site.business.city} homes` }),
      S.howItWorks(),
      whoSection(site),
      S.whatToExpect(),
      S.servicesGrid(site),
      wrapC(S.faq(page.faq, { title: 'Questions about this' })),
    ], 'paper'),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.3 City hub ----------
function cityHub(site, page, ctx) {
  const b = site.business;
  const coverage = site.suburbs.length
    ? S.areaCards(site, { eyebrow: 'Coverage', title: `${b.city} and the ${site.suburbs.length} nearby ${site.suburbs.length === 1 ? 'community' : 'communities'} we cover` })
    : { tone: true, html: (tone) => `<section data-s="areaCards" class="section tone-${tone}"><div class="wrap"><div class="section-head"><p class="eyebrow">Coverage</p><h2>Serving ${e(b.city)} &amp; nearby</h2><p class="lead">We work across ${e(b.city)}, ${e(b.state)}. Ask us about your address when you call or request a quote.</p></div></div></section>` };
  return [
    S.pageHero(site, page, ctx, { media: ctx.img.cta(), eyebrow: `${b.city}, ${b.state}`, sub: page.sub, facts: [
      site.services.length ? { value: String(site.services.length), label: site.services.length === 1 ? 'garage door service' : 'garage door services' } : null,
      site.suburbs.length ? { value: String(site.suburbs.length), label: site.suburbs.length === 1 ? 'nearby community' : 'nearby communities' } : null,
      { value: b.city, label: `home base, ${b.state}` },
    ].filter(Boolean) }),
    S.trustBar(site),
    S.compose([
      S.servicesGrid(site, { eyebrow: 'Services', title: `Garage door services in ${b.city}` }),
      coverage,
      // "Who we are" right above "What to expect" (user decision 2026-12-02).
      S.howItWorks(), whoSection(site), S.whatToExpect(), S.stats(site), S.reviews(site),
    ]),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.4 Service areas ----------
// Spec §6.4 order (CTA banner removed by user decision): hero with facts,
// trust bar, coverage as photo cards, the hub text as a designed two-column
// story (first two sections joined, per spec), what to expect, reviews,
// home FAQ, closing CTA.
function serviceAreasPage(site, page, ctx) {
  const b = site.business;
  const secs = page.sections || [];
  const joined = secs.length >= 2 ? [{ h2: secs[0].h2, body: `${secs[0].body}\n\n${secs[1].body}` }, ...secs.slice(2)] : secs;
  const n = site.suburbs.length;
  const facts = [
    { value: String(n), label: n === 1 ? 'community served' : 'communities served' },
    site.services.length ? { value: String(site.services.length), label: site.services.length === 1 ? 'garage door service' : 'garage door services' } : null,
    { value: b.city, label: `home base, ${b.state}` },
  ].filter(Boolean);
  return [
    S.pageHero(site, page, ctx, { media: ctx.img.heroSmall() || ctx.img.cta(), eyebrow: `Around ${b.city}, ${b.state}`, facts }),
    S.trustBar(site),
    S.compose([
      S.areaCards(site),
      wrapC(S.areaStory(site, joined)),
      whoSection(site), S.whatToExpect(), S.reviews(site), wrapC(S.faq(site.homeFaq)),
    ]),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.5 Contact ----------
const REACH = [
  ['Call or send the form', 'Use the phone number or the quote form and tell us what the door is doing.'],
  ['We confirm the visit', 'We get back to you to set a time that works.'],
  ['We look at the door', 'Diagnosis first, then a clear plan before any work starts.'],
];
function contact(site, page, ctx) {
  const b = site.business;
  const where = b.address || `${b.city}, ${b.state}`;
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(where)}&output=embed`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(where)}`;
  // Phone first and biggest (only when real); with no phone the dark card
  // asks for a quote instead.
  const lead = b.phone
    ? `<div class="contact-main">${icon('phone')}<div><small>Call us</small><a class="contact-number" href="${b.phone.href}">${e(b.phone.display)}</a></div>
    <div class="btn-row">${callButton(site, 'btn btn-primary', 'Call now')}${quoteButton(site, 'btn btn-light')}</div></div>`
    : `<div class="contact-main">${icon('clipboard')}<div><small>Get in touch</small><span class="contact-number">Request a quote</span></div>
    <div class="btn-row">${quoteButton(site, 'btn btn-primary', 'Send the details')}</div></div>`;
  const cards = [
    `<li>${icon('pin')}<div><small>${b.address ? 'Address' : 'Area'}</small><span class="value">${e(where)}</span><a class="text-link" href="${directions}" rel="noopener" target="_blank">Get directions ${icon('arrow')}</a></div></li>`,
    b.email ? `<li>${icon('mail')}<div><small>Email</small><a class="value" href="mailto:${e(b.email)}">${e(b.email)}</a></div></li>` : '',
    b.hours ? `<li>${icon('clock')}<div><small>Hours</small><span class="value">${e(b.hours)}</span></div></li>` : '',
  ].join('');
  const details = `<section data-s="contactTop" class="section tone-paper contact-top"><div class="wrap">
  ${S.breadcrumbs(page)}
  <div class="contact-grid">
    <div class="contact-intro">
      <p class="eyebrow">Contact ${e(b.name)}</p>
      ${C(`<h1>${e(page.h1)}</h1>${page.file?.json.meta ? `<p class="lead">${e(page.file.json.meta)}</p>` : ''}`)}
      ${lead}
      <ul class="contact-list">${cards}</ul>
    </div>
    <div class="map-card">
      <iframe src="${mapSrc}" title="Map: ${e(where)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
      <div class="map-chip">${icon('pin')}<span><b>${e(b.name)}</b>${e(b.city)}, ${e(b.state)}</span></div>
    </div>
  </div>
</div></section>`;
  const hasReach = (page.sections || []).some((s) => /how to reach/i.test(s.h2));
  const reach = hasReach ? '' : { tone: true, html: (tone) => `<section data-s="reach" class="section tone-${tone}"><div class="wrap"><div class="section-head"><p class="eyebrow">How to reach us</p><h2>Three steps to a booked visit</h2></div><ol class="reach-steps">${REACH.map(([t, d]) => `<li><h3>${e(t)}</h3><p>${e(d)}</p></li>`).join('')}</ol></div></section>` };
  const urgent = { tone: true, html: (tone) => `<section data-s="urgent" class="section tone-${tone}"><div class="wrap"><div class="urgent">${icon('bolt')}<div><h2>Door stuck open or won't close?</h2><p>Keep clear of the door and don't force it. ${b.phone ? 'Call us and describe what you see.' : 'Send us the details and we will get back to you.'}</p></div><div class="btn-row">${callButton(site)}${quoteButton(site, b.phone ? 'btn btn-outline' : 'btn btn-primary')}</div></div></div></section>` };
  // The contact file's own sections as tiles (spec §6.5 row 5: contact text).
  const text = S.infoTiles(site, page.sections, {
    eyebrow: 'Before you call',
    title: 'Good to know before you get in touch',
    lead: `How we handle calls and visits around ${b.city}.`,
    label: 'Before you call',
    id: 'rp-contact',
  });
  return [
    details,
    S.trustBar(site),
    S.compose([reach, wrapC(text), urgent, S.areaCards(site, { eyebrow: 'Service areas', title: `Communities we serve near ${b.city}`, note: false }), wrapC(S.faq(site.homeFaq))], 'white'),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.6 Request a quote ----------
// Spec §6.6 order. Left: city/state, H1, lead, what happens next, the 2–3
// points, a call card (only with a real phone). Right: the form in a card.
// The quote file's sections render as tiles, not a wall of text.
const NEXT = [
  ['Send the form', 'Tell us what the door is doing and where you are.'],
  ['We get back to you', 'We confirm the details and set a time for the visit.'],
  ['We look at the door', 'Diagnosis first, then a clear plan before any work starts.'],
];
function quote(site, page, ctx) {
  const b = site.business;
  const points = [
    'Diagnosis first, then a clear plan before any work starts',
    `Local service across ${b.city}${site.suburbs.length ? ' and nearby communities' : ''}`,
  ];
  if (site.claims.freeEstimate) points.push('Free estimates');
  const src = `${QUOTE_FORM.url}?domain=${encodeURIComponent(b.domain)}`;
  const formId = QUOTE_FORM.url.split('/').pop();
  const intro = `<section data-s="quoteTop" class="tone-paper quote-top"><div class="wrap">
  ${S.breadcrumbs(page)}
  <div class="quote-grid">
    <div class="quote-intro">
      <p class="eyebrow">${e(b.city)}, ${e(b.state)}</p>
      ${C(`<h1>${e(page.h1)}</h1>${page.file?.json.meta ? `<p class="lead">${e(page.file.json.meta)}</p>` : ''}`)}
      <ul class="points">${points.map((p) => `<li>${icon('check')}<span>${e(p)}</span></li>`).join('')}</ul>
      <div class="next-steps"><p class="next-title">What happens next</p>
        <ol>${NEXT.map(([t, d]) => `<li><b>${e(t)}</b><span>${e(d)}</span></li>`).join('')}</ol>
      </div>
      ${b.phone ? `<div class="quote-phone">${icon('phone')}<div><small>Prefer to talk it through?</small><a href="${b.phone.href}">${e(b.phone.display)}</a></div>${callButton(site, 'btn btn-primary', 'Call now')}</div>` : ''}
    </div>
    <div class="form-card">
      <div class="form-head">
        <div class="form-stripe" aria-hidden="true"></div>
        <h2>Your quote request</h2>
        <p>Tell us about the door and where you are${b.phone ? `, or call <a href="${b.phone.href}">${e(b.phone.display)}</a>` : ''}.</p>
      </div>
      <div class="form-frame">
        <p class="form-loading" aria-hidden="true">Loading the form…</p>
        <iframe src="${src}" id="inline-${formId}" title="${e(QUOTE_FORM.name)}" style="height:${QUOTE_FORM.height}px" data-layout="{'id':'INLINE'}" data-trigger-type="alwaysShow" data-activation-type="alwaysActivated" data-deactivation-type="neverDeactivate" data-form-name="${e(QUOTE_FORM.name)}" data-height="${QUOTE_FORM.height}" data-layout-iframe-id="inline-${formId}" data-form-id="${formId}"></iframe>
      </div>
    </div>
  </div>
</div></section>
<script src="${QUOTE_FORM.script}" defer></script>`;
  const text = S.infoTiles(site, page.sections, {
    eyebrow: 'Before you request',
    title: 'What to know about our quotes',
    lead: `How we work out a price, and what we will and won't do, around ${b.city}.`,
    label: 'About our quotes',
    id: 'rp-quote',
  });
  return [
    intro,
    S.compose([wrapC(text)], 'white'),
    S.trustBar(site),
    S.compose([whoSection(site), S.whatToExpect(), S.servicesGrid(site), S.reviews(site), wrapC(S.faq(site.homeFaq))]),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.7 Garage doors ----------
const STYLES = [
  ['sectional', 'Sectional', 'traditional', 'Hinged horizontal sections that roll up on tracks overhead. The most common residential door, made in steel, aluminum, wood or composite.'],
  ['carriage', 'Carriage-style', 'traditional', 'Styled like old swing-out carriage-house doors, with decorative hardware and optional windows, but opens overhead like a sectional door.'],
  ['modern-flush', 'Modern flush', 'modern', 'Smooth, flat panels with no raised pattern, for clean lines on contemporary houses. Often steel or aluminum composite.'],
  ['full-view', 'Full-view', 'modern', 'An aluminum frame with glass or polycarbonate panels that lets daylight into the garage.'],
  ['raised-panel', 'Raised panel', 'traditional', 'Rectangular raised panels pressed into each section. A classic look that suits most traditional homes.'],
  ['commercial', 'Commercial', 'commercial', 'Rolling steel, sectional and high-lift doors built for wider openings and many more cycles a day.'],
];
const COMPARE = [
  ['Sectional', 'Clean horizontal panels', 'Steel, aluminum, wood, composite', 'Low (steel), higher (wood)', 'Most homes'],
  ['Carriage-style', 'Barn-door look, decorative hardware', 'Steel with wood-look overlay, wood, composite', 'Low to moderate', 'Craftsman, farmhouse, traditional'],
  ['Modern flush', 'Smooth, flat face', 'Steel, aluminum composite', 'Low', 'Contemporary houses'],
  ['Full-view', 'Glass panels, lots of light', 'Aluminum with glass or polycarbonate', 'Moderate (glass cleaning)', 'Modern homes, workshops'],
  ['Raised panel', 'Classic raised rectangles', 'Steel, wood', 'Low (steel), higher (wood)', 'Traditional homes'],
  ['Commercial', 'Rolling or sectional, built for use', 'Heavy-gauge steel, aluminum', 'Depends on cycles', 'Shops, warehouses, businesses'],
];
const PRIMER = [
  ['layers', 'What insulation is', 'A layer of polystyrene or polyurethane foam inside the door panels. Non-insulated doors are a single steel skin.'],
  ['thermo', 'What R-value means', 'R-value measures how well the door slows heat moving through it. A higher number means more resistance.'],
  ['door', 'When it matters most', 'Attached garages, rooms built over the garage, and garages used as workshops benefit the most from an insulated door.'],
  ['gauge', 'The side benefits', 'Insulated doors tend to be stiffer and quieter when they run, because the foam backs up the steel skin.'],
];
function garageDoors(site, page, ctx) {
  const b = site.business;
  const styles = ctx.img.doorStyles();
  const styleImg = (key) => styles.get(key) || (key === 'raised-panel' ? styles.get('wood-look') : null);
  const cards = STYLES.map(([key, name, group, text]) => {
    const img = styleImg(key);
    return `<article class="style-card" data-style-group="${group}"><div class="style-media">${img ? S.picture(img, { sizes: '(max-width: 860px) 100vw, 33vw' }) : `<div class="door-art">${doorArt(key)}</div>`}</div><div class="style-body"><span class="tag">${e(group)}</span><h3>${e(name)}</h3><p>${e(text)}</p></div></article>`;
  }).join('');
  const doorStyles = { tone: true, html: (tone) => `<section data-s="doorStyles" class="section tone-${tone}"><div class="wrap"><div class="section-head"><p class="eyebrow">Door styles</p><h2>The door styles we install</h2><p class="lead">Filter by the look you are after.</p></div>
<div class="filters" data-filters role="group" aria-label="Filter door styles">${[['all', 'All styles'], ['traditional', 'Traditional'], ['modern', 'Modern'], ['commercial', 'Commercial']].map(([v, l], i) => `<button type="button" data-filter="${v}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>
<div class="grid">${cards}</div></div></section>` };
  const compare = { tone: true, html: (tone) => `<section data-s="compare" class="section tone-${tone}"><div class="wrap"><div class="section-head"><p class="eyebrow">Style comparison</p><h2>How the styles compare</h2></div>
<div class="table-scroll"><table class="compare"><thead><tr><th scope="col">Style</th><th scope="col">Look</th><th scope="col">Common materials</th><th scope="col">Upkeep</th><th scope="col">Suits</th></tr></thead><tbody>${COMPARE.map((r) => `<tr><th scope="row">${e(r[0])}</th>${r.slice(1).map((c) => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></section>` };
  const primer = { tone: true, html: (tone) => `<section data-s="primer" class="section tone-${tone}"><div class="wrap"><div class="section-head"><p class="eyebrow">Insulation primer</p><h2>Insulated or not?</h2><p class="lead">What insulation does in a garage door, and when it is worth having.</p></div>
<div class="primer">${PRIMER.map(([i, t, d]) => `<div class="card">${icon(i, 'card-icon')}<h3>${e(t)}</h3><p>${e(d)}</p></div>`).join('')}</div></div></section>` };
  const years = Number(site.claims.warrantyYears);
  const warranty = years > 0 ? { tone: true, html: (tone) => `<section data-s="warranty" class="section tone-${tone}"><div class="wrap"><div class="warranty">${icon('check', 'card-icon')}<div><h2>${years}-year warranty</h2><p>${e(site.claims.warrantyText || `Covered for ${years} years.`)}</p></div></div></div></section>` } : '';
  return [
    S.pageHero(site, page, ctx, { media: styleImg('sectional') || styleImg('carriage'), eyebrow: `${b.city}, ${b.state}`, sub: `Sectional, carriage-style, modern, full-view, raised-panel and commercial doors: what each looks like, how they compare, and what insulation adds.` }),
    S.compose([doorStyles, compare, primer, S.brandsBar(site), S.howItWorks(), warranty, S.gallery(site, ctx), S.reviews(site), wrapC(S.faq(site.homeFaq))]),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.8 Blog index ----------
// Spec §6.8 order: hero, posts (first guide featured, then the rest),
// service areas, services, closing CTA. Reading times are real word counts.
// Fill every row of a 3-across grid: leftovers become half-width cards at
// the top (5 → 2 + 3, 4 → 2 + 2, 7 → 2 + 2 + 3).
const wideCount = (n) => (n % 3 === 2 ? 2 : n % 3 === 1 ? Math.min(n, 4) : 0);
function blog(site, page, ctx) {
  const b = site.business;
  const [first, ...rest] = site.guides;
  const n = site.guides.length;
  const avg = Math.max(1, Math.round(site.guides.reduce((a, g) => a + (g.minutes || 0), 0) / n));
  const facts = [
    { value: String(n), label: n === 1 ? 'homeowner guide' : 'homeowner guides' },
    { value: `${avg} min`, label: 'average read' },
    { value: 'Local', label: `written for ${b.city}, ${b.state} homes` },
  ];
  const posts = { tone: true, html: (tone) => `<section data-s="blogList" class="section tone-${tone} blog-list"><div class="wrap">
  <h2 class="sr-only">Featured guide</h2>
  ${S.featuredPost(first, ctx)}
  ${rest.length ? `<div class="section-head blog-more"><p class="eyebrow">All guides</p><h2>More guides for ${e(b.city)} homes</h2></div>
  <div class="guide-grid">${rest.map((g, i) => `<div class="${i < wideCount(rest.length) ? 'gg-wide' : 'gg-third'}">${S.postCard(g, ctx)}</div>`).join('')}</div>` : ''}
</div></section>` };
  return [
    S.pageHero(site, page, ctx, { eyebrow: 'Homeowner guides', sub: `Plain-language guides on the garage door problems we see around ${b.city}: what causes them, what you can check yourself, and when to call.`, buttons: false, facts }),
    S.compose([posts, S.areaCards(site, { eyebrow: 'Service areas', title: `Communities we serve near ${b.city}`, note: false }), S.servicesGrid(site)]),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.9 FAQ ----------
// Spec §6.9 order: breadcrumbs, FAQ list (H1 = file h1, lead = file meta, all
// questions), FAQ text, services, closing CTA. Designed (user decision
// 2026-12-01): a page header with real counts, the questions in the site's
// FAQ design, the file's longer text as "Read more" tiles.
function faqPageTpl(site, page, ctx) {
  const b = site.business;
  const qs = page.faq || [];
  const secs = (page.sections || []).filter((x) => x.body);
  const facts = [
    { value: String(qs.length), label: qs.length === 1 ? 'question answered' : 'questions answered' },
    secs.length ? { value: String(secs.length), label: secs.length === 1 ? 'topic in more detail' : 'topics in more detail' } : null,
    { value: b.city, label: `answers for ${b.state} homeowners` },
  ].filter(Boolean);
  const text = S.infoTiles(site, secs, {
    eyebrow: 'In more detail',
    title: 'The longer answers',
    lead: `How we handle calls, quotes and repairs around ${b.city}, in full.`,
    label: 'In more detail',
    id: 'rp-faq',
  });
  return [
    S.pageHero(site, page, ctx, { eyebrow: `${b.city} FAQ`, facts }),
    S.compose([wrapC(S.faq(qs, { eyebrow: 'Quick answers', title: 'The questions we hear most' })), wrapC(text), S.servicesGrid(site)], 'paper'),
    S.closingCta(site),
  ].join('\n');
}

// ---------- 6.10 Legal ----------
// Breadcrumbs + one block with the H1 and the file's sections; no marketing
// sections (spec). Designed as a document with an "On this page" list.
function legal(site, page) {
  return S.legalDoc(site, page);
}

// ---------- Reviews (only with real data) ----------
function reviewsPage(site, page, ctx) {
  return [S.pageHero(site, page, ctx, {}), S.compose([S.reviews(site)]), S.closingCta(site)].join('\n');
}

export const TEMPLATES = {
  home, about: aboutPage, service: content, suburb: content, subsvc: content, post: postPage,
  financing: content, 'maintenance-plans': content,
  'city-hub': cityHub, 'service-areas': serviceAreasPage, contact, quote, 'garage-doors': garageDoors,
  blog, faq: faqPageTpl, legal, reviews: reviewsPage,
};

// 404: a door illustration, the way back, and real links into the site
// (every link comes from the page list, so none can be dead).
export function notFound(site) {
  const b = site.business;
  const col = (title, ic, links, all) => (links.length ? `<div class="nf-col">${icon(ic, 'nf-icon')}<h2>${e(title)}</h2><ul>${links.map((l) => `<li><a href="${l.url}">${e(l.name)}</a></li>`).join('')}</ul>${all ? `<a class="text-link" href="${all.url}">${e(all.name)} ${icon('arrow')}</a>` : ''}</div>` : '');
  const company = [
    site.has.about && { name: 'About us', url: site.urls.about },
    site.has.faq && site.byUrl.has(site.urls.faq) && { name: 'FAQ', url: site.urls.faq },
    { name: 'Contact', url: site.urls.contact },
    { name: 'Request a quote', url: site.urls.quote },
  ].filter(Boolean);
  return `<section data-s="notFound" class="not-found"><div class="wrap">
  <div class="nf-top">
    <div class="nf-text">
      <p class="eyebrow">Error 404</p>
      <h1>That page isn't here</h1>
      <p class="lead">The link may be old, or the page may have moved. These will get you back on track.</p>
      <div class="btn-row"><a class="btn btn-primary" href="/">Back to the home page</a>${b.phone ? callButton(site, 'btn btn-outline') : quoteButton(site)}</div>
    </div>
    <div class="nf-art" aria-hidden="true"><div class="door-art">${doorArt('sectional')}</div><span class="nf-code">404</span></div>
  </div>
  <div class="nf-links">
    ${col('Services', 'tools', site.services.slice(0, 6).map((x) => ({ name: x.name, url: x.url })), site.has.services ? { name: 'All services', url: site.urls.cityHub } : null)}
    ${col('Service areas', 'pin', site.suburbs.slice(0, 6).map((x) => ({ name: x.name, url: x.url })), site.has.suburbs ? { name: 'All service areas', url: site.urls.serviceAreas } : null)}
    ${col('Homeowner guides', 'book', site.guides.slice(0, 4).map((g) => ({ name: g.short, url: g.url })), site.has.blog ? { name: 'All guides', url: site.urls.blog } : null)}
    ${col(b.name, 'chat', company, null)}
  </div>
</div></section>`;
}
