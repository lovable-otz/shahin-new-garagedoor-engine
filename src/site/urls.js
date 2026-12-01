// THE URL factory (spec §4). Every URL on the site is made here, nowhere else.
// Every URL has a leading and a trailing slash (spec §4.2).
export function makeUrls(citySlug) {
  return {
    home: '/',
    cityHub: `/${citySlug}/`,
    serviceAreas: '/service-areas/',
    service: (slug) => `/${slug}/`,
    suburb: (slug) => `/${slug}/`,
    subsvc: (suburb, service) => `/${suburb}/${service}/`,
    blog: '/blog/',
    post: (slug) => `/blog/${slug}/`,
    about: '/about/',
    contact: '/contact/',
    faq: '/faq/',
    quote: '/request-a-quote/',
    garageDoors: '/garage-doors/',
    privacy: '/privacy/',
    terms: '/terms/',
    accessibility: '/accessibility/',
    reviews: '/reviews/',
    financing: '/financing/',
    maintenancePlans: '/maintenance-plans/',
  };
}

// Normalise an export URL (page.url or an in-text href) to a lookup key.
export function exportKey(href, domain) {
  let h = String(href || '').trim();
  if (domain) h = h.replace(new RegExp(`^https?://(www\\.)?${domain.replace(/\./g, '\\.')}`, 'i'), '');
  h = h.replace(/[?#].*$/, '').toLowerCase();
  if (!h.startsWith('/')) h = `/${h}`;
  return h.replace(/\/+$/, '') || '/';
}
