// Spec §3.8 build gate (+ plan Phase 6/8). A failure fails the site's build.
// Claim check: generator text must never make a claim the settings don't
// back. Content text (between <!--c--> markers) is read-only, so a claim
// there is reported as a warning for an override, not a failure.
const CLAIMS = [
  ['open247', /\b24\/7\b|\b24[- ]hours?\b|around[- ]the[- ]clock/i],
  ['sameDay', /\bsame[- ]day\b/i],
  ['freeEstimate', /\bfree (estimates?|quotes?|inspections?)\b/i],
  ['noServiceCallFee', /\bno (service[- ]call|trip) fee\b/i],
  ['license', /\blicen[cs]ed\b/i],
  ['insured', /\b(insured|bonded)\b/i],
  ['warrantyYears', /\bwarrant(y|ies)\b|\bguarantee[ds]?\b/i],
  ['yearsInBusiness', /\b\d+\+?\s*years?\s+(in business|of experience|experience)\b/i],
  ['certifications', /\bcertified\b|\bcertifications?\b/i],
  ['financing', /\bfinancing\b|\b0% apr\b|\bmonthly payments\b/i],
  ['reviews', /\b(5|five)[- ]star\b|\b\d(\.\d)?\s*(out of 5|stars?)\b|\brated\s+\d/i],
  ['upfrontPricing', /\b(flat[- ]rate|upfront pric\w*|up-front pric\w*)\b|\$\s?\d/i],
  ['awards', /\baward(s|-winning)?\b/i],
];

const visibleText = (html) => html
  .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
  .replace(/<head\b[\s\S]*?<\/head>/i, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ');

const claimSet = (claims, key) => {
  const v = claims[key];
  if (key === 'reviews') return Array.isArray(claims.reviews) && claims.reviews.length > 0;
  if (key === 'awards') return Array.isArray(claims.awards) && claims.awards.length > 0;
  return Array.isArray(v) ? v.length > 0 : !!v;
};

export function checkPage(site, page, html, assets, report) {
  const fail = (check, detail) => report.qa.failures.push({ url: page.url, check, detail });
  const warn = (check, detail) => report.qa.warnings.push({ url: page.url, check, detail });

  // Exactly one H1.
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) fail('one-h1', `${h1} <h1> elements`);

  // No dead internal links (pages, assets, root files).
  const refs = new Set();
  for (const m of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)[^"]*"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/\s(?:srcset|imagesrcset)="([^"]+)"/g)) for (const part of m[1].split(',')) refs.add(part.trim().split(/\s+/)[0]);
  for (const r of refs) {
    if (!r.startsWith('/') || r.startsWith('//')) continue;
    if (site.byUrl.has(r)) continue;
    if (assets.has(r)) continue;
    fail('dead-link', r);
  }

  // No tel: link without a real phone; and only the real number.
  const tels = [...html.matchAll(/href="(tel:[^"]*)"/g)].map((m) => m[1]);
  if (!site.business.phone && tels.length) fail('tel-without-phone', `${tels.length} tel: link(s)`);
  if (site.business.phone) for (const t of tels) if (t !== site.business.phone.href) fail('wrong-tel', t);

  // Images: alt text and dimensions.
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\salt="[^"]+"/.test(tag)) fail('img-alt', tag.slice(0, 120));
    if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) fail('img-size', tag.slice(0, 120));
  }

  // Title / description limits (spec §3.6).
  if (page.title.length > 60) fail('title-length', `${page.title.length} chars`);
  if (page.description.length > 158) fail('description-length', `${page.description.length} chars`);
  if (/…|\.\.\./.test(page.title) || /…/.test(page.description)) fail('ellipsis', 'title/description contains an ellipsis');

  // Claims.
  const generated = visibleText(html.replace(/<!--c-->[\s\S]*?<!--\/c-->/g, ' '));
  const contentText = [...html.matchAll(/<!--c-->([\s\S]*?)<!--\/c-->/g)].map((m) => visibleText(m[1])).join(' ');
  for (const [key, re] of CLAIMS) {
    if (claimSet(site.claims, key)) continue;
    const g = generated.match(re);
    if (g) fail('claim-without-data', `generator text says "${g[0]}" but "${key}" is not set`);
    // Content: report affirmative mentions only (skip "we don't advertise
    // 24-hour dispatch", "not a guarantee", income figures), once per claim.
    const global = new RegExp(key === 'upfrontPricing' ? /\b(flat[- ]rate|upfront pric\w*|up-front pric\w*)\b|\$\s?\d[\d,]*(?:\.\d+)?\s*(?:service|trip|call|fee|off|flat|to fix|repair|install|per)\b/i.source : re.source, 'gi');
    for (const c of contentText.matchAll(global)) {
      const before = contentText.slice(Math.max(0, c.index - 60), c.index).toLowerCase();
      if (/\b(no|not|don't|do not|won't|never|without|instead of|rather than|isn't|aren't|can't|cannot)\b[^.!?,;()]*$/.test(before)) continue; // negation in the same clause only
      report.contentClaims.push({ url: page.url, claim: key, phrase: contentText.slice(Math.max(0, c.index - 50), c.index + c[0].length + 50).trim() });
      break;
    }
  }
}

export function checkSite(site, sitemap, report) {
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (urls.length !== site.pages.length) report.qa.failures.push({ url: '/sitemap.xml', check: 'sitemap-count', detail: `${urls.length} URLs for ${site.pages.length} pages` });
  if (new Set(urls).size !== urls.length) report.qa.failures.push({ url: '/sitemap.xml', check: 'duplicate-url', detail: 'sitemap has duplicate URLs' });
  for (const p of site.pages) if (!/^\/([a-z0-9-]+\/)*$/.test(p.url)) report.qa.failures.push({ url: p.url, check: 'url-shape', detail: 'URL must have leading and trailing slash, lowercase slug segments' });
  // Duplicate titles are not a spec failure, but each is listed so it can
  // get a per-page override (config/overrides.json).
  const byTitle = new Map();
  for (const p of site.pages) byTitle.set(p.title, [...(byTitle.get(p.title) || []), p.url]);
  for (const [title, urls2] of byTitle) if (urls2.length > 1) report.qa.warnings.push({ url: urls2.join(' + '), check: 'duplicate-title', detail: `"${title}" (content gives these pages the same title; add an override)` });
  report.qa.passed = report.qa.failures.length === 0;
}

// "Who we are" on an inner page only when the home page has it too (user
// decision 2026-12-02). pagesWithWho: the pages whose HTML has the section.
export function checkWho(pagesWithWho, report) {
  if (!pagesWithWho.length || pagesWithWho.some((p) => p.kind === 'home')) return;
  for (const p of pagesWithWho) report.qa.failures.push({ url: p.url, check: 'who-not-on-home', detail: '"Who we are" is on this page but not on the home page' });
}
