// JSON-LD (spec §6). Only real values: no rating, price range or hours
// unless they exist.
import { plain } from './markdown.js';

const abs = (site, path) => `https://${site.business.domain}${path}`;

export function localBusiness(site, ctx) {
  const b = site.business;
  const node = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${abs(site, '/')}#business`,
    name: b.name,
    url: abs(site, '/'),
  };
  if (b.phone) node.telephone = `+1-${b.phone.digits.slice(0, 3)}-${b.phone.digits.slice(3, 6)}-${b.phone.digits.slice(6)}`;
  if (b.email) node.email = b.email;
  if (b.addressParts) {
    node.address = { '@type': 'PostalAddress', streetAddress: b.addressParts.street, addressLocality: b.addressParts.locality, addressRegion: b.addressParts.region, postalCode: b.addressParts.postalCode, addressCountry: 'US' };
  } else {
    node.address = { '@type': 'PostalAddress', addressLocality: b.city, addressRegion: b.state, addressCountry: 'US' };
  }
  if (b.lat != null && b.lng != null) node.geo = { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng };
  node.areaServed = [...new Set([`${b.city}, ${b.state}`, ...site.suburbs.map((s) => s.areaServed)])];
  if (b.hours) node.openingHours = b.hours;
  const logo = ctx.images.logo;
  if (logo) node.logo = abs(site, logo.src);
  const og = ctx.images.og;
  if (og) node.image = abs(site, og.src);
  return node;
}

export function faqPage(items) {
  if (!items || !items.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((q) => ({ '@type': 'Question', name: plain(q.q), acceptedAnswer: { '@type': 'Answer', text: plain(q.a) } })),
  };
}

export function breadcrumbList(site, page) {
  if (!page.crumbs) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: page.crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(site, c.url) })),
  };
}

export function service(site, page, areaServed) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: page.h1,
    serviceType: page.service.name,
    url: abs(site, page.url),
    provider: { '@id': `${abs(site, '/')}#business`, '@type': 'LocalBusiness', name: site.business.name },
    areaServed,
  };
}

// Guide pages: Article with only real values (headline, description,
// date from the content file, the business as author/publisher, cover).
export function article(site, page, ctx) {
  const node = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: page.h1,
    description: page.description,
    url: abs(site, page.url),
    author: { '@type': 'Organization', name: site.business.name, url: abs(site, '/') },
    publisher: { '@id': `${abs(site, '/')}#business`, '@type': 'LocalBusiness', name: site.business.name },
    mainEntityOfPage: abs(site, page.url),
  };
  const iso = page.file?.json.page?.last_updated;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) node.dateModified = iso;
  const cover = ctx.img.blog(page.guide.slug);
  if (cover) node.image = abs(site, cover.src);
  return node;
}

export function schemaFor(site, page, ctx) {
  const out = [];
  const crumbs = breadcrumbList(site, page);
  switch (page.kind) {
    case 'home': out.push(localBusiness(site, ctx), faqPage(page.faq)); break;
    case 'contact': out.push(localBusiness(site, ctx), crumbs); break;
    case 'service': out.push(crumbs, service(site, page, `${site.business.city}, ${site.business.state}`), faqPage(page.faq)); break;
    case 'subsvc': out.push(crumbs, service(site, page, page.file.json.schema_facts?.areaServed || page.suburb.name), faqPage(page.faq)); break;
    case 'post': out.push(crumbs, article(site, page, ctx), faqPage(page.faq)); break;
    case 'about': case 'suburb': case 'financing': case 'maintenance-plans': out.push(crumbs, faqPage(page.faq)); break;
    case 'faq': out.push(crumbs, faqPage(page.faq)); break;
    default: out.push(crumbs);
  }
  return out.filter(Boolean);
}
