# New Garage-Door Engine

Builds **one** garage-door business website from **one** content folder.
The contract is [`docs/SITE-GENERATION-REFERENCE.md`](docs/SITE-GENERATION-REFERENCE.md);
build notes, gap rules (G1–G15) and status are in
[`docs/IMPLEMENTATION-PLAN.md`](docs/IMPLEMENTATION-PLAN.md).

Node 20+, ESM, zero npm dependencies. ImageMagick (`magick`) is used for
photo resizing when installed; without it, originals are copied.

## Commands

```bash
node src/cli.js build acworthgaragedoorpros.com            # by domain (looks in GDE_CONTENT)
node src/cli.js build /path/to/<domain>                      # any folder in the 01-…07- format
node src/cli.js build /path/to/folder --domain example.com   # folder not named after the domain
node src/cli.js build <target> --no-images                   # skip photos (fast)
node src/cli.js inspect <domain | folder>                    # joined business record + content summary
node src/cli.js list                                         # content folders available + which are built
node src/cli.js batch a.com b.com c.com                      # several sites, 4 at a time (--jobs N)
node src/cli.js batch todays-sites.txt                       # one domain or folder path per line, # comments ok
node src/cli.js batch /path/to/folder-of-content-folders     # every content folder inside
node src/cli.js batch <…> --dry-run                          # list what would be built, build nothing
node src/cli.js update <domain> --section faq [--page /faq/] [--dry-run]   # change ONE section of a locked site
node src/cli.js lock <domain> [--out dir]                    # lock a site that is already built (no rebuild)
node src/cli.js build <domain> --rebuild                     # full rebuild of a locked site — ONLY when the user asks
npm test                                                     # unit + golden (Acworth = 98 pages)
node scripts/check-all.mjs                                   # every content folder — ONLY with the user's permission
```

**Only the Acworth site is built here** (user decision 2026-11-30): it is the
site served at `http://localhost:8137/` from `dist/acworthgaragedoorpros.com/`.
Do not build, keep or add any other site — in `dist/` or anywhere else — and
do not run `scripts/check-all.mjs` (it builds all 217) without the user's
explicit permission. The user will hand over other content folders when
they want them built.

Batch (user decision 2026-11-30: 20–30+ sites a day): each site builds in
its own child process, a few at a time; a failing site never stops the rest;
a summary goes to `dist/_reports/_batch-<date-time>.md`. A new site takes
~13 s (photo resizing, cached afterwards), so 30 new sites ≈ 2 min at 4 jobs.
Claude only runs batch on the sites the user names (see the Acworth-only rule).

Output: `dist/<domain>/` (clean URLs, `<path>/index.html`) and the build
report in `dist/_reports/<domain>.md|json` (outside the site folder, never
published). A QA failure makes the build exit non-zero.

## Inputs (all read-only)

| Input | Default | Override |
|---|---|---|
| Business list + city facts | `../garagedoor-engine/GarageDoor_1000_SITE_BUILD_SHEET.xlsx` | `GDE_WORKBOOK` |
| Real phone + address | `data/contacts.json` (from `scripts/import-contacts.mjs`) | `GDE_CONTACTS` |
| Content folders | `../garagedoor-engine/contents/` | `GDE_CONTENT` |
| Per-domain photos | `../garagedoor-engine/engine/images/site-wise-images/<domain>/images.json` | `GDE_IMAGES` |
| Claims (all off) | `config/site-settings.json` | — |
| Per-page title/description/H1 | `config/overrides.json` | — |

A domain missing from the workbook still builds: name/city/state come from
the home file's title, and it gets no phone unless `site-settings.json`
gives a real one.

## Rules that must not be broken

- **Built sites are locked** (user decision 2026-12-02). A clean build writes
  `<out>/_locks/<domain>.json` (theme + a hash of every file); `build` then
  refuses that site and `batch` skips it (LOCKED, not a failure). Never
  rebuild a built site fully to show it again — just restart the servers.
  A change the user asks for reaches a built site only through
  `update <domain> --section <name>[,…] [--page /url/,…] [--out dir]`
  (`src/update.js`): the site is built afresh in a temp folder, then only
  the named sections are swapped in (blocks found by `data-s="<section
  function>"`, or by position for sites built before the names existed;
  aliases like hero, faq, svc, steps, expect, closing, header, footer). A named
  section the engine newly adds to a page is inserted in its place; the
  sections after it may need naming too when their paper/white tone flips.
  `--page /url/` with no `--section` swaps all of that page's sections between
  the header and footer (they may be added, removed or reordered). CSS
  rules are applied only when every selector has a class/id that appears
  nowhere but in those sections; any other engine change (global CSS,
  site.js, head, other sections) is listed as "not applied". The stylesheet
  gets a new hashed name, so each page's `<link>` line changes; nothing else
  does. Always `--dry-run` first and report what it lists. `--rebuild` only
  on the user's explicit request. Locked now: Acworth in `dist/` and the 10
  variant previews in `.cache/previews/variant-N`.
- **No fabrication.** Phone, email, address, hours, reviews, ratings, years,
  licenses, certifications, warranties, prices, 24/7, same-day, financing,
  brands, awards: only from `site-settings.json` / the contact list. Missing
  → the section is not built. The QA gate fails any generator text that
  makes a claim the settings don't back.
- **Content folders are never written.** All fixes happen in memory and are
  logged in the report.
- **One URL factory** (`src/site/urls.js`), **one page list**
  (`src/site/pages.js`). Nav, footer, sidebar, in-text links, breadcrumbs,
  schema and sitemap all read the page list.
- **New design only.** Do not copy design, CSS or components from the old
  engine (`../garagedoor-engine`); its *data* is fine to read.
- Git: only the engine is tracked (never `dist/` or `.cache/`), in the
  private repo `github.com/lovable-otz/shahin-new-garagedoor-engine`
  (remote `origin` over SSH, branch `main`, first release tag `v0.1.0`).
  Commit and push only when the user asks; nothing here deploys.

## Layout

```
config/      services (§4.1 table + mention variants), reserved slugs, paths, quote form, settings, overrides
src/inputs/  xlsx reader, business record (§3.1)
src/content/ read + classify (§3.3), ids, cleanup (§3.4), text fixes, report
src/site/    urls, page list (§3.5), meta (§3.6)
src/render/  layout (head/header/footer), sections, templates (§6), schema, markdown, icons
src/design/  theme.js (variants: palette → AA-safe tokens, section designs), site.css, variants.css, site.js
src/seo/     sitemap, robots, llms.txt (§3.7)
src/qa/      build gate (§3.8)
src/assets/  per-domain photo library + resizing
```

## Design

**Themes = variants (user decisions 2026-11-30: 10 different looks, named
`variant-1` … `variant-10`; each variant has ONE fixed colour palette, so
every site on the same variant has the same colours; on the home page every
section looks DIFFERENT on each of the 10 variants; within one site a
section looks the same on every page).** A variant = palette (its own brand
colour + neutrals) + heading font/weight/case + radii + background pattern
+ one *design per section part*. The sheet's Primary Color is **not** used
for colour any more. The old names (panel, slate, …) are kept only as
comments in `THEMES`.

Which design each variant uses is the `DESIGNS` table in
`src/design/theme.js` (one row per part, position = variant number; first =
the base design in `site.css`). The 14 home-page parts in `HOME_PARTS`
(header, hero, trust, svc, steps, who, stats, expect, gallery, areas, work,
faq, closing, footer) have 10 different designs each — tested, including
that every design has CSS. Only the global styles (inner-page header,
eyebrow, heading style, card frame) may repeat. Each design is written once
under `[data-<part>="<design>"]`: the older ones in `src/design/variants.css`,
the newer ones in `src/design/parts/<part>.css` (the build concatenates
site.css + variants.css + parts/*.css). `<html>` carries
`data-theme="variant-N"` + one `data-<part>` per part.

| Variant | Colour | Feel |
|---|---|---|
| `variant-1` (Acworth) | orange `#FF6B35` | warm paper, sans (the original approved look, all base designs) |
| `variant-2` | indigo `#4F46E5` | cool, serif |
| `variant-3` | yellow `#FFC20E` | high contrast, dark |
| `variant-4` | berry `#B0306A` | warm, slab serif |
| `variant-5` | blue `#1F6FEB` | blue, humanist |
| `variant-6` | violet `#7C3AED` | steel, condensed caps |
| `variant-7` | olive `#6E9A1E` | sage, rounded |
| `variant-8` | red `#C0262D` | terracotta, classic serif |
| `variant-9` | teal `#0E9AA7` | teal, geometric |
| `variant-10` | forest `#2E7D4F` | forest, book serif |

Service cards and guide cards share the `svc` design; every other card
family (community cards, tiles, sidebars, steps, contact cards) shares the
`frame` design, so a card looks the same on the home page and every other
page. The communities list is the same text-card design on every page.
Card-frame rules use `:where()` so a section's own design always wins.

"How it works" and "What to expect" must never look alike on a site (user
feedback 2026-11-30: variant-2 showed two rows of 4 cards one after the other).
The expect designs are list / split (heading left, rows in one card right) /
dark / dashed / icons / panel (one framed panel, 4 columns with rules); the
`LOOKALIKE` table in `test/rules.test.js` fails any variant whose pair has the
same shape (e.g. boxed+panel, grid+dashed/list, timeline+split/column,
arrows+brand/dark/icons, zigzag+split/column, dark+dark/brand).
The `dark` "About our work" (variant 3) puts the photo tile as a
full-width banner with its text on the photo, so no text tile stands beside
the tall photo and is left half empty.

A site's variant: `--theme variant-N` flag (previews; an unknown name is an
error) → `"theme"` in `config/site-settings.json` → a stable pick from the
domain. **Acworth is pinned to `variant-1`.** Every variant keeps the same
structure and section order and AA contrast with its own colour or any other
(tested; brand text on light backgrounds is auto-darkened, e.g. yellow →
dark gold). System fonts. Toned sections alternate paper/white. The build
line and report show the variant and its colour.

Home page order is **fixed** (user decision 2026-11-30, overrides the spec's
per-site shuffle and its "About right before FAQ" rule): hero → trust bar →
Services → How it works → Who we are (photo + about highlights) → stats →
What to expect → gallery → service areas → About our work (the home file's
own sections as a mixed tile grid: photo / dark / tint / plain tiles; "Read
more" opens the full text in a reading panel, a dialog or a bottom sheet on
phones, so the grid never changes shape; without JS the tile expands in
place) → from the blog → reviews → brands → FAQ → closing CTA.
Sections without data drop out.

No mid-page CTA band on any page (user decision 2026-11-30, overrides spec
§6.1 row 7, §6.2 row 7, §6.3 row 6, §6.4 row 6). The hub/service-areas
"Don't see your area?" message survives as a text line under the coverage
list. Every page still ends with the closing CTA. See `HOME_ORDER` in
`src/render/templates.js`.
Every service card is an image card (user decision 2026-11-30), on every
page and site: the service's own photo, else a related photo the site isn't
using (`assignServiceImages` in `src/assets/images.js`; logged in the report),
else a door illustration when the domain has no photo library.

`/service-areas/` (user decision 2026-11-30): hero with fact chips, community
cards, then the hub text as a two-column story (sticky side panel +
numbered blocks). Community cards (`areaCards`) are text cards with **no
photo** (user decision): pin badge, service-count tag, summary, service
chips. They replace the chip list on the city hub ("Coverage") and every
service page ("Service areas"); on a service page each card links to that
service in that town. Each suburb page header still gets its own photo
(`assignAreaImages`).

`/contact/` (user decision 2026-11-30): dark phone card (number first; a
quote card when there is no real phone), address card with "Get directions",
framed map with a location label; the contact file's sections render as
info tiles (`infoTiles`) instead of plain text. `/request-a-quote/` (user
decision 2026-11-30): left = H1, points, "What happens next" timeline, dark
call card (only with a real phone); right = the form in a card with a
header and a loading line; on phones the form moves up under the points.
The quote file's sections render as info tiles too. "Read more" tiles anywhere
use one reading panel per section (`readerPanel` + `site.js`). A tile stretched to its
row fills the space above "Read more" with the text that follows, fading out
(`.tile-fill`, user decision 2026-12-02: no blank space); it never makes a tile
taller, and is off in the one-per-row "rows" and "timeline" designs.

In-text internal links (user decision 2026-11-30): every content page
except legal gets contextual links from natural anchor phrases (`ANCHORS`
in `config/services.js`, mostly two words like "snapped cable", "torsion
spring") and town names (`addContextLinks` in `src/content/text.js`, wired
in `src/site/pages.js`). Each target is linked once per page, never to the
page itself, never inside an existing link; max 3 new links per section and
8 per page. Links go to the most specific existing page (a town's own
service page first). Phrases for a service the site lacks use
`ANCHOR_FALLBACKS` (e.g. spring phrases → garage door repair).

`/blog/` (user decision 2026-11-30): header with fact chips (guide count,
average reading time from real word counts, local), the first guide as a
dark "Start here" banner, then the rest as cards with reading time in a grid
that always fills its rows (`wideCount`: 5 → 2 wide + 3).

Guide pages `/blog/<slug>/` (user decision 2026-11-30): article header (meta
line with reading time + "Updated" date from `page.last_updated`, H1, lead,
byline), wide cover photo, then a sticky side panel (contents list + call
card) beside the article; "Services in this guide" + "Nearby areas" after
the text; "Keep reading" guides; then how it works, what to expect,
services, FAQ, closing CTA. Schema adds an `Article` node (real values
only).

Service ↔ guide linking (user decision 2026-11-30): each guide is scored
per published service (anchor-phrase counts + a title/slug topic bonus,
`TOPIC_KEYS`). Service and suburb × service pages get a "Guides on
<service>" section (3 most relevant guides) and their sidebar guides use the
same ranking; guide pages' "Keep reading" is ordered by shared services
(`guidesForService` / `guidesLike` in `src/site/pages.js`).

About / FAQ / legal / 404 (2026-12-01): `/about/` text = numbered story
blocks beside an "At a glance" panel of real facts + links (`aboutStory`;
long single paragraphs are split at sentence ends into a lead + short
paragraphs, text unchanged), then (user decision 2026-12-02, `aboutPage`) the
HOME page's sections in the home order — the page's own FAQ in the FAQ slot;
not "Who we are" or "About our work", which would repeat text. `/faq/` = page header with real counts → the
questions in the site's FAQ design → the file's text as Read-more tiles →
services → closing CTA. Legal pages (`legalDoc`) = header (section count,
reading time, the file's `last_updated`), sticky "On this page" list,
numbered sections, Contact as an address card, links to the other policies;
no marketing sections (spec §6.10). 404 = door illustration + real links.
Service, suburb and suburb × service text (2026-12-01, `mainText`): the
guide-page layout — sticky "On this page" list + quote card (on the RIGHT on
desktop, every variant, guide pages too — user decision 2026-12-02; phone order
unchanged) beside numbered sections that each open with a lead line (long single paragraphs split at
sentence ends; lists/tables untouched), then "Other services / More in
<Suburb>", "Guides", "Nearby areas" link cards (`sideLinks`). On ≤980px the
quote card moves below the text. The city hub header shows fact chips
(service count, community count, home base).
"Who we are" sits right above "What to expect" on every page that reuses it
(city hub, service, suburb, suburb × service, guide, service areas, quote;
user decision 2026-12-02) — only when the site's home page has it: no About
data → no "Who we are" anywhere (`whoSection` in templates.js; QA check
`who-not-on-home`). Not on /about/ (it would repeat that page); the home page
keeps its fixed order.
Variant review (Task 3, 2026-12-01): `node scripts/audit.mjs --ports
8141-8150 --widths 375,1280` checks 15 page types per variant in headless
Chrome for sideways scroll, text contrast against what is really painted
behind it, text covered by another box, and broken images. Fixes it led
to: brand text (`--brand-ink*`) is darkened against the darkest light
background it sits on (white, paper, the brand tints) and `--brand-on-night`
lightened against the lightest dark surface (night-2, 8 %-white pills) —
Acworth's orange text is a shade darker; service-card photos are 2:1 on
phones (≤560px) in every framed-photo design. Task 4 (variants 6–10):
dark-tile numbers use `--night-text` (were too faint on variant-9's teal).
The audit can't see colour painted by `::before/::after`, so variant-6's
arrow steps and variant-8's red logo block show as false contrast alarms —
both checked by eye and fine.
Dev tools: `scripts/shot.mjs` (headless-Chrome section screenshots +
overflow check), `scripts/serve-variants.mjs` (variant previews from
`.cache/previews/variant-N`, port 8140 + N; launch config `variant-previews`).

Side panels go on the RIGHT on desktop on every variant (user decision
2026-12-02): the "On this page" + quote panel (`post-aside`), the "At a glance"
/ service-areas panel (`story-aside`) and the legal "On this page" list
(`legal-aside`). Each stays first in the HTML, so on phones it still leads.

Footer (user decision 2026-12-02): a normal footer on every variant — open
columns, never each column in its own box. Variant-4's boxed `cards` footer is
replaced by `classic` (headings in the display font with a short brand bar);
variant-10's compact `minimal` rows by `tinted` (four columns on a brand-tinted
dark, brand chevrons before links, phone as an outlined pill).

Home hero (user decisions 2026-12-02): the centred `stacked` hero (text above a
wide photo) and the `panel` hero (text card over a full photo) are not used on
any site. Variant-5 uses `brand`: a solid brand-colour hero, text on the left,
the photo on the right with rounded corners and a slanted left edge (on phones
the photo on top; `src/design/parts/hero.css`).

Gallery (user decision 2026-12-02): the edge-to-edge sideways `scroll` row is
not used on any site. Variant-5 uses `panels`: the five photos as tall panels
inside the page width, the first open, the one under the mouse opens instead
(each numbered); phones get a swipe row inside the page width.

"About our work" (user decision 2026-12-02): no design scrolls sideways.
Variant-8's `strip` is a grid of picture-on-top cards (5 cards = photo card over
2 columns + 1, then 3); its colour bands are one height so the numbers line up.

"Who we are" (user feedback 2026-12-02): text never covers the photo, and
photo and text end together. Variant-9's `overlap` became `beside`: ONE photo
(4:3, whole) beside the heading, intro and buttons; the points below as two
white cards across the full width (CSS only: `.who-body` is `display:
contents`). Phones: photo, text, points stacked; badge in the photo's corner.

Closing CTA (user decision 2026-12-02): variant-10's slim `bar` is replaced by
`door`: a full-width brand band, centred large heading and buttons, a faint
garage door (panel grooves) behind it.

FAQ (user decisions 2026-12-02): variant-8's `numbered` is one list (two
columns left a blank space beside an open answer); variant-10's `boxed` is
replaced by `qa`: an open Q&A list (brand "Q" badge, outlined "A", the open
question on a soft tint) beside the heading with a large faint "?". No box.

Header brand (user decision 2026-11-30): logo + business name only (no
"City, ST" line) on tablet and desktop (≥600px); phones show the logo only.

Preview: `.claude/launch.json` → `acworth-preview` (python static server on 8137)
and `variant-previews` (`scripts/serve-variants.mjs`): a list of all 10
variants on **8140** (links open in a new tab), variant-N on **8140 + N**
(variant-1 = 8141 … variant-10 = 8150), served from `.cache/previews/variant-N`
(locked: if the servers stopped, just start them again; a review fix reaches a
preview with `update acworthgaragedoorpros.com --section <name> --out .cache/previews/variant-N`).
