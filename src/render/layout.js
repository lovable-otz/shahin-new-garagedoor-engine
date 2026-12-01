// <head>, header, footer and mobile bar (spec §5). Every link is taken from
// the built-page list, so nav and footer never point at a missing page.
import { escapeHtml as e } from '../util/text.js';
import { icon, BRAND_MARK } from './icons.js';
import { themeAttributes } from '../design/theme.js';

export function callButton(site, cls = 'btn btn-primary', label) {
  const p = site.business.phone;
  if (!p) return '';
  return `<a class="${cls}" href="${p.href}">${icon('phone')}<span>${label || `Call <span class="call-number">${e(p.display)}</span>`}</span></a>`;
}

export function quoteButton(site, cls = 'btn btn-outline', label = 'Request a Quote') {
  return `<a class="${cls}" href="${site.urls.quote}">${e(label)}</a>`;
}

function brand(site, ctx) {
  const logo = ctx.images.logo;
  if (logo) {
    // Logo + business name only, no city line (user decisions 2026-11-30):
    // the name shows on tablet and desktop; phones keep the logo alone.
    return `<a class="brand has-logo" href="/" aria-label="${e(site.business.name)} home"><img src="${logo.src}" width="${logo.width}" height="${logo.height}" alt="${e(site.business.name)} logo" fetchpriority="high"><span class="brand-name">${e(site.business.name)}</span></a>`;
  }
  return `<a class="brand" href="/">${BRAND_MARK}<span class="brand-name">${e(site.business.name)}</span></a>`;
}

function menu(id, label, topUrl, links, allLink, current, cols2 = false) {
  const isCurrent = current === topUrl || links.some((l) => l.url === current);
  return `<li class="nav-item has-menu">
  <a class="nav-link" href="${topUrl}"${isCurrent ? ' aria-current="page"' : ''}>${e(label)}</a>
  <button class="nav-caret" type="button" aria-expanded="false" aria-controls="${id}"><span class="sr-only">Show ${e(label)} menu</span>${icon('chevron')}</button>
  <div class="nav-menu${cols2 ? ' cols-2' : ''}" id="${id}">
    <ul class="menu-links">${links.map((l) => `<li><a href="${l.url}"${l.url === current ? ' aria-current="page"' : ''}>${e(l.name)}</a></li>`).join('')}</ul>
    ${allLink ? `<ul class="menu-all"><li><a href="${allLink.url}">${e(allLink.name)}</a></li></ul>` : ''}
  </div>
</li>`;
}

export function header(site, page, ctx) {
  const { urls, has, services, suburbs, guides } = site;
  const cur = page.url;
  const items = [];
  if (has.services) {
    items.push(menu('menu-services', 'Services', urls.cityHub, services.map((s) => ({ name: s.name, url: s.url })), { name: 'View all services', url: urls.cityHub }, cur, services.length > 7));
  }
  if (has.suburbs) {
    const shown = suburbs.slice(0, 15);
    const all = suburbs.length > shown.length ? { name: `View all ${suburbs.length} areas`, url: urls.serviceAreas } : { name: 'All service areas', url: urls.serviceAreas };
    items.push(menu('menu-areas', 'Service Areas', urls.serviceAreas, shown.map((s) => ({ name: s.name, url: s.url })), all, cur, shown.length > 7));
  } else {
    // Spec §5: a plain link when there are no suburbs (and only if the page exists).
    if (site.byUrl.has(urls.serviceAreas)) items.push(`<li class="nav-item"><a class="nav-link" href="${urls.serviceAreas}">Service Areas</a></li>`);
  }
  if (has.blog) {
    items.push(menu('menu-blog', 'Blogs', urls.blog, guides.map((g) => ({ name: g.short, url: g.url })), { name: 'View all blogs', url: urls.blog }, cur));
  }
  if (has.about) items.push(`<li class="nav-item"><a class="nav-link" href="${urls.about}"${cur === urls.about ? ' aria-current="page"' : ''}>About</a></li>`);
  items.push(`<li class="nav-item"><a class="nav-link" href="${urls.contact}"${cur === urls.contact ? ' aria-current="page"' : ''}>Contact</a></li>`);

  return `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    ${brand(site, ctx)}
    <nav class="nav" id="site-nav" aria-label="Main">
      <ul class="nav-list">${items.join('\n')}</ul>
    </nav>
    ${callButton(site, 'btn btn-primary header-call')}
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="sr-only">Menu</span>${icon('menu', 'icon icon-menu')}${icon('close', 'icon icon-close')}</button>
  </div>
</header>`;
}

export function footer(site, ctx) {
  const { business: b, urls, has, services, suburbs, guides, claims } = site;
  const col = (title, links) => (links.length ? `<div><h2>${e(title)}</h2><ul>${links.map((l) => `<li><a href="${l.url}">${e(l.name)}</a></li>`).join('')}</ul></div>` : '');
  const svcLinks = [...services].sort((a, b2) => a.name.localeCompare(b2.name)).slice(0, 5).map((s) => ({ name: s.name, url: s.url }));
  if (has.services) svcLinks.push({ name: 'All Services', url: urls.cityHub });
  const company = [
    has.about && { name: 'About Us', url: urls.about },
    { name: 'Contact', url: urls.contact },
    has.suburbs && { name: 'Service Areas', url: urls.serviceAreas },
    has.blog && { name: 'Blog', url: urls.blog },
    { name: 'Request a Quote', url: urls.quote },
  ].filter(Boolean);
  const areaLinks = suburbs.slice(0, 6).map((s) => ({ name: s.name, url: s.url }));

  // Up to 4 short badges; claim badges only when the claim is set (spec §5).
  const badges = [];
  if (claims.license && claims.insured) badges.push(['check', 'Licensed & insured']);
  if (Number(claims.yearsInBusiness) > 0) badges.push(['check', `${Number(claims.yearsInBusiness)} years in business`]);
  if (Number(claims.warrantyYears) > 0) badges.push(['check', `${Number(claims.warrantyYears)}-year warranty`]);
  if (claims.freeEstimate) badges.push(['check', 'Free estimates']);
  if (services.length) badges.push(['tools', `${services.length} garage door ${services.length === 1 ? 'service' : 'services'}`]);
  if (suburbs.length) badges.push(['pin', `${suburbs.length} nearby ${suburbs.length === 1 ? 'community' : 'communities'}`]);
  if (guides.length) badges.push(['book', `${guides.length} homeowner ${guides.length === 1 ? 'guide' : 'guides'}`]);
  badges.push(['map', `Based in ${b.city}, ${b.state}`]);

  const legal = [
    has.privacy && { name: 'Privacy', url: urls.privacy },
    has.terms && { name: 'Terms', url: urls.terms },
    has.accessibility && { name: 'Accessibility', url: urls.accessibility },
  ].filter(Boolean);

  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <span class="brand-name">${e(b.name)}<small>Garage door service · ${e(b.city)}, ${e(b.state)}</small></span>
        <address>${b.address ? e(b.address) : `${e(b.city)}, ${e(b.state)}`}</address>
        ${b.phone ? `<a class="footer-phone" href="${b.phone.href}">${e(b.phone.display)}</a>` : ''}
        ${b.email ? `<p><a href="mailto:${e(b.email)}">${e(b.email)}</a></p>` : ''}
      </div>
      ${col('Services', has.services ? svcLinks : [])}
      ${col('Company', company)}
      ${col('Service Areas', areaLinks)}
    </div>
    <ul class="badges">${badges.slice(0, 4).map(([i, t]) => `<li>${icon(i)}${e(t)}</li>`).join('')}</ul>
    <div class="footer-bottom">
      <span>© ${ctx.year} ${e(b.name)}</span>
      ${legal.length ? `<ul>${legal.map((l) => `<li><a href="${l.url}">${e(l.name)}</a></li>`).join('')}</ul>` : ''}
    </div>
  </div>
</footer>`;
}

export function mobileBar(site) {
  return `<div class="mobile-bar">${callButton(site, 'btn btn-dark', 'Call')}${quoteButton(site, 'btn btn-primary')}</div>`;
}

export function documentHtml({ site, page, ctx, body, schema, preload }) {
  const b = site.business;
  const canonical = `https://${b.domain}${page.url}`;
  const og = ctx.images.og;
  const ogImage = og ? `https://${b.domain}${og.src}` : '';
  const jsonLd = schema.length ? `<script type="application/ld+json">${JSON.stringify(schema.length === 1 ? schema[0] : { '@context': 'https://schema.org', '@graph': schema.map(({ '@context': _, ...rest }) => rest) }).replace(/</g, '\\u003c')}</script>` : '';
  return `<!doctype html>
<html lang="en" ${themeAttributes(ctx.theme || 'variant-1')}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(page.title)}</title>
<meta name="description" content="${e(page.description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${page.kind === 'post' ? 'article' : 'website'}">
<meta property="og:site_name" content="${e(b.name)}">
<meta property="og:title" content="${e(page.title)}">
<meta property="og:description" content="${e(page.description)}">
<meta property="og:url" content="${canonical}">
${ogImage ? `<meta property="og:image" content="${ogImage}">\n<meta property="og:image:width" content="${og.width}">\n<meta property="og:image:height" content="${og.height}">\n<meta property="og:image:alt" content="${e(og.alt)}">` : ''}
<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${e(page.title)}">
<meta name="twitter:description" content="${e(page.description)}">
<meta name="twitter:url" content="${canonical}">
${ogImage ? `<meta name="twitter:image" content="${ogImage}">` : ''}
<meta name="theme-color" content="${ctx.tokens['--brand']}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${preload ? `<link rel="preload" as="image" href="${preload.src}"${preload.srcset ? ` imagesrcset="${preload.srcset}" imagesizes="100vw"` : ''} fetchpriority="high">` : ''}
<link rel="stylesheet" href="${ctx.cssHref}">
<style>${ctx.tokensCss}</style>
${jsonLd}
</head>
<body class="page-${page.kind}">
${header(site, page, ctx)}
<main id="main">
${body}
</main>
${footer(site, ctx)}
${mobileBar(site)}
<script src="${ctx.jsHref}" defer></script>
</body>
</html>
`;
}
