// Section bodies → HTML. Supports what the content actually uses:
// paragraphs, - / 1. lists, **bold**, *italic*, `code`, [links](/x).
// Everything else is escaped.
import { escapeHtml } from '../util/text.js';

export function inline(md) {
  let s = escapeHtml(md);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const ext = /^https?:/i.test(href);
    return `<a href="${href}"${ext ? ' rel="noopener"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  return s;
}

export function markdown(md) {
  const blocks = String(md || '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
  const out = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
    if (!lines.length) continue;
    let i = 0;
    let para = [];
    const flush = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); para = []; };
    while (i < lines.length) {
      const ul = lines[i].match(/^\s*[-*•]\s+(.*)$/);
      const ol = lines[i].match(/^\s*\d+[.)]\s+(.*)$/);
      if (ul || ol) {
        flush();
        const tag = ul ? 'ul' : 'ol';
        const items = [];
        while (i < lines.length) {
          const m = tag === 'ul' ? lines[i].match(/^\s*[-*•]\s+(.*)$/) : lines[i].match(/^\s*\d+[.)]\s+(.*)$/);
          if (!m) break;
          items.push(`<li>${inline(m[1])}</li>`);
          i++;
        }
        out.push(`<${tag}>${items.join('')}</${tag}>`);
        continue;
      }
      const h = lines[i].match(/^#{3,6}\s+(.*)$/);
      if (h) { flush(); out.push(`<h3>${inline(h[1])}</h3>`); i++; continue; }
      para.push(lines[i].trim());
      i++;
    }
    flush();
  }
  return out.join('\n');
}

// Plain text (for excerpts, schema, llms.txt).
export function plain(md) {
  return String(md || '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function firstParagraph(md) {
  return plain(String(md || '').split(/\n{2,}/)[0]);
}
