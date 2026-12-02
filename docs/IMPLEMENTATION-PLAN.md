# New Garage-Door Engine — Implementation Plan

Plan for building a fresh generator that implements
[`SITE-GENERATION-REFERENCE.md`](SITE-GENERATION-REFERENCE.md) (the spec).
Written 2026-11-30 after reading the spec and checking it against the real
data in `../garagedoor-engine/`. Re-checked the same day with a dry run of
the spec's page rules over all 217 exports. That run confirmed the numbers
below and added gaps G9–G13 (section 6).

The spec is the contract. This plan only adds what the spec leaves open:
where the inputs come from, how the code is laid out, the build order, and
the gaps the real data exposed (section 6).

## Status (2026-12-02)

- Built sites are locked (user decision): `src/lock.js` (lock file + file
  hashes, `lock` command), `build` refuses a locked site (`--rebuild` only on
  request), batch reports LOCKED instead of rebuilding. `src/update.js` +
  `update` command change one section (or page) of a locked site and nothing
  else; sections carry `data-s` names. Tests: `test/lock.test.js`. Acworth
  (`dist/`) and the 10 variant previews were locked as built (no rebuild).

## Status (2026-12-01)

**Changed today** (Acworth only; details in `CLAUDE.md` → Design):
- **Variants.** 10 looks named `variant-1` … `variant-10`, each with one
  fixed colour palette (the sheet's Primary Color is no longer used). On the
  home page all 14 section parts have 10 different designs (the `DESIGNS`
  table in `src/design/theme.js`, tested). Acworth stays on `variant-1`.
- **Pages redesigned:** About (story blocks + "At a glance" panel), FAQ
  (header with counts, questions, Read-more tiles), Privacy / Terms /
  Accessibility (document layout with "On this page", no marketing), 404
  (door art + real links), service / suburb / suburb × service text
  (numbered article + contents list + quote card + related links), city hub
  header facts.
- **Contrast:** brand text is now tuned against every light and dark
  surface it sits on (Acworth's orange text is one shade darker).
- **Review:** every page type of all 10 variants checked at phone and
  desktop with `scripts/audit.mjs` (sideways scroll, contrast, overlaps,
  broken images) and by eye. Final run on the Acworth site: 17 page types
  × 3 widths, 51/51 clean. `npm test`: 18/18. QA gate: pass, 0 failures.
- **Previews:** `variant-previews` launch config — a list of all variants
  on 8140, variant-N on 8140 + N, built into `.cache/previews/`.

**Left / open:**
- The engine is in git: private repo `lovable-otz/shahin-new-garagedoor-engine`, branch `main`, tag `v0.1.0` (generated sites are not tracked).
- 2 QA warnings: duplicate titles from the content (`/` = `/garage-door-repair/`,
  `/hiram/` = `/hiram/garage-door-repair/`). Fix with `config/overrides.json`
  if wanted.
- 17 content claims are reported (text in the content files, not generator
  text); they are listed in the Acworth report for a human check.
- Only Acworth has been built since the variant work; the other 216 content
  folders have not been rebuilt (they need the user's go-ahead).
- `/garage-doors/` kept its existing design. On phones the 8-service list
  is still about 3,000px long (one card per row).
- The audit can't see colours painted by `::before/::after`; variant-6's
  arrow steps and variant-8's logo block need an eye check if changed.
- LeadConnector form and Google map still unverified in the local preview.

## Status (2026-11-30)

**Built.** Phases 0–8 are done for single-site builds (decision 1 below:
the engine takes one content folder at a time; decision 2: one new design
with the brand colour and the home-section shuffle). Phase 9 (rollout) is
not started and nothing is pushed.

- `node src/cli.js build acworthgaragedoorpros.com` → 98 pages, §4.3
  breakdown exact, QA pass. The golden test checks this.
- `node scripts/check-all.mjs` → all 217 content folders build, **17,748
  pages, 0 QA failures, 0 errors**. That is 12 more than the 17,736 dry-run
  estimate, because G1 and G10 recover pages the dry run could not count.
- Gap rules G1–G13 are applied as proposed, with two changes found while
  building: G5 (neighborhood names are kept in the text) and the new G14
  (tel: links inside the content). See section 6.
- `npm test`: 12 tests (unit rules + golden Acworth).
- Home page order is fixed, not shuffled (user decision): Services → How
  it works → Who we are → stats → What to expect → gallery → service areas
  → blog → reviews → brands → FAQ. This departs from spec §6.1 in two
  places: there is no per-site shuffle, and About sits right after How it
  works instead of right before the FAQ. The other §6.1 rules still hold.
  No page has a mid CTA banner any more (user decision; spec §6.1–6.4).
  The city hub and service areas keep the "Don't see your area?" message
  as a text line under the coverage list.
- "About our work" sits on the home page right after Service areas (user
  decision). It shows the home file's own `sections[]` (§6.1 allows them)
  as a tile grid: a photo tile, a dark tile, a tint tile and plain tiles,
  each with an excerpt and "Read more". So From the blog no longer follows
  Service areas directly. 215 of 217 homes have 5 sections; the 3-section
  and 1-section homes have their own layouts. "Who we are" is a two-column block: a process
  photo with an inset and a location badge, the about page's H1 and meta,
  and two about-page highlights.
- Not verified: the LeadConnector form and the Google map do not load in
  the local preview pane (no outside network there). The embed markup is
  the standard one, and the form iframe now loads eagerly so the embed
  script can show it.

---

## 1. What exists today (measured, not assumed)

| Input (spec §1) | Where it actually is | Notes |
|---|---|---|
| Business list | `../garagedoor-engine/GarageDoor_1000_SITE_BUILD_SHEET.xlsx`, tab **Site Build Sheet** | 1000 rows: `#`, Domain, Business Name, City, Address, State, Primary Color |
| City facts | same workbook, tab **GDR-1000-TAB1-CITIES** | 1002 rows: serial, tier, population, lat, lng, county_fips, suburbs_found, neighborhoods_found, demand_per_mo, Purchased Domain |
| Real contact list | `../garagedoor-engine/engine/config/business-contacts.js` | ~1000 domains → `{ phone, address }`; itself generated from the assignment sheet |
| Site settings | none per site yet | every claim starts **off** (spec §1) |
| Content folders | `../garagedoor-engine/contents/<domain>/` | **217** exports, all domain-named, all in the `01-…07-` format, 0–120 JSON files each (median 85) |
| Images | GitHub `OrangeToolzBD/Garage-Door-Images`, one folder per domain; local copies in `../garagedoor-engine/engine/images/site-wise-images/` + a stock pool | the spec does not cover images; the gallery needs them |
| Quote form | LeadConnector embed, URL in `../garagedoor-engine/engine/config/quote-form.js`, called with `?domain=<domain>` | spec §6.6 "sends the site's domain with each lead" |

Content totals across the 217 exports: 10,397 suburb×service, 1,732 service,
1,698 guide, 1,519 trust, 1,304 suburb, 652 neighborhood, 217 home, 215 hub,
and 25 files with no `page` block at all. 62 `.txt` refusal notes (the
earlier figure of 496 also counted the 434 `robots.txt`/`llms.txt` files in
`06-technical/`). No file has a `status` other than `ok`, and every file is
valid JSON.

Dry run of the spec rules (2026-11-30):

| Check | Result |
|---|---|
| Acworth page count | **98** (8 services, 8 suburbs, 64 suburb×service, 6 guides), matching spec §4.3 |
| Fleet page count | **17,736** pages over 217 sites, 42–106 per site; every site has ≥ 1 published suburb |
| Joins | all 217 content domains are in the workbook and in the contact list, all with a real phone |
| Bare phone digits | 2,662 hits, every one equal to that site's own number (spec §3.4.1 is safe) |
| In-text links | 4,916 links; 8 point to no page in the export: 7 to the page-less G1 files, 1 typo (`/coverage/shenandoea/`, falls back to `/service-areas/`) |
| Service file names | every `02-service-lines/` file maps to the §4.1 list with no unknown slug |
| Suburb drops | no suburb hits a reserved slug, a service slug or the city slug; 1 suburb has no suburb-service page; 12 neighborhoods share a suburb slug |
| Titles | 8,303 of 17,734 are over 60 chars; 3,293 have no ` \| ` brand suffix (G11); none contain "…" |
| Meta descriptions | **9,532** are over 158 chars (G9) |
| Empty sections | 24 `sections[]` items have an empty body (G12) |

`new-garagedoor-engine/` currently holds only `docs/` and is **not** a git repo.

The old engine's own notes (`../garagedoor-engine/engine/CLAUDE.md`, as of
2026-09-01) list 73 built sites, 66 of them live, plus later batches. Its
`dist/` holds 219 entries and `../garagedoor-sites/` holds `phase-1-360/` and
`Phase-2-640/`. Which sites are live today has to be checked against the
GitHub remotes, as those notes say, before decision 1 is made.

---

## 2. Ground rules for the build

- **No code is copied from the old engine.** The spec says the process does
  not depend on existing code. The old engine's *data* (workbook, contacts,
  images, quote-form URL) is read as input, never its modules.
- **Read-only inputs.** The workbook and `contents/` are never written to.
  All fixes happen in memory (spec §2, §3.4).
- **No fabrication** is enforced in code, not just in docs: every
  claim-dependent section takes its value from settings and returns nothing
  when the value is empty.
- **One URL factory.** Every URL is made in one module. Nav, footer,
  sidebar, in-text links, breadcrumbs, schema and sitemap all read the same
  built-page list, so a dead link is impossible by construction and the QA
  check proves it.
- **Nothing is pushed or deployed** by this engine until there is a separate,
  explicit decision about which sites it replaces (section 7, decision 1).
  Output goes to `new-garagedoor-engine/dist/`, never to the old engine's
  `dist/` or `main-clones/`.
- **Stack:** Node 20+, ESM, zero npm dependencies (same toolchain the team
  already runs). The `.xlsx` is read with a small zip + XML reader on top of
  the built-in `zlib`. Tests use the built-in `node:test`.

---

## 3. Code layout

```
new-garagedoor-engine/
  CLAUDE.md                  handoff notes: state, commands, conventions
  package.json               "type": "module", no dependencies
  config/
    paths.js                 where the workbook, contents, images live
    services.js              the spec §4.1 table: id, name, aliases, URL slug
    reserved-slugs.js        root slugs a suburb may never use (spec §3.4)
    site-settings.json       per-domain claims; all off by default
    overrides.json           per-page title/description/H1 (spec §3.6); empty at start
    quote-form.js            embed URL + height
  data/
    contacts.json            imported once from business-contacts.js
  src/
    cli.js                   build | inspect | report commands
    inputs/
      xlsx.js                zero-dep workbook reader
      business.js            row + city facts + contacts + settings (§3.1)
    content/
      locate.js              find the folder: domain → city-state → city (§3.2)
      read.js                read + classify every file (§3.3)
      ids.js                 service id from aliases, suburb×service split
      clean.js               phone digits, drops, dedupe (§3.4)
      text.js                in-text link rewrite, unpublished-suburb removal
      report.js              every dropped page + every text edit
    site/
      urls.js                THE URL factory (§4)
      pages.js               the built-page list (§3.5)
      meta.js                title fitting, description, overrides (§3.6)
      shared.js              nav, footer, mobile bar, sidebar data (§5)
    render/
      markdown.js            section bodies → HTML
      layout.js              <head>, header, footer, mobile bar
      sections/              one file per section (hero, trust bar, stats, …)
      templates/             home, content, city hub, service areas, contact,
                             quote, garage doors, blog index, faq, legal (§6)
      schema.js              LocalBusiness, Service, FAQPage, BreadcrumbList
    design/                  the engine's own design (tokens + CSS)
    seo/                     sitemap.xml, robots.txt, llms.txt (§3.7)
    assets/                  per-domain images, stock fallback, resizing
    qa/checks.js             build gate (§3.8)
  test/                      unit tests + small fixture exports
```

---

## 4. Build phases

Each phase ends with a check that can be run, not eyeballed. Acworth
(`acworthgaragedoorpros.com`) is the golden site because the spec gives its
expected numbers.

### Phase 0 — Scaffold
`git init`, `package.json`, `CLAUDE.md`, `config/paths.js`, empty test run.
**Done when:** `npm test` runs green with zero tests.

### Phase 1 — Inputs (§1, §3.1)
xlsx reader; join the business row to its city-facts row by Purchased
Domain (fall back to city + state); apply real phone + address from
`data/contacts.json`; load settings (all off).
**Done when:** `node src/cli.js inspect acworthgaragedoorpros.com` prints the
joined record, and a fleet run shows how many of the 1000 rows have a city
match, a real phone and a content folder.

### Phase 2 — Content load and clean (§2, §3.2–3.4)
Recursive read, skip rules (§2.3), classify by `page.type` with file-name
fallback, service id via aliases, suburb×service split from `custom_id`
then `page.url`, the 25 page-less files (gap G1), the hash service ids
(gap G10), empty sections (gap G12), all §3.4 drops, the drop report.
**Done when:** Acworth loads as 1 home, 1 hub, 8 services, 6 guides,
8 suburbs, 7 trust/legal, 64 suburb×service; all 217 exports load with
no crash and a per-site drop report; the three G10 files load as
`new-door-installation` / `emergency-garage-door` pages.

### Phase 3 — URLs, page list, text fixes (§3.5, §4, §3.4.5–6)
URL factory, the built-page list with the §3.5 "built when" rules,
breadcrumbs from the URL, in-text link rewrite (dropped targets → the page
that kept the slug, else `/service-areas/`), unpublished-suburb name
removal (gap G4).
**Done when:** Acworth's page list is exactly **98** pages matching the §4.3
table, and every rewritten in-text link on all 217 sites resolves to a page
in its own list.

### Phase 4 — Render on a plain structural layout (§5, §6)
Shared parts, every section, every template, in the exact section order of
§6. Minimal neutral CSS only, so structure can be checked before design.
Home middle-section order is shuffled per site from a domain seed while
keeping the §6.1 order rules.
**Done when:** Acworth builds to 98 `index.html` files and each page's
sections appear in the §6 order, with the hidden-when rules honoured
(no reviews, brands, financing, warranty or claim badges anywhere, since no
real values exist yet).

### Phase 5 — Meta, schema, SEO files (§3.6–3.7)
Title fitting (gaps G2, G3, G11), 158-char descriptions (gap G9), per-page
overrides from `config/overrides.json`,
canonical + OG + Twitter tags, JSON-LD per §6, sitemap/robots/llms from the
built list only.
**Done when:** no title > 60 or description > 158 chars on all 217 sites,
no "…" anywhere, sitemap URL count == built page count.

### Phase 6 — QA gate (§3.8)
Exactly one H1, no dead internal links, no duplicate URLs, no claim text
without data, no `tel:` link when there is no real phone. A failing check
fails the build for that site.
**Done when:** a full fleet build of all 217 exports reports per site:
pages built, pages dropped, QA pass/fail, and the fleet total is 0 QA
failures.

### Phase 7 — Design (spec leaves this to the engine)
Design tokens, brand colour from the site's variant (variant-1 … variant-10, one fixed palette each; user decision 2026-11-30 replaces the sheet's Primary Color), typography,
responsive layout down to phone width, accessible contrast. Scope depends on
decision 2.
**Done when:** Acworth reviewed in a local preview on desktop and mobile,
then signed off.

### Phase 8 — Images and quote form
Per-domain images (logo, hero, service, gallery, blog, OG) with stock
fallback, responsive copies, alt text; the quote embed with `?domain=`.
**Done when:** every `<img>` resolves, has alt text, and has a width/height;
the quote page loads the form with the right domain.

### Phase 9 — Pilot and rollout
Build a small pilot set, compare page lists and URLs with what is live, then
agree the deploy path. Gated on decision 1; no push before that.

---

## 5. Tests

- **Unit:** alias → service mapping; `custom_id` split; the page-less-file
  fallback; reserved-slug and service-slug suburb drops; suburb-vs-
  neighborhood dedupe; title fitting; suburb-name removal inside lists
  ("A, B and C" with B removed → "A and C"); phone-digit formatting changes
  only the exact business number; a hash service id in `custom_id` falls
  back to the last segment of `page.url` (G10); a title with no ` | ` keeps
  the whole title as `<page>` (G11); description cut at a sentence or word
  boundary (G9); an empty section body is skipped (G12); a typo link
  (`/coverage/shenandoea/`) resolves to `/service-areas/`.
- **Golden:** Acworth = 98 pages with the §4.3 breakdown.
- **Fleet:** all 217 exports build with 0 QA failures and 17,736 pages in
  total (the dry-run figure; any change must be explained by a gap rule);
  the drop report is the only place a missing page may appear.

---

## 6. Gaps the real data exposed (spec is silent or literal)

| # | Gap | Proposed handling |
|---|---|---|
| G1 | **25 files have no `page` block** (alpharetta, memphis, needham, long beach; at folder root). 23 are suburb×service, 2 are city services. The spec forbids splitting the file name, but these have no `custom_id` or `url`. | Strip `<city>-<st>-ss-`, match the tail against the service aliases (longest first), and accept only if the rest is a known suburb slug. Otherwise drop and report. |
| G2 | **Title brand.** The spec writes `<page> \| <City> Garage Door Pros`, but 808 titles belong to "… Garage Door Co" sites. | Use the business name from the sheet (identical for "Pros" sites). |
| G3 | **Titles that still don't fit.** About 47% of content titles are > 60 chars; 185 are > 60 even without the brand. The spec says "no …" but gives no last step. | Cut at the last whole word ≤ 60 chars with no ellipsis, and list each one in the report so it can get an override. |
| G4 | **Removing unpublished suburb names** can break lists ("Austell, , and Dallas"). | List-aware removal (commas, "and", "or"); a sentence that would be left with nothing gets dropped; every edit is logged. |
| G5 | **Neighborhoods.** 652 neighborhood files in 128 exports, but every export has `07-suburb-services/` and neighborhoods never have suburb-service pages, so §3.4.3 drops them all. | Follow the spec (drop + report). **Built:** their *names* are not removed from the text. §3.4.6 says "unpublished suburbs", and a neighborhood is part of the city the site already serves. Removing them would have dropped ~1,270 sentences across 126 sites. |
| G6 | **Gallery is "never hidden"** but the spec has no image source. | Per-domain images, then the stock pool; hide only if both are empty. |
| G7 | **Sidebar quote card "phone button"** when there is no phone. | Show the Request a Quote button instead. |
| G8 | **City hub title** "Garage Door Service in <City> - <Business>" often exceeds 60. | Run it through the same fitting as G3. |
| G9 | **Descriptions over 158.** 9,532 metas are longer than 158 chars, and the spec gives no cut rule. | Cut at the last sentence end ≤ 158; else the last whole word ≤ 158, no ellipsis. Log each cut so it can get an override. |
| G10 | **Hash service ids.** 3 suburb×service files have a hash where the service should be in `custom_id` (`hermosa-beach-ca\|ss\|view-park-windsor-hills\|ddb28cab`). The split does not fail, so a literal reading drops them as an unknown service. They are that suburb's installation and emergency pages. | Treat the split as failed when the service part matches no alias. Take the suburb from `custom_id` and the service from the **last** segment of `page.url`. The URL's suburb part is not safe here (`/view-park-windsor-hills-garage-door-repair/…`). |
| G11 | **Getting `<page>` from the title.** The spec builds `<page> \| <brand>` but does not say how to find `<page>`. 3,293 titles have no ` \| `. | `<page>` = title up to the last ` \| `; if there is none, the whole title. |
| G12 | **Empty sections.** 24 `sections[]` items have an empty body. | Skip them so no H2 appears without text. Log each one. |
| G14 | **tel: links inside content.** 3 markdown links like `[14695451377](tel:14695451377)`. A plain digit swap (§3.4.1) breaks the href. | A link to the real number gets the canonical `tel:+1…` href and display label. A link to any other number loses its link (only the real number is ever linked). |
| G15 | **Leaked fact codes.** 103 files contain the writer's internal fact IDs: "(F7)", "per F1", "- F2 confirms it:", "F1 puts the range at…". | Meaningless forms are removed in memory and logged (93 across 217 sites). Codes woven into a sentence (177 on 90 sites) are left as written and listed in each report's notes. They need rewording at the source. |
| G13 | **Fallback pages (spec §3.2.3)** for the 783 workbook rows with no content folder. Their page list is not defined, and §3.4.2 publishes services only from `02-service-lines/` files, so a fallback site would have no service pages. | Out of scope until decision 1. If needed: the 4 always-built pages + a generator-written home that lists general service categories with no links to service pages. |

---

## 7. Decisions needed before Phase 7 / Phase 9

1. **Which sites does this engine build?** *Answered 2026-11-30: one site at a time, from a content folder the user supplies in the same format.* New sites only, or a rebuild of the
   217 existing sites that the old engine made (many of them live; the
   exact live set must be read from the remotes)? This decides the rollout,
   how carefully URLs must match what is live, whether the old engine's
   `meta-overrides.js` is imported as data into `config/overrides.json`, and
   whether fallback pages (G13) are needed at all.
2. **How much design variety?** *Answered 2026-11-30: a brand-new design, not the old sites' design; built as one system + brand colour + section shuffle.* The spec only asks for a per-site shuffle of
   the home page's middle sections. Options: one design + brand colour +
   section shuffle (fast), or a few layout variants per section seeded by
   domain (more distinct sites, more work).
3. **Gap handling.** Approve or change G1–G14 above (built as proposed, with the G5 change).

Phases 0–6 do not depend on these answers and can start now.
