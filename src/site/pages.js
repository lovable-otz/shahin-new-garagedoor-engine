// Spec §3.5: one list of the pages that will be built. Nav, footer, sidebar,
// in-text links, breadcrumbs, schema and sitemap all read this list, so no
// link can point to a page that does not exist.
import { makeUrls, exportKey } from './urls.js';
import { pagePart, fitTitle, fitDescription } from './meta.js';
import { rewriteLinks, addContextLinks } from '../content/text.js';
import { formatNumber, escapeRegex } from '../util/text.js';
import { ANCHORS, ANCHOR_FALLBACKS, TOPIC_KEYS } from '../../config/services.js';

const sentenceCase = (slug) => {
  const s = slug.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const hasItems = (a) => Array.isArray(a) && a.length > 0;

export function buildSite({ business, content, overrides, report }) {
  const urls = makeUrls(business.citySlug);
  const c = content;
  const s = c.single;
  const claims = business.claims || {};
  const reviews = hasItems(claims.reviews) ? claims.reviews : [];
  const reviewBadges = hasItems(claims.reviewBadges) ? claims.reviewBadges : [];

  const homeFaq = s.home?.json.faq || [];
  const faqItems = hasItems(s.faq?.json.faq) ? s.faq.json.faq : homeFaq;

  const has = {
    about: !!s.about,
    services: c.services.length > 0,
    suburbs: c.suburbs.length > 0,
    blog: c.guides.length > 0,
    faq: faqItems.length >= 3,
    privacy: !!s.privacy,
    terms: !!s.terms,
    accessibility: !!s.accessibility,
    reviews: reviews.length > 0 || reviewBadges.length > 0,
    financing: !!s.financing,
    maintenancePlans: !!s['maintenance-plans'],
  };

  const services = c.services.map((svc) => ({
    id: svc.id, slug: svc.slug, name: svc.name, short: svc.short, url: urls.service(svc.slug), file: svc.file,
    blurb: svc.file.json.meta || '',
  }));
  const svcById = new Map(services.map((x) => [x.id, x]));
  const suburbs = c.suburbs.map((sub) => ({
    slug: sub.slug, name: sub.name, url: urls.suburb(sub.slug), file: sub.file,
    areaServed: sub.file.json.schema_facts?.areaServed || `${sub.name}, ${business.state}`,
    services: sub.services.map((x) => ({ svc: svcById.get(x.svc.id), url: urls.subsvc(sub.slug, x.svc.slug), file: x.file })),
  }));
  const subBySlug = new Map(suburbs.map((x) => [x.slug, x]));
  // Reading time from the guide's real word count (sections + FAQ), ~220 wpm.
  const readMinutes = (j) => {
    const words = [...(j.sections || []).map((x) => x.body), ...(j.faq || []).flatMap((q) => [q.q, q.a])].join(' ').split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
  };
  const guides = c.guides.map((g) => ({
    slug: g.slug, url: urls.post(g.slug), file: g.file, short: sentenceCase(g.slug),
    h1: g.file.json.h1 || sentenceCase(g.slug), blurb: g.file.json.meta || '',
    minutes: readMinutes(g.file.json),
  }));

  // ---- Page list, in build order (sitemap order, spec §3.7).
  const pages = [];
  const add = (p) => { pages.push(p); return p; };
  const crumbs = (...trail) => [{ name: 'Home', url: '/' }, ...trail];
  const fromFile = (file, fallbackTitle) => ({
    rawTitle: file ? pagePart(file.json.title || fallbackTitle, business) : fallbackTitle,
    rawDescription: file?.json.meta || '',
    h1: file?.json.h1 || fallbackTitle,
  });

  add({ kind: 'home', url: urls.home, file: s.home, ...fromFile(s.home, `Garage Door Repair in ${business.city}, ${business.state}`),
    h1: `${business.city} Garage Door Repair`, sub: s.home?.json.h1 || s.home?.json.meta || '', crumbs: null });
  if (has.about) add({ kind: 'about', url: urls.about, file: s.about, ...fromFile(s.about, 'About Us'), crumbs: crumbs({ name: 'About', url: urls.about }) });
  add({ kind: 'contact', url: urls.contact, file: s.contact, ...fromFile(s.contact, 'Contact Us'), crumbs: crumbs({ name: 'Contact', url: urls.contact }) });
  add({ kind: 'quote', url: urls.quote, file: s.quote, ...fromFile(s.quote, 'Request a Quote'),
    h1: s.quote?.json.h1 || 'Request a quote', crumbs: crumbs({ name: 'Request a Quote', url: urls.quote }) });
  add({ kind: 'garage-doors', url: urls.garageDoors, file: null, rawTitle: `Garage Doors We Install in ${business.city}, ${business.state}`,
    rawDescription: `Sectional, carriage-style, modern flush, full-view, raised-panel and commercial garage doors: how the styles compare and what insulation does, from ${business.name}.`,
    h1: 'Garage doors we install', crumbs: crumbs({ name: 'Garage Doors', url: urls.garageDoors }) });
  if (has.services) {
    const n = suburbs.length;
    add({ kind: 'city-hub', url: urls.cityHub, file: null,
      rawTitle: `Garage Door Service in ${business.city}`, hubTitle: `Garage Door Service in ${business.city} - ${business.name}`,
      rawDescription: `Every garage door service ${business.name} offers in ${business.city}, ${business.state}${n ? `, plus the ${n} nearby ${n === 1 ? 'community' : 'communities'} we cover` : ''}.`,
      h1: `Garage door service in ${business.city}`,
      sub: `Every service we offer in ${business.city}${n ? `, and the ${n} nearby ${n === 1 ? 'community' : 'communities'} we cover` : ''}.`,
      crumbs: crumbs({ name: business.city, url: urls.cityHub }) });
    for (const svc of services) add({ kind: 'service', url: svc.url, file: svc.file, service: svc, ...fromFile(svc.file, svc.name), crumbs: crumbs({ name: svc.name, url: svc.url }) });
  }
  if (has.suburbs) {
    add({ kind: 'service-areas', url: urls.serviceAreas, file: s.hub, ...fromFile(s.hub, `Service Areas Near ${business.city}, ${business.state}`),
      h1: s.hub?.json.h1 || `Areas we serve around ${business.city}`, crumbs: crumbs({ name: 'Service Areas', url: urls.serviceAreas }) });
    if (!s.hub) add.last = pages[pages.length - 1].rawDescription = `The communities ${business.name} serves around ${business.city}, ${business.state}.`;
    for (const sub of suburbs) add({ kind: 'suburb', url: sub.url, file: sub.file, suburb: sub, ...fromFile(sub.file, `Garage Door Service in ${sub.name}`), crumbs: crumbs({ name: sub.name, url: sub.url }) });
    for (const sub of suburbs) for (const x of sub.services) {
      add({ kind: 'subsvc', url: x.url, file: x.file, suburb: sub, service: x.svc, ...fromFile(x.file, `${x.svc.name} in ${sub.name}`),
        crumbs: crumbs({ name: sub.name, url: sub.url }, { name: x.svc.name, url: x.url }) });
    }
  }
  if (has.blog) {
    add({ kind: 'blog', url: urls.blog, file: null, rawTitle: `Garage Door Guides for ${business.city} Homeowners`,
      rawDescription: `Plain-language garage door guides for ${business.city}, ${business.state} homeowners from ${business.name}: ${guides.slice(0, 3).map((g) => g.short.toLowerCase()).join(', ')} and more.`,
      h1: `Garage door guides for ${business.city} homeowners`, crumbs: crumbs({ name: 'Blog', url: urls.blog }) });
    for (const g of guides) add({ kind: 'post', url: g.url, file: g.file, guide: g, ...fromFile(g.file, g.short), crumbs: crumbs({ name: 'Blog', url: urls.blog }, { name: g.short, url: g.url }) });
  }
  if (has.faq) add({ kind: 'faq', url: urls.faq, file: s.faq, ...fromFile(s.faq, 'Frequently Asked Questions'), faqItems, crumbs: crumbs({ name: 'FAQ', url: urls.faq }) });
  if (has.reviews) add({ kind: 'reviews', url: urls.reviews, file: null, rawTitle: `Reviews`, rawDescription: `What customers say about ${business.name}.`, h1: 'Reviews', crumbs: crumbs({ name: 'Reviews', url: urls.reviews }) });
  if (has.financing) add({ kind: 'financing', url: urls.financing, file: s.financing, ...fromFile(s.financing, 'Financing'), crumbs: crumbs({ name: 'Financing', url: urls.financing }) });
  if (has.maintenancePlans) add({ kind: 'maintenance-plans', url: urls.maintenancePlans, file: s['maintenance-plans'], ...fromFile(s['maintenance-plans'], 'Maintenance Plans'), crumbs: crumbs({ name: 'Maintenance Plans', url: urls.maintenancePlans }) });
  for (const [key, name] of [['privacy', 'Privacy Policy'], ['terms', 'Terms of Service'], ['accessibility', 'Accessibility']]) {
    if (has[key]) add({ kind: 'legal', legal: key, url: urls[key], file: s[key], ...fromFile(s[key], name), crumbs: crumbs({ name: s[key].json.h1 || name, url: urls[key] }) });
  }

  const byUrl = new Map();
  for (const p of pages) {
    if (byUrl.has(p.url)) report.qa.failures.push({ url: p.url, check: 'duplicate-url', detail: `${p.kind} collides with ${byUrl.get(p.url).kind}` });
    byUrl.set(p.url, p);
  }

  // ---- Meta (spec §3.6) with per-page overrides used as written.
  for (const p of pages) {
    const o = overrides[p.url] || {};
    let title;
    if (o.title) title = o.title;
    else if (p.kind === 'city-hub') {
      // Gap G8: the spec's hub title, then the same fitting as every page.
      title = p.hubTitle.length <= 60 ? p.hubTitle : fitTitle(p.rawTitle, business).text;
    } else {
      const fit = fitTitle(p.rawTitle, business);
      title = fit.text;
      if (fit.cut) report.titleCuts.push({ url: p.url, from: p.rawTitle, to: title });
    }
    let description = o.description;
    if (!description) {
      const fit = fitDescription(p.rawDescription || p.sub || '');
      description = fit.text;
      if (fit.cut) report.descriptionCuts.push({ url: p.url, from: p.rawDescription, to: description });
    }
    p.title = title;
    p.description = description;
    if (o.h1) p.h1 = o.h1;
  }

  // ---- In-text links (spec §3.4.5): export URL → generated URL.
  const fixed = {
    '/': '/', '/about': has.about ? urls.about : null, '/contact': urls.contact, '/faq': has.faq ? urls.faq : null,
    '/request-a-quote': urls.quote, '/quote': urls.quote, '/blog': has.blog ? urls.blog : null,
    '/service-areas': has.suburbs ? urls.serviceAreas : null, '/garage-doors': urls.garageDoors,
    '/privacy': has.privacy ? urls.privacy : null, '/terms': has.terms ? urls.terms : null, '/accessibility': has.accessibility ? urls.accessibility : null,
    [`/${business.citySlug}`]: has.services ? urls.cityHub : null,
  };
  const fallback = has.suburbs ? urls.serviceAreas : '/';
  const targetUrl = (t) => {
    if (!t) return null;
    switch (t.type) {
      case 'service': return svcById.get(t.id)?.url || null;
      case 'guide': return guides.find((g) => g.slug === t.slug)?.url || null;
      case 'suburb': return subBySlug.get(t.slug)?.url || null;
      case 'subsvc': { const sub = subBySlug.get(t.suburb); return sub?.services.find((x) => x.svc.id === t.id)?.url || sub?.url || null; }
      case 'home': return '/';
      case 'hub': return has.suburbs ? urls.serviceAreas : null;
      case 'about': case 'contact': case 'faq': case 'quote': case 'privacy': case 'terms': case 'accessibility':
        return byUrl.has(urls[t.type]) ? urls[t.type] : null;
      case 'financing': return has.financing ? urls.financing : null;
      case 'maintenance-plans': return has.maintenancePlans ? urls.maintenancePlans : null;
      default: return null;
    }
  };
  const exportMap = new Map();
  for (const f of c.files) if (f.json.page?.url) exportMap.set(exportKey(f.json.page.url, business.domain), f);
  const resolveExport = (href) => {
    const key = exportKey(href, business.domain);
    const f = exportMap.get(key);
    if (f) {
      const to = targetUrl(f.dropped ? f.redirect : f.target);
      if (to) return to;
    }
    if (fixed[key]) return fixed[key];
    if (byUrl.has(`${key}/`) || byUrl.has(key)) return byUrl.has(key) ? key : `${key}/`;
    return fallback;
  };

  // ---- Final page text: links rewritten, service names linked in posts.
  for (const p of pages) {
    if (!p.file) continue;
    const j = p.file.json;
    const fix = (md, where) => {
      const r = rewriteLinks(md, resolveExport);
      for (const ch of r.changes) if (ch.to === fallback && exportKey(ch.from) !== exportKey(fallback)) {
        const known = exportMap.get(exportKey(ch.from, business.domain));
        if (!known || known.dropped) report.edit(`${p.url} ${where}`, 'link-fallback', `${ch.from} → ${ch.to} (target not built)`);
      }
      return r.text;
    };
    p.sections = j.sections.map((sec, i) => ({ h2: sec.h2, body: fix(sec.body, `section ${i + 1}`) }));
    p.faq = (p.kind === 'faq' ? faqItems : j.faq).map((q, i) => ({ q: q.q, a: fix(q.a, `faq ${i + 1}`) }));
  }

  // ---- Contextual internal links in the page text (user decision): service
  // phrases and town names link to the most specific page that exists.
  const phraseTargets = (resolve) => {
    const out = [];
    const taken = new Set();
    // Each service's own phrases first, then phrases of unpublished services
    // via their fallback, so a phrase never points at two pages.
    for (const [id, patterns] of Object.entries(ANCHORS)) {
      let svcId = svcById.has(id) ? id : (ANCHOR_FALLBACKS[id] || []).find((x) => svcById.has(x));
      if (!svcId) continue;
      const url = resolve(svcId);
      if (!url) continue;
      const fresh = patterns.filter((p) => !taken.has(p));
      fresh.forEach((p) => taken.add(p));
      const existing = out.find((t) => t.url === url);
      if (existing) existing.patterns.push(...fresh);
      else out.push({ url, patterns: fresh, caseSensitive: false });
    }
    return out;
  };
  const townTargets = (resolve) => suburbs.map((sub) => ({ url: resolve(sub), patterns: [escapeRegex(sub.name)], caseSensitive: true })).filter((t) => t.url);
  let contextLinks = 0;
  for (const p of pages) {
    if (!p.sections || !p.sections.length || p.kind === 'legal') continue;
    const sub = p.suburb || null;
    const here = p.service || null;
    const svcUrl = (id) => {
      if (sub) {
        const x = sub.services.find((y) => y.svc.id === id);
        if (x && x.url !== p.url) return x.url;
      }
      return svcById.get(id)?.url || null;
    };
    const townUrl = (t) => {
      if (p.kind === 'service' && here) return t.services.find((y) => y.svc.id === here.id)?.url || t.url;
      if (p.kind === 'subsvc' && t.slug !== sub.slug) return t.services.find((y) => y.svc.id === here.id)?.url || t.url;
      return t.url;
    };
    const targets = [...phraseTargets(svcUrl), ...townTargets(townUrl)];
    const r = addContextLinks(p.sections, targets, { skip: new Set([p.url]) });
    p.sections = r.sections;
    contextLinks += r.added.length;
  }

  report.counts = {
    'pages built': pages.length,
    services: services.length,
    suburbs: suburbs.length,
    'suburb × service': suburbs.reduce((a, x) => a + x.services.length, 0),
    guides: guides.length,
    'pages dropped': report.dropped.length,
    'in-text links added': contextLinks,
  };

  // ---- Service ↔ guide relevance (user decision 2026-11-30): how often a
  // guide uses each published service's anchor phrases (fallbacks included,
  // same resolution as the in-text links). Drives "Guides on <service>",
  // sidebar guide links and "Keep reading" order.
  const phraseOwner = [];
  for (const [id, patterns] of Object.entries(ANCHORS)) {
    const owner = svcById.has(id) ? id : (ANCHOR_FALLBACKS[id] || []).find((x) => svcById.has(x));
    if (owner) for (const pt of patterns) phraseOwner.push([new RegExp(`(?<![\\w-])(?:${pt})(?![\\w-])`, 'gi'), owner]);
  }
  const ownerOf = (id) => (svcById.has(id) ? id : (ANCHOR_FALLBACKS[id] || []).find((x) => svcById.has(x)));
  for (const g of guides) {
    const j = g.file.json;
    const text = [j.h1, j.meta, ...(j.sections || []).map((x) => x.body)].join(' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    g.scores = {};
    for (const [re, owner] of phraseOwner) {
      const n = (text.match(re) || []).length;
      if (n) g.scores[owner] = (g.scores[owner] || 0) + n;
    }
    // Title/slug topic bonus: a guide about openers is an opener guide.
    const title = `${g.slug.replace(/-/g, ' ')} ${j.h1 || ''}`.toLowerCase();
    for (const [id, keys] of Object.entries(TOPIC_KEYS)) {
      const owner = ownerOf(id);
      if (owner && keys.some((k) => title.includes(k))) g.scores[owner] = (g.scores[owner] || 0) + 6;
    }
  }
  const total = (g) => Object.values(g.scores || {}).reduce((a, b) => a + b, 0);
  // Most relevant guides for a service: score for that service, then overall.
  const guidesForService = (id, { exclude, n = 3 } = {}) => guides
    .filter((g) => g.url !== exclude)
    .map((g, i) => ({ g, i, own: g.scores?.[id] || 0 }))
    .sort((a, b) => b.own - a.own || total(b.g) - total(a.g) || a.i - b.i)
    .slice(0, n)
    .map((x) => ({ ...x.g, relevant: x.own > 0 }));
  // Guides closest to a guide: shared services, weighted by the smaller count.
  const guidesLike = (slug, n = 3) => {
    const me = guides.find((g) => g.slug === slug);
    return guides
      .filter((g) => g.slug !== slug)
      .map((g, i) => ({ g, i, overlap: Object.keys(me?.scores || {}).reduce((a, k) => a + Math.min(me.scores[k], g.scores?.[k] || 0), 0) }))
      .sort((a, b) => b.overlap - a.overlap || a.i - b.i)
      .slice(0, n)
      .map((x) => x.g);
  };

  return {
    business, urls, claims, reviews, reviewBadges, has, pages, byUrl,
    services, suburbs, guides, homeFaq, faqItems, guidesForService, guidesLike,
    single: s, resolveExport,
    stats: [
      business.population ? { value: formatNumber(business.population), label: `people live in ${business.city}` } : null,
      services.length ? { value: String(services.length), label: `garage door ${services.length === 1 ? 'service' : 'services'}` } : null,
      suburbs.length ? { value: String(suburbs.length), label: `nearby ${suburbs.length === 1 ? 'community' : 'communities'} served` } : null,
      { value: business.state, label: business.stateName },
    ].filter(Boolean),
  };
}
