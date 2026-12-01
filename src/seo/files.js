// Spec §3.7: sitemap, robots and llms.txt from the pages actually built.
import { plain } from '../render/markdown.js';

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function sitemapXml(site) {
  const rows = site.pages.map((p) => {
    const last = p.file?.json.page?.last_updated;
    const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(last || '') ? `<lastmod>${last}</lastmod>` : '';
    return `  <url><loc>${xml(`https://${site.business.domain}${p.url}`)}</loc>${lastmod}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
}

export function robotsTxt(site) {
  return `User-agent: *\nAllow: /\n\nSitemap: https://${site.business.domain}/sitemap.xml\n`;
}

const GROUPS = [
  ['Main pages', ['home', 'about', 'contact', 'quote', 'garage-doors', 'faq', 'reviews', 'financing', 'maintenance-plans']],
  ['Services', ['city-hub', 'service']],
  ['Service areas', ['service-areas', 'suburb']],
  ['Services by area', ['subsvc']],
  ['Guides', ['blog', 'post']],
  ['Legal', ['legal']],
];

export function llmsTxt(site) {
  const b = site.business;
  const lines = [`# ${b.name}`, '', `> Garage door service in ${b.city}, ${b.state}${site.suburbs.length ? ` and ${site.suburbs.length} nearby communities` : ''}.`, ''];
  lines.push('## Contact', '');
  if (b.phone) lines.push(`- Phone: ${b.phone.display}`);
  if (b.email) lines.push(`- Email: ${b.email}`);
  lines.push(`- ${b.address ? `Address: ${b.address}` : `Area: ${b.city}, ${b.state}`}`);
  if (b.hours) lines.push(`- Hours: ${b.hours}`);
  lines.push(`- Quote: https://${b.domain}${site.urls.quote}`, '');
  lines.push('## Local facts', '');
  lines.push(`- Based in ${b.city}, ${b.stateName}`);
  if (b.population) lines.push(`- ${b.city} population: ${b.population.toLocaleString('en-US')}`);
  if (site.services.length) lines.push(`- Services: ${site.services.map((s) => s.name).join(', ')}`);
  if (site.suburbs.length) lines.push(`- Communities served: ${site.suburbs.map((s) => s.name).join(', ')}`);
  lines.push('');
  for (const [title, kinds] of GROUPS) {
    const pages = site.pages.filter((p) => kinds.includes(p.kind));
    if (!pages.length) continue;
    lines.push(`## ${title}`, '');
    for (const p of pages) lines.push(`- [${plain(p.h1)}](https://${b.domain}${p.url}): ${plain(p.description)}`);
    lines.push('');
  }
  return lines.join('\n');
}
