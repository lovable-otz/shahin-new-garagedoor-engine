// Every section used by the templates (spec §5 standard texts + §6 tables).
// A section returns '' when its "hidden when" rule applies. Sections that
// take a tone return { tone: true, html(tone) } so templates can alternate
// backgrounds after the per-site shuffle.
import { escapeHtml as e, slugify } from '../util/text.js';
import { markdown, inline, firstParagraph } from './markdown.js';
import { icon, SERVICE_ICONS, doorArt } from './icons.js';
import { callButton, quoteButton } from './layout.js';

const toned = (fn) => ({ tone: true, html: fn });
// Content-derived text is wrapped in markers so the QA claim check can tell
// generator text (must never claim) from content text (reported only).
export const C = (html) => (html ? `<!--c-->${html}<!--/c-->` : '');
const head = ({ eyebrow, title, lead, center = false, level = 'h2', id }) => `<div class="section-head${center ? ' center' : ''}">
  ${eyebrow ? `<p class="eyebrow">${e(eyebrow)}</p>` : ''}
  <${level}${id ? ` id="${id}"` : ''}>${e(title)}</${level}>
  ${lead ? `<p class="lead">${e(lead)}</p>` : ''}
</div>`;
const wrapSection = (tone, inner, extra = '') => `<section class="section tone-${tone}${extra}"><div class="wrap">${inner}</div></section>`;
export const picture = (img, { cls = '', sizes = '100vw', eager = false } = {}) => (img
  ? `<img${cls ? ` class="${cls}"` : ''} src="${img.src}"${img.srcset ? ` srcset="${img.srcset}" sizes="${sizes}"` : ''} width="${img.width}" height="${img.height || Math.round(img.width * 0.66)}" alt="${e(img.alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`
  : '');

// Compose a list of sections, alternating paper/white backgrounds for the
// toned ones so the shuffled order still reads as distinct bands.
export function compose(list, start = 'paper') {
  let tone = start;
  return list.filter(Boolean).map((s) => {
    if (typeof s === 'string') return s;
    const html = s.html(tone);
    tone = tone === 'paper' ? 'white' : 'paper';
    return html;
  }).join('\n');
}

// ---------- Breadcrumbs (spec §4.2) ----------
export function breadcrumbs(page) {
  if (!page.crumbs) return '';
  const items = page.crumbs.map((c, i) => (i === page.crumbs.length - 1
    ? `<li><span aria-current="page">${e(c.name)}</span></li>`
    : `<li><a href="${c.url}">${e(c.name)}</a></li>`)).join('');
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}

// ---------- Heroes ----------
export function homeHero(site, page, ctx) {
  const b = site.business;
  const hero = ctx.img.hero();
  return `<section class="hero">
  ${hero ? `<div class="hero-media">${picture(hero, { eager: true })}</div>` : ''}
  <div class="wrap">
    <div class="hero-inner">
      <p class="eyebrow">${e(b.city)}, ${e(b.state)} · Garage door service</p>
      <h1>${e(page.h1)}</h1>
      ${page.sub ? C(`<p class="hero-sub">${e(page.sub)}</p>`) : ''}
      <div class="btn-row">${callButton(site)}${quoteButton(site, 'btn btn-light')}</div>
    </div>
  </div>
</section>`;
}

export function pageHero(site, page, ctx, { media = null, eyebrow, sub, buttons = true, facts = null } = {}) {
  const lead = sub ?? page.file?.json.meta ?? page.sub ?? '';
  return `<section class="page-hero">
  <div class="wrap">
    ${breadcrumbs(page)}
    <div class="page-hero-grid${media ? '' : ' no-media'}">
      <div>
        ${eyebrow ? `<p class="eyebrow">${e(eyebrow)}</p>` : ''}
        ${page.file ? C(`<h1>${e(page.h1)}</h1>`) : `<h1>${e(page.h1)}</h1>`}
        ${lead ? C(`<p class="lead">${e(lead)}</p>`) : ''}
        ${buttons ? `<div class="btn-row">${callButton(site)}${quoteButton(site, site.business.phone ? 'btn btn-outline' : 'btn btn-primary')}</div>` : ''}
        ${facts?.length ? `<ul class="hero-facts">${facts.map((f) => `<li><b>${e(f.value)}</b><span>${e(f.label)}</span></li>`).join('')}</ul>` : ''}
      </div>
      ${media ? `<div class="page-hero-media">${picture(media, { eager: true, sizes: '(max-width: 860px) 100vw, 45vw' })}</div>` : ''}
    </div>
  </div>
</section>`;
}

// ---------- Trust bar (spec §5) ----------
export function trustBar(site) {
  const b = site.business;
  const c = site.claims;
  const items = [['pin', `Serving ${b.city}, ${b.state}${site.suburbs.length ? ' & nearby' : ''}`]];
  if (Number(c.yearsInBusiness) > 0) items.push(['calendar', `${Number(c.yearsInBusiness)} years in business`]);
  if (c.license && c.insured) items.push(['check', 'Licensed & insured']);
  if (Number(c.warrantyYears) > 0) items.push(['check', `${Number(c.warrantyYears)}-year warranty`]);
  if (c.freeEstimate) items.push(['clipboard', 'Free estimates']);
  if (c.noServiceCallFee) items.push(['check', 'No service-call fee']);
  // Neutral lines (standard texts, no claims) fill the bar to four items.
  const neutral = [['search', 'Diagnosis before any work'], ['clipboard', 'Plan explained before we start'], ['chat', 'Straight answers'],
    site.services.length ? ['tools', `${site.services.length} garage door ${site.services.length === 1 ? 'service' : 'services'}`] : null].filter(Boolean);
  while (items.length < 4 && neutral.length) items.push(neutral.shift());
  return `<div class="trustbar"><div class="wrap"><ul>${items.slice(0, 5).map(([i, t]) => `<li>${icon(i)}<span>${e(t)}</span></li>`).join('')}</ul></div></div>`;
}

// ---------- Brands bar (real brands / review badges only) ----------
export function brandsBar(site) {
  const brands = Array.isArray(site.claims.brands) ? site.claims.brands : [];
  const badges = site.reviewBadges;
  if (!brands.length && !badges.length) return '';
  const label = (x) => (typeof x === 'string' ? x : x.name || x.label || '');
  return toned((tone) => wrapSection(tone, `${head({ eyebrow: brands.length ? 'Brands we service' : 'Find us on', title: brands.length ? 'Brands we work on' : 'Review platforms', center: true })}
<ul class="brands">${[...brands, ...badges].map((x) => `<li>${e(label(x))}</li>`).join('')}</ul>`));
}

// ---------- Stats (hidden when fewer than 3) ----------
export function stats(site) {
  if (site.stats.length < 3) return '';
  return toned((tone) => wrapSection(tone, `<h2 class="sr-only">${e(site.business.city)} at a glance</h2><div class="stats">${site.stats.map((s) => `<div class="stat"><b>${e(s.value)}</b><span>${e(s.label)}</span></div>`).join('')}</div>`, ' stats-band'));
}

// ---------- Services ----------
// Every service card is an image card: the service's photo (or a related
// one, see assignServiceImages), else a door illustration so the layout
// never changes.
export function servicesGrid(site, { eyebrow = 'What we do', title, lead, items, current, foot } = {}) {
  const list = items || site.services.map((s) => ({ name: s.name, url: s.url, blurb: s.blurb, id: s.id }));
  if (!list.length) return '';
  const t = title || `Garage door services in ${site.business.city}`;
  return toned((tone) => wrapSection(tone, `${head({ eyebrow, title: t, lead })}
<div class="grid">${list.map((s, i) => {
    const photo = site.media?.serviceCard(s.id);
    const media = photo
      ? picture(photo, { sizes: '(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 300px' })
      : `<div class="door-art">${doorArt(['sectional', 'carriage', 'modern-flush', 'raised-panel', 'full-view'][i % 5])}</div>`;
    return `<article class="card service-card"${s.url === current ? ' aria-current="page"' : ''}>
  <div class="card-media">${media}${icon(SERVICE_ICONS[s.id] || 'wrench', 'card-badge')}</div>
  <div class="card-body">
    <h3><a href="${s.url}">${e(s.name)}</a></h3>
    ${s.blurb ? C(`<p>${e(s.blurb)}</p>`) : ''}
    <span class="text-link" aria-hidden="true">${s.url === current ? 'You are here' : 'View service'} ${icon('arrow')}</span>
  </div>
</article>`;
  }).join('')}</div>
${foot ? `<div class="section-foot"><a class="text-link" href="${foot.url}">${e(foot.label)} ${icon('arrow')}</a></div>` : ''}`));
}

// ---------- How it works (standard text, spec §5) ----------
const STEPS = [
  ["Tell us what's wrong", 'Call or send the quote form and describe what the door is doing: the noise, where it sticks, what changed.'],
  ['On-site diagnosis', 'We look at the whole system first: springs, cables, rollers, track and opener.'],
  ['Clear, up-front plan', 'You hear what is wrong and what we suggest before any work starts. Then you decide.'],
  ['Repaired & tested', 'We make the repair, then run the door through its full travel to check it opens, closes and stops as it should.'],
];
export function howItWorks() {
  return toned((tone) => wrapSection(tone, `${head({ eyebrow: 'How it works', title: 'From first call to a door that works' })}
<ol class="steps">${STEPS.map(([t, d], i) => `<li class="step"><div class="step-num"><span>${String(i + 1).padStart(2, '0')}</span></div><h3>${e(t)}</h3><p>${e(d)}</p></li>`).join('')}</ol>`));
}

// ---------- What to expect (standard text) ----------
const EXPECT = [
  ['search', 'Diagnosis first', 'We find the cause before recommending a fix, so the repair matches the real problem.'],
  ['tools', 'The right part for the door', 'Springs, cables and rollers are matched to your door, not to whatever is on hand.'],
  ['chat', 'Straight answers', "If a repair isn't worth it, we'll say so, and tell you why."],
  ['sparkle', 'Clean, careful work', 'We work tidily around your garage and clear up before we leave.'],
];
export function whatToExpect() {
  return toned((tone) => wrapSection(tone, `${head({ eyebrow: 'What to expect', title: 'How we work on every job' })}
<div class="expect">${EXPECT.map(([i, t, d]) => `<div class="expect-item">${icon(i)}<div><h3>${e(t)}</h3><p>${e(d)}</p></div></div>`).join('')}</div>`, ' expect-section'));
}

// ---------- Gallery (never hidden; gap G6) ----------
const STYLE_NAMES = { sectional: 'Sectional', carriage: 'Carriage-style', 'modern-flush': 'Modern flush', 'full-view': 'Full-view glass', 'raised-panel': 'Raised panel', commercial: 'Commercial', insulated: 'Insulated', 'wood-look': 'Wood-look' };
export function gallery(site, ctx) {
  const photos = ctx.img.gallery();
  const tiles = photos.map((p) => `<figure>${picture(p, { sizes: '(max-width: 860px) 50vw, 25vw' })}</figure>`);
  for (const [key, img] of ctx.img.doorStyles()) {
    if (tiles.length >= 5) break;
    tiles.push(`<figure>${picture(img, { sizes: '(max-width: 860px) 50vw, 25vw' })}<figcaption>${e(STYLE_NAMES[key] || key)} garage door</figcaption></figure>`);
  }
  for (const key of ['sectional', 'carriage', 'modern-flush', 'full-view', 'raised-panel']) {
    if (tiles.length >= 5) break;
    tiles.push(`<figure><div class="door-art">${doorArt(key)}</div><figcaption>${e(STYLE_NAMES[key])} garage door</figcaption></figure>`);
  }
  return toned((tone) => wrapSection(tone, `${head({ eyebrow: 'Gallery', title: 'Doors and work we handle', lead: `Residential and garage door work around ${site.business.city}.` })}
<div class="gallery">${tiles.join('')}</div>
<div class="section-foot"><a class="text-link" href="${site.urls.garageDoors}">See the door styles we install ${icon('arrow')}</a></div>`));
}

// ---------- Community cards (service areas, city hub, service pages) ----------
// Each community as a text card, no photo (user decision 2026-11-30): pin
// badge, service count, its summary, and links to the first few services.
// With `focus` (a service page), each card is about that service in that
// town: the tag names the service and the card links to /<suburb>/<service>/
// with that page's own summary; a town without that service falls back to
// the default card.
export function areaCards(site, { eyebrow = 'Coverage', title, lead, focus = null, note = true } = {}) {
  if (!site.suburbs.length) return '';
  const b = site.business;
  const cards = site.suburbs.map((sub) => {
    const hit = focus ? sub.services.find((x) => x.svc.id === focus.id) : null;
    const href = hit ? hit.url : sub.url;
    const n = sub.services.length;
    const tag = hit ? `${icon(SERVICE_ICONS[focus.id] || 'tools')}${e(focus.short || focus.name)}` : `${icon('tools')}${n} ${n === 1 ? 'service' : 'services'}`;
    const blurb = hit ? hit.file.json.meta : sub.file.json.meta;
    const shown = hit ? [] : sub.services.slice(0, 3);
    const label = hit ? `${focus.name} in ${sub.name}` : `Garage door service in ${sub.name}`;
    return `<article class="area-card">
  <div class="area-body">
    <div class="area-top">${icon('pin', 'area-pin')}<span class="area-tag">${tag}</span></div>
    <h3><a href="${href}">${e(sub.name)}</a></h3>
    ${blurb ? C(`<p>${e(blurb)}</p>`) : ''}
    ${shown.length ? `<ul class="area-svcs">${shown.map((x) => `<li><a href="${x.url}">${e(x.svc.short || x.svc.name)}</a></li>`).join('')}${n > shown.length ? `<li><a class="more" href="${sub.url}">+${n - shown.length} more</a></li>` : ''}</ul>` : ''}
    <a class="text-link area-link" href="${href}" aria-label="${e(label)}">View ${e(sub.name)} ${icon('arrow')}</a>
  </div>
</article>`;
  }).join('');
  const t = title || `${site.suburbs.length} communities we serve around ${b.city}`;
  const l = lead === undefined ? 'Pick your town to see the services we offer there and what we know about its homes.' : lead;
  return toned((tone) => wrapSection(tone, `${head({ eyebrow, title: t, lead: l })}
<div class="area-grid">${cards}</div>
${note
    ? `<div class="section-foot"><p class="area-note">Don't see your area listed? We may still reach you. <a class="text-link" href="${site.urls.quote}">Tell us where you are ${icon('arrow')}</a></p></div>`
    : `<div class="section-foot"><a class="text-link" href="${site.urls.serviceAreas}">All service areas ${icon('arrow')}</a></div>`}`, ' coverage'));
}

// The hub file's sections as a two-column story: a sticky side panel with
// the service photo, and the text in numbered blocks (lead + full text).
// ---------- Story layout: a sticky side panel + numbered text blocks ----------
// /service-areas/ (the hub text) and /about/ (the about text) share it.
// Sentence ends outside markdown links/brackets (so a link is never cut).
function sentences(text) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '[' || ch === '(') depth++;
    else if ((ch === ']' || ch === ')') && depth > 0) depth--;
    else if (depth === 0 && /[.!?]/.test(ch) && /^\s+["'A-Z0-9]/.test(text.slice(i + 1, i + 3))) {
      out.push(text.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}
// One long paragraph → a short lead (first sentence or two) + paragraphs of
// about three sentences. Text and order stay exactly as written.
const isBlock = (p) => /^\s*(?:[-*+]\s|\d+[.)]\s|\||#{1,6}\s|>)/m.test(p);
function storyParas(body) {
  const paras = String(body || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  if (paras.length !== 1 || isBlock(paras[0])) return paras;
  const one = paras[0].replace(/\s*\n\s*/g, ' ');
  if (one.length < 420) return [one];
  const sents = sentences(one);
  if (sents.length < 3) return [one];
  let lead = sents.shift();
  while (lead.length < 80 && sents.length > 2 && lead.length + sents[0].length < 240) lead += ` ${sents.shift()}`;
  const rest = [];
  let cur = '';
  for (const x of sents) {
    cur = cur ? `${cur} ${x}` : x;
    if (cur.length > 340) { rest.push(cur); cur = ''; }
  }
  if (cur) { if (cur.length < 120 && rest.length) rest[rest.length - 1] += ` ${cur}`; else rest.push(cur); }
  return [lead, ...rest];
}
// A section body as a highlighted lead paragraph + the rest (lists and
// tables are never merged or split).
function leadBody(body, leadClass) {
  const paras = storyParas(body);
  if (!paras.length) return '';
  const [first, ...rest] = paras;
  if (isBlock(first)) return markdown(paras.join('\n\n'));
  return `<p class="${leadClass}">${inline(first.replace(/\s*\n\s*/g, ' '))}</p>${markdown(rest.join('\n\n'))}`;
}
function storyBlocks(sections) {
  return sections.map((sec, i) => `<article class="story-block">
    <div class="story-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</div>
    <div class="story-text">
      <h3>${e(sec.h2)}</h3>
      ${leadBody(sec.body, 'story-lead')}
    </div>
  </article>`).join('');
}
const storyLayout = (aside, sections, cls = '') => toned((tone) => `<section class="section tone-${tone} area-story${cls}"><div class="wrap story-grid">
  <aside class="story-aside">${aside}</aside>
  <div class="story-main">${storyBlocks(sections)}</div>
</div></section>`);

export function areaStory(site, sections) {
  if (!sections || !sections.length) return '';
  const b = site.business;
  const photo = site.media?.story();
  return storyLayout(`
    <p class="eyebrow">Around ${e(b.city)}</p>
    <h2>How we cover the area</h2>
    ${photo ? `<div class="story-photo">${picture(photo, { sizes: '(max-width: 980px) 100vw, 380px' })}</div>` : ''}
    <ul class="story-facts">
      <li>${icon('map')}<span>Based in <b>${e(b.city)}, ${e(b.state)}</b></span></li>
      ${site.suburbs.length ? `<li>${icon('pin')}<span><b>${site.suburbs.length}</b> nearby ${site.suburbs.length === 1 ? 'community' : 'communities'}</span></li>` : ''}
      ${site.services.length ? `<li>${icon('tools')}<span><b>${site.services.length}</b> garage door ${site.services.length === 1 ? 'service' : 'services'}</span></li>` : ''}
    </ul>
    <div class="btn-row">${quoteButton(site, 'btn btn-primary')}</div>`, sections);
}

// /about/ main text (user decision 2026-12-01: designed, not a wall of text):
// the about file's sections as numbered blocks beside an "At a glance" panel
// of real facts only (city, address and phone when real, counts of the
// site's own pages) and links into the site. It stands in for the sidebar.
export function aboutStory(site, page) {
  const secs = (page.sections || []).filter((x) => x.body);
  if (!secs.length) return '';
  const b = site.business;
  const n = (count, one, many) => `<b>${count}</b> ${count === 1 ? one : many}`;
  const facts = [
    `<li>${icon('map')}<span>Based in <b>${e(b.city)}, ${e(b.state)}</b></span></li>`,
    b.address ? `<li>${icon('pin')}<span>${e(b.address)}</span></li>` : '',
    b.phone ? `<li>${icon('phone')}<span><a href="${b.phone.href}">${e(b.phone.display)}</a></span></li>` : '',
    site.suburbs.length ? `<li>${icon('users')}<span>${n(site.suburbs.length, 'nearby community', 'nearby communities')}</span></li>` : '',
    site.services.length ? `<li>${icon('tools')}<span>${n(site.services.length, 'garage door service', 'garage door services')}</span></li>` : '',
    site.guides.length ? `<li>${icon('book')}<span>${n(site.guides.length, 'homeowner guide', 'homeowner guides')}</span></li>` : '',
  ].join('');
  const links = [
    site.has.services && { name: `All services in ${b.city}`, url: site.urls.cityHub },
    site.has.suburbs && { name: 'Service areas', url: site.urls.serviceAreas },
    site.has.blog && { name: 'Homeowner guides', url: site.urls.blog },
    site.has.faq && site.byUrl.has(site.urls.faq) && { name: 'FAQ', url: site.urls.faq },
    { name: 'Contact', url: site.urls.contact },
  ].filter(Boolean);
  return storyLayout(`
    <div class="glance">
      <p class="eyebrow">${e(b.name)}</p>
      <h2>At a glance</h2>
      <ul class="story-facts">${facts}</ul>
      <div class="btn-row">${callButton(site, 'btn btn-primary')}${quoteButton(site, b.phone ? 'btn btn-outline' : 'btn btn-primary')}</div>
    </div>
    <ul class="story-links">${links.map((l) => `<li><a href="${l.url}"><span>${e(l.name)}</span>${icon('arrow')}</a></li>`).join('')}</ul>`, secs, ' about-story');
}

// ---------- Legal pages (spec §6.10): breadcrumbs + one block, no marketing ----------
// A document layout: header with real facts (section count, reading time from
// the real word count, the file's own "updated" date), a sticky "On this page"
// list, numbered sections with anchors; the file's Contact section as a card.
export function legalDoc(site, page) {
  const b = site.business;
  const pad = (i) => String(i + 1).padStart(2, '0');
  const secs = (page.sections || []).filter((x) => x.h2).map((x, i) => ({ ...x, id: `${slugify(x.h2) || 'part'}-${i + 1}` }));
  const words = secs.reduce((a, x) => a + String(x.body || '').split(/\s+/).filter(Boolean).length, 0);
  const iso = page.file?.json.page?.last_updated;
  const chips = [
    [icon('layers'), `${secs.length} ${secs.length === 1 ? 'section' : 'sections'}`],
    [icon('clock'), `${Math.max(1, Math.round(words / 230))} min read`],
    /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? [icon('calendar'), `Updated ${formatDate(iso)}`] : null,
  ].filter(Boolean);
  const others = [['privacy', 'Privacy Policy'], ['terms', 'Terms of Use'], ['accessibility', 'Accessibility']]
    .filter(([k]) => site.has[k] && site.urls[k] !== page.url && site.byUrl.has(site.urls[k]))
    .map(([k, name]) => ({ name: site.byUrl.get(site.urls[k]).h1 || name, url: site.urls[k] }));
  // The Contact section's lines (name / address / phone) as an address card;
  // the phone line becomes a call link only when it is the real number.
  const lines = (body) => String(body || '').split(/\n+/).map((l) => l.trim()).filter(Boolean)
    .map((l) => (b.phone && l === b.phone.display ? `<a href="${b.phone.href}">${e(l)}</a>` : inline(l))).join('<br>');
  const block = (x, i) => {
    const contact = /^contact( us)?$/i.test(x.h2.trim());
    return `<section class="legal-sec${contact ? ' legal-contact' : ''}" id="${x.id}">
    <span class="legal-num" aria-hidden="true">${contact ? icon('mail') : pad(i)}</span>
    <div class="legal-text">${C(`<h2>${e(x.h2)}</h2>${contact ? `<address>${lines(x.body)}</address>` : markdown(x.body)}`)}</div>
  </section>`;
  };
  return `<section class="legal-top"><div class="wrap">
  ${breadcrumbs(page)}
  <p class="eyebrow">${e(b.name)} · Legal</p>
  ${C(`<h1>${e(page.h1)}</h1>${page.file?.json.meta ? `<p class="lead">${e(page.file.json.meta)}</p>` : ''}`)}
  <ul class="legal-chips">${chips.map(([i, t]) => `<li>${i}<span>${e(t)}</span></li>`).join('')}</ul>
</div></section>
<section class="legal-body"><div class="wrap legal-grid">
  <aside class="legal-aside">
    <nav class="legal-toc" aria-label="On this page"><p class="legal-aside-title">On this page</p>
      ${C(`<ol>${secs.map((x, i) => `<li><a href="#${x.id}"><span>${pad(i)}</span>${e(x.h2)}</a></li>`).join('')}</ol>`)}
    </nav>
    ${others.length ? `<nav class="legal-other" aria-label="Other policies"><p class="legal-aside-title">Other policies</p><ul>${others.map((o) => `<li><a href="${o.url}">${icon('clipboard')}<span>${e(o.name)}</span></a></li>`).join('')}</ul></nav>` : ''}
  </aside>
  <div class="legal-doc">${secs.map(block).join('')}</div>
</div></section>`;
}

// ---------- Blog ----------
const readTime = (g) => (g.minutes ? `<span class="read-time">${icon('clock')}${g.minutes} min read</span>` : '');

export function postCard(g, ctx) {
  const img = ctx.img.blog(g.slug);
  return `<article class="post-card">
  <div class="post-media">${img ? picture(img, { sizes: '(max-width: 860px) 100vw, 33vw' }) : `<div class="door-art">${doorArt('sectional')}</div>`}</div>
  <div class="post-body">
    <div class="post-meta"><span class="kicker">Guide</span>${readTime(g)}</div>
    ${C(`<h3><a href="${g.url}">${e(g.h1)}</a></h3>${g.blurb ? `<p>${e(g.blurb)}</p>` : ''}`)}
    <span class="text-link read-link" aria-hidden="true">Read guide ${icon('arrow')}</span>
  </div>
</article>`;
}

// The blog index's lead guide: a dark banner with the photo.
export function featuredPost(g, ctx) {
  const img = ctx.img.blog(g.slug);
  return `<article class="feature-post">
  <div class="fp-media">${img ? picture(img, { sizes: '(max-width: 900px) 100vw, 55vw' }) : `<div class="door-art">${doorArt('sectional')}</div>`}<span class="fp-badge">${icon('star')}Start here</span></div>
  <div class="fp-body">
    <div class="post-meta"><span class="kicker">Featured guide</span>${readTime(g)}</div>
    ${C(`<h2><a href="${g.url}">${e(g.h1)}</a></h2>${g.blurb ? `<p>${e(g.blurb)}</p>` : ''}`)}
    <a class="btn btn-primary" href="${g.url}" aria-label="Read the guide: ${e(g.h1)}">Read the guide ${icon('arrow')}</a>
  </div>
</article>`;
}

export function fromBlog(site, ctx, { exclude, eyebrow = 'From the blog', title, like } = {}) {
  const list = like && site.guidesLike ? site.guidesLike(like, 3) : site.guides.filter((g) => g.url !== exclude).slice(0, 3);
  if (!list.length) return '';
  return toned((tone) => wrapSection(tone, `${head({ eyebrow, title: title || `Garage door guides for ${site.business.city} homeowners` })}
<div class="grid cols-3">${list.map((g) => postCard(g, ctx)).join('')}</div>
<div class="section-foot"><a class="text-link" href="${site.urls.blog}">View all blogs ${icon('arrow')}</a></div>`));
}

// ---------- Guide (blog post) pages ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function formatDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}` : '';
}

// Article header: meta line, H1, lead, byline, then the wide cover photo.
export function postHero(site, page, ctx) {
  const g = page.guide;
  const b = site.business;
  const iso = page.file?.json.page?.last_updated;
  const updated = formatDate(iso);
  const cover = ctx.img.blog(g.slug);
  return `<section class="post-hero">
  <div class="wrap">
    ${breadcrumbs(page)}
    <div class="post-head">
      <div class="post-meta"><span class="kicker">Homeowner guide</span>${g.minutes ? `<span class="read-time">${icon('clock')}${g.minutes} min read</span>` : ''}${updated ? `<span class="read-time">${icon('calendar')}Updated <time datetime="${iso}">${updated}</time></span>` : ''}</div>
      ${C(`<h1>${e(page.h1)}</h1>${page.file?.json.meta ? `<p class="lead">${e(page.file.json.meta)}</p>` : ''}`)}
      <p class="byline">${icon('users')}<span>By <b>${e(b.name)}</b> · ${e(b.city)}, ${e(b.state)}</span></p>
    </div>
    ${cover ? `<figure class="post-cover">${picture(cover, { eager: true, sizes: '(max-width: 1240px) 100vw, 1136px' })}</figure>` : ''}
  </div>
</section>`;
}

// Article body: sticky contents list + compact call card beside the text;
// after the text, the services the guide talks about and nearby areas.
export function postBody(site, page) {
  const b = site.business;
  const secs = (page.sections || []).map((x, i) => ({ ...x, id: `${slugify(x.h2) || 'part'}-${i + 1}` }));
  if (!secs.length) return '';
  const toc = `<nav class="toc" aria-label="In this guide"><p class="toc-title">In this guide</p><ol>${secs.map((x) => `<li><a href="#${x.id}">${e(x.h2)}</a></li>`).join('')}</ol></nav>`;
  const help = `<div class="post-help">${icon('tools')}<p class="title">Need a hand with this?</p><p>Tell us what the door is doing and we'll take a look.</p>
    <div class="btn-row">${b.phone ? callButton(site, 'btn btn-primary', 'Call now') : ''}${quoteButton(site, b.phone ? 'btn btn-light' : 'btn btn-primary')}</div></div>`;
  const article = `<article class="article">${secs.map((x) => `<section id="${x.id}"><h2>${e(x.h2)}</h2>${markdown(x.body)}</section>`).join('')}</article>`;
  // Spec §6.2 sidebar items, placed after the article: services (those the
  // guide links to first, max 3) and up to 2 nearby areas.
  const linked = new Set(secs.flatMap((x) => [...x.body.matchAll(/\]\((\/[^)]+)\)/g)].map((m) => m[1])));
  const svc = [...site.services.filter((x) => linked.has(x.url)), ...site.services.filter((x) => !linked.has(x.url))].slice(0, 3);
  const areas = site.suburbs.slice(0, 2);
  const explore = (svc.length || areas.length) ? `<div class="explore">
    ${svc.length ? `<div><p class="explore-title">${site.services.some((x) => linked.has(x.url)) ? 'Services in this guide' : 'Related services'}</p><ul>${svc.map((x) => `<li><a href="${x.url}">${icon(SERVICE_ICONS[x.id] || 'wrench')}<span>${e(x.name)}</span>${icon('arrow')}</a></li>`).join('')}</ul></div>` : ''}
    ${areas.length ? `<div><p class="explore-title">Nearby areas</p><ul>${areas.map((x) => `<li><a href="${x.url}">${icon('pin')}<span>${e(x.name)}</span>${icon('arrow')}</a></li>`).join('')}</ul></div>` : ''}
  </div>` : '';
  return toned((tone) => `<section class="section tone-${tone} post-body"><div class="wrap post-grid">
  <aside class="post-aside">${toc}${help}</aside>
  <div class="post-main">${C(article)}${explore}</div>
</div></section>`);
}

// ---------- Guides on a service (service + suburb × service pages) ----------
// The 3 guides that talk most about this service, as cards. Hidden when the
// site has no guides.
export function guidesForService(site, ctx, service) {
  if (!site.guides.length || !service) return '';
  const list = site.guidesForService(service.id, { n: 3 });
  const anyRelevant = list.some((g) => g.relevant);
  const title = anyRelevant ? `Guides on ${service.name.toLowerCase()}` : `Guides for ${site.business.city} homeowners`;
  return toned((tone) => wrapSection(tone, `${head({ eyebrow: 'From the blog', title, lead: anyRelevant ? `What causes it, what you can check yourself, and when to call.` : undefined })}
<div class="grid cols-3">${list.map((g) => postCard(g, ctx)).join('')}</div>
<div class="section-foot"><a class="text-link" href="${site.urls.blog}">All guides ${icon('arrow')}</a></div>`, ' related-guides'));
}

// ---------- Reviews (real reviews, else review badges; else hidden) ----------
export function reviews(site) {
  if (!site.reviews.length && !site.reviewBadges.length) return '';
  const body = site.reviews.length
    ? `<div class="reviews">${site.reviews.map((r) => `<figure class="review"><blockquote>${e(r.text || '')}</blockquote><figcaption>${e(r.author || '')}${r.source ? ` · ${e(r.source)}` : ''}</figcaption></figure>`).join('')}</div>`
    : `<ul class="brands">${site.reviewBadges.map((x) => `<li>${e(typeof x === 'string' ? x : x.name || '')}</li>`).join('')}</ul>`;
  return toned((tone) => wrapSection(tone, `${head({ eyebrow: 'Reviews', title: 'What customers say', center: !site.reviews.length })}${body}`));
}

// ---------- About highlights (home) ----------
// Whole sentences up to `max` chars (at least one sentence).
function excerpt(text, max) {
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) || [text];
  let out = '';
  for (const s of sentences) { if (out && (out + s).length > max) break; out += s; }
  return out.trim();
}
const CONTACT_ONLY = /contact|reach us|call us|phone|e-?mail|hours|get in touch|find us/i;
export function aboutHighlights(site) {
  const about = site.single.about;
  if (!about || !site.byUrl.has(site.urls.about)) return '';
  const secs = site.byUrl.get(site.urls.about).sections.filter((s) => !CONTACT_ONLY.test(s.h2)).slice(0, 2);
  if (!secs.length) return '';
  const b = site.business;
  const photos = site.media?.who() || {};
  const main = photos.main
    ? picture(photos.main, { sizes: '(max-width: 900px) 100vw, 46vw' })
    : `<div class="door-art">${doorArt('carriage')}</div>`;
  const inset = photos.inset ? `<div class="who-inset">${picture(photos.inset, { sizes: '(max-width: 900px) 42vw, 22vw' })}</div>` : '';
  const badge = `<div class="who-badge">${icon('pin')}<div><b>${e(b.city)}, ${e(b.state)}</b><span>${site.suburbs.length ? `Serving ${site.suburbs.length} nearby ${site.suburbs.length === 1 ? 'community' : 'communities'}` : 'Local garage door service'}</span></div></div>`;
  const points = secs.map((s, i) => `<li>${icon(['clipboard', 'chat'][i] || 'check')}<div>${C(`<h3>${e(s.h2)}</h3><p>${inline(excerpt(firstParagraph(s.body), 230))}</p>`)}</div></li>`).join('');
  return toned((tone) => `<section class="section tone-${tone} who"><div class="wrap who-grid">
  <div class="who-media"><div class="who-photo">${main}</div>${inset}${badge}</div>
  <div class="who-body">
    <p class="eyebrow">Who we are</p>
    ${C(`<h2>${e(about.json.h1 || `About ${b.name}`)}</h2>${about.json.meta ? `<p class="lead">${e(about.json.meta)}</p>` : ''}`)}
    <ul class="who-points">${points}</ul>
    <div class="btn-row"><a class="btn btn-dark" href="${site.urls.about}">More about us</a>${callButton(site, 'btn btn-outline')}</div>
  </div>
</div></section>`);
}

// ---------- About our work (home, below Service areas) ----------
// The home file's own sections[] (spec §6.1: "can also be shown") as a
// mixed tile grid: one photo tile, one dark tile, one tint tile, then plain
// tiles, so each piece reads differently. Each tile shows whole sentences;
// the rest of the text sits behind "Read more". Hidden with no sections.
const TILE_ICONS = [
  [/contact|reach|get in touch/i, 'phone'], [/will not|won't|not do|never do/i, 'ban'], [/answer|honest/i, 'chat'],
  [/where|towns|cover|areas we/i, 'map'], [/call|visit|happens when|who turns/i, 'clipboard'],
  [/fix|break|jobs|repair/i, 'tools'], [/pay|cost|pric/i, 'tag'], [/housing|built|area and/i, 'door'],
  [/who/i, 'users'], [/stop|not worth|replacement wins/i, 'search'],
];
const tileIcon = (h2) => (TILE_ICONS.find(([re]) => re.test(h2)) || [null, 'check'])[1];

function splitIntro(md, max) {
  const paras = String(md || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  if (!paras.length) return { intro: '', rest: '' };
  const first = paras[0].replace(/\s*\n\s*/g, ' ');
  const sentences = first.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [first];
  let intro = '';
  let used = 0;
  for (const sn of sentences) { if (intro && (intro + sn).length > max) break; intro += sn; used++; }
  const restFirst = sentences.slice(used).join('').trim();
  return { intro: intro.trim(), rest: [restFirst, ...paras.slice(1)].filter(Boolean).join('\n\n') };
}

// One reading panel per section that has "Read more" tiles; site.js fills
// it from the tile that was clicked. `id` keeps titles unique on a page.
export function readerPanel(site, label, id) {
  return `<dialog class="read-panel" aria-labelledby="${id}-title">
  <div class="rp-stripe" aria-hidden="true"></div>
  <div class="rp-scroll">
    <div class="rp-head"><span class="rp-icon" aria-hidden="true"></span><p class="eyebrow">${e(label)}</p><button class="rp-close" type="button" aria-label="Close">${icon('close')}</button></div>
    <h2 id="${id}-title" class="rp-title"></h2>
    <div class="rp-body"></div>
  </div>
  <div class="rp-actions">${quoteButton(site, 'btn btn-primary')}${callButton(site, 'btn btn-outline')}</div>
</dialog>`;
}

// A content section as a tile: icon + number, H3, whole-sentence excerpt,
// the rest behind "Read more" (inline <details>; site.js opens the panel).
function readTile(sec, i, style, { media = '', max = 260 } = {}) {
  const { intro, rest } = splitIntro(sec.body, max);
  const more = rest ? `<details class="tile-more"><summary><span class="more-open">Read more</span><span class="more-close">Show less</span>${icon('arrow')}</summary><div class="tile-rest">${markdown(rest)}</div></details>` : '';
  // The text that follows, shown in any empty space above "Read more" when the
  // tile is stretched to its row, fading out (user decision 2026-12-02: no
  // blank space). Plain text, no links; the full text stays behind "Read more".
  const flat = rest.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^\s*(?:[-*+]|\d+[.)]|#+|\|)\s*/gm, '').replace(/\s*\n+\s*/g, ' ').trim();
  const fill = flat ? `<div class="tile-fill" aria-hidden="true"><p>${inline(excerpt(flat, 1200))}</p></div>` : '';
  return `<article class="tile tile-${style}">${media}<div class="tile-body">
    <div class="tile-top">${icon(tileIcon(sec.h2), 'tile-icon')}<span class="tile-num">${String(i + 1).padStart(2, '0')}</span></div>
    ${C(`<h3>${e(sec.h2)}</h3><p>${inline(intro)}</p>${fill}${more}`)}
  </div></article>`;
}

// Content sections (contact, …) as a row of distinct tiles instead of a wall
// of text: tint, dark, plain, then plain. Full text stays in the page.
export function infoTiles(site, sections, { eyebrow, title, lead, label, id = 'rp-info' } = {}) {
  const secs = (sections || []).filter((x) => x.body);
  if (!secs.length) return '';
  const styles = ['tint', 'dark', 'plain'];
  const tiles = secs.map((sec, i) => readTile(sec, i, styles[i % styles.length])).join('');
  return toned((tone) => wrapSection(tone, `${head({ eyebrow, title, lead })}
<div class="info-grid n-${Math.min(secs.length, 4)}">${tiles}</div>
${readerPanel(site, label || eyebrow || 'More', id)}`, ' has-reader'));
}

export function aboutWork(site, page) {
  const secs = (page.sections || []).filter((x) => x.body && !CONTACT_ONLY.test(x.h2)).slice(0, 5);
  if (!secs.length) return '';
  const fi = Math.max(0, secs.findIndex((x) => /where we work|areas we cover|towns we|where/i.test(x.h2)));
  const ordered = [secs[fi], ...secs.filter((_, i) => i !== fi)];
  const styles = ['feature', 'dark', 'tint', 'plain', 'plain'];
  const photo = site.media?.aboutWork();
  const tiles = ordered.map((sec, i) => readTile(sec, i, styles[i], {
    max: styles[i] === 'feature' ? 420 : 260,
    media: styles[i] === 'feature' ? `<div class="tile-photo">${photo ? picture(photo, { sizes: '(max-width: 980px) 100vw, 58vw' }) : `<div class="door-art">${doorArt('sectional')}</div>`}</div>` : '',
  })).join('');
  const b = site.business;
  return toned((tone) => wrapSection(tone, `${head({ eyebrow: 'About our work', title: `Garage door work, the ${b.city} way`, lead: `What we see on jobs around ${b.city}${site.suburbs.length ? ' and the nearby communities' : ''}, and how we handle them.` })}
<div class="work-grid n-${ordered.length}">${tiles}</div>
${readerPanel(site, 'About our work', 'rp-work')}`, ' about-work has-reader'));
}

// ---------- FAQ ----------
export function faq(items, { title = 'Questions we get asked', lead, eyebrow = 'FAQ', level = 'h2' } = {}) {
  if (!items || !items.length) return '';
  return toned((tone) => wrapSection(tone, `<div class="faq-wrap">${head({ eyebrow, title, lead, level })}
<div class="faq">${items.map((q, i) => `<details${i === 0 ? ' open' : ''}><summary>${C(e(q.q))}${icon('plus')}</summary><div class="answer">${C(markdown(q.a))}</div></details>`).join('')}</div></div>`));
}

// ---------- Closing CTA ----------
export function closingCta(site) {
  const b = site.business;
  return `<section class="closing"><div class="wrap closing-inner">
  <div><h2>Need your garage door looked at in ${e(b.city)}?</h2><p>${b.phone ? `Call ${e(b.phone.display)} or request a quote, and tell us what the door is doing.` : 'Request a quote and tell us what the door is doing.'}</p></div>
  <div class="btn-row">${callButton(site)}${quoteButton(site, b.phone ? 'btn btn-light' : 'btn btn-primary')}</div>
</div></section>`;
}

// ---------- Content-page parts (spec §6.2) ----------
export function suburbServices(site, page) {
  const sub = page.suburb;
  if (!sub || !sub.services.length) return '';
  return servicesGrid(site, {
    eyebrow: sub.name,
    title: `What we do in ${sub.name}`,
    items: sub.services.map((x) => ({ name: x.svc.name, url: x.url, blurb: x.file.json.meta, id: x.svc.id })),
  });
}

export function moreInSuburb(site, page) {
  const sub = page.suburb;
  const others = sub ? sub.services.filter((x) => x.url !== page.url) : [];
  if (!others.length) return '';
  return servicesGrid(site, {
    eyebrow: sub.name,
    title: `More garage door services in ${sub.name}`,
    items: others.map((x) => ({ name: x.svc.name, url: x.url, blurb: x.file.json.meta, id: x.svc.id })),
  });
}

// Links shown with a content page's text (spec §6.2 sidebar items): up to 3
// other services (never the current one; the suburb's own on suburb ×
// service pages), up to 2 guides (most relevant to the service first) and
// up to 2 nearby areas.
function sideLinks(site, page) {
  const svc = (page.kind === 'subsvc'
    ? page.suburb.services.filter((x) => x.url !== page.url).map((x) => ({ name: `${x.svc.name} in ${page.suburb.name}`, url: x.url, icon: SERVICE_ICONS[x.svc.id] }))
    : site.services.filter((x) => x.url !== page.url).map((x) => ({ name: x.name, url: x.url, icon: SERVICE_ICONS[x.id] }))).slice(0, 3);
  const guides = (page.service && site.guidesForService
    ? site.guidesForService(page.service.id, { exclude: page.url, n: 2 })
    : site.guides.filter((g) => g.url !== page.url).slice(0, 2)).map((g) => ({ name: g.short, url: g.url }));
  let near = site.suburbs;
  if (page.suburb) {
    const i = site.suburbs.findIndex((x) => x.slug === page.suburb.slug);
    near = [...site.suburbs.slice(i + 1), ...site.suburbs.slice(0, i)];
  }
  return { svc, guides, near: near.slice(0, 2).map((x) => ({ name: x.name, url: x.url })) };
}

// Content-page text (service, suburb, suburb × service, …; user decision
// 2026-12-01: designed like the guide pages instead of a wall of text): a
// sticky "On this page" list + quote card beside numbered sections, each
// opening with a lead line; the related links follow the text.
export function mainText(site, page, { sections = page.sections, withSidebar = true } = {}) {
  const secs = (sections || []).filter((x) => x.body).map((x, i) => ({ ...x, id: `${slugify(x.h2) || 'part'}-${i + 1}` }));
  if (!secs.length) return '';
  const article = `<article class="article numbered">${secs.map((x) => `<section id="${x.id}">${x.h2 ? `<h2>${e(x.h2)}</h2>` : ''}${leadBody(x.body, 'text-lead')}</section>`).join('')}</article>`;
  if (!withSidebar) return toned((tone) => wrapSection(tone, article));
  const b = site.business;
  const toc = secs.length > 1 ? `<nav class="toc" aria-label="On this page"><p class="toc-title">On this page</p><ol>${secs.map((x) => `<li><a href="#${x.id}">${e(x.h2)}</a></li>`).join('')}</ol></nav>` : '';
  const help = `<div class="post-help">${icon('clipboard')}<p class="title">Get a quote</p><p>Tell us what the door is doing. We'll look at it and explain the fix before any work starts.</p>
    <div class="btn-row">${b.phone ? callButton(site, 'btn btn-primary', 'Call now') : ''}${quoteButton(site, b.phone ? 'btn btn-light' : 'btn btn-primary')}</div></div>`;
  const { svc, guides, near } = sideLinks(site, page);
  const group = (title, ic, links) => (links.length ? `<div><p class="explore-title">${e(title)}</p><ul>${links.map((l) => `<li><a href="${l.url}">${icon(l.icon || ic)}<span>${e(l.name)}</span>${icon('arrow')}</a></li>`).join('')}</ul></div>` : '');
  const groups = [group(page.kind === 'subsvc' ? `More in ${page.suburb.name}` : 'Other services', 'wrench', svc), group('Guides', 'book', guides), group('Nearby areas', 'pin', near)].filter(Boolean);
  const explore = groups.length ? `<div class="explore cols-${groups.length}">${groups.join('')}</div>` : '';
  return toned((tone) => `<section class="section tone-${tone} post-body page-text"><div class="wrap post-grid">
  <aside class="post-aside" aria-label="On this page and quote">${toc}${help}</aside>
  <div class="post-main">${article}${explore}</div>
</div></section>`);
}
