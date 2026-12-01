// Spec §3.4.7: every dropped page and every text edit is listed. Never silent.
export function createReport(domain) {
  return {
    domain,
    contentFolder: null,
    notes: [],
    skipped: [],      // files not read as pages (manifests, refusal notes, technical)
    dropped: [],      // { file, kind, reason }
    edits: [],        // { where, rule, detail }
    titleCuts: [],    // { url, from, to }
    descriptionCuts: [],
    contentClaims: [],// claim-like phrases found inside content text (for overrides)
    qa: { passed: null, failures: [], warnings: [] },
    counts: {},
    drop(file, kind, reason) { this.dropped.push({ file, kind, reason }); },
    edit(where, rule, detail) { this.edits.push({ where, rule, detail }); },
    note(msg) { this.notes.push(msg); },
  };
}

export function reportToMarkdown(r) {
  const lines = [`# Build report — ${r.domain}`, ''];
  lines.push(`- Content folder: \`${r.contentFolder}\``);
  for (const [k, v] of Object.entries(r.counts)) lines.push(`- ${k}: ${v}`);
  lines.push(`- QA: ${r.qa.passed ? 'PASS' : 'FAIL'} (${r.qa.failures.length} failures, ${r.qa.warnings.length} warnings)`, '');
  const section = (title, rows, fmt) => {
    lines.push(`## ${title} (${rows.length})`, '');
    if (!rows.length) lines.push('None.');
    for (const row of rows) lines.push(`- ${fmt(row)}`);
    lines.push('');
  };
  section('Notes', r.notes, (n) => n);
  section('QA failures', r.qa.failures, (f) => `\`${f.url}\` ${f.check}: ${f.detail}`);
  section('QA warnings', r.qa.warnings, (f) => `\`${f.url}\` ${f.check}: ${f.detail}`);
  section('Dropped pages', r.dropped, (d) => `\`${d.file}\` (${d.kind}): ${d.reason}`);
  section('Title cuts (candidates for an override)', r.titleCuts, (t) => `\`${t.url}\` "${t.from}" → "${t.to}"`);
  section('Description cuts', r.descriptionCuts, (t) => `\`${t.url}\` ${t.from.length} → ${t.to.length} chars`);
  section('Claim-like phrases inside content text', r.contentClaims, (c) => `\`${c.url}\` "${c.phrase}"`);
  section('Text edits', r.edits, (e) => `${e.where} [${e.rule}] ${e.detail}`);
  section('Skipped files', r.skipped, (s) => `\`${s.file}\`: ${s.reason}`);
  return lines.join('\n');
}
