# shahin-new-garagedoor-engine

Static-site engine for garage-door business websites. It builds **one full
site from one content folder** (the `01-…07-` export format), with 10 design
variants, a QA gate, sitemap/robots/llms.txt and JSON-LD.

The build is a plain Node script: no AI or network calls, no npm
dependencies. Generated sites are **not** kept in git; they are rebuilt from
the engine.

- Contract (what every site must contain): [`docs/SITE-GENERATION-REFERENCE.md`](docs/SITE-GENERATION-REFERENCE.md)
- Build notes, gap rules and status: [`docs/IMPLEMENTATION-PLAN.md`](docs/IMPLEMENTATION-PLAN.md)
- Working notes and design decisions: [`CLAUDE.md`](CLAUDE.md)

## Requirements

- Node.js 20 or newer
- ImageMagick (`magick`) for photo resizing (optional: without it the
  original photos are copied)
- Google Chrome, only for the dev tools in `scripts/` (screenshots, audit)

## Inputs

Read-only, from the old engine folder next to this one
(`../garagedoor-engine`) unless an environment variable points elsewhere:

| Input | Default | Override |
|---|---|---|
| Business list + city facts | `../garagedoor-engine/GarageDoor_1000_SITE_BUILD_SHEET.xlsx` | `GDE_WORKBOOK` |
| Real phone + address | `data/contacts.json` | `GDE_CONTACTS` |
| Content folders | `../garagedoor-engine/contents/` | `GDE_CONTENT` |
| Per-domain photos | `../garagedoor-engine/engine/images/site-wise-images/` | `GDE_IMAGES` |
| Output | `dist/` | `GDE_DIST` |

`data/contacts.json` is made by `node scripts/import-contacts.mjs` from the
old engine's contact list. Claims (licences, warranties, reviews, …) are all
off unless set in `config/site-settings.json`.

## Commands

```bash
node src/cli.js build acworthgaragedoorpros.com              # one site → dist/<domain>/
node src/cli.js build /path/to/content-folder --domain d.com   # a folder not named after its domain
node src/cli.js build acworthgaragedoorpros.com --theme variant-3   # force a design variant
node src/cli.js batch todays-sites.txt                         # many sites, 4 at a time (--jobs N)
node src/cli.js batch a.com b.com --dry-run                    # list what would be built
node src/cli.js list                                           # content folders + which are built
node src/cli.js inspect acworthgaragedoorpros.com              # business record + content summary
node src/cli.js update acworthgaragedoorpros.com --section faq --dry-run   # change one section of a locked site
node src/cli.js build acworthgaragedoorpros.com --rebuild      # full rebuild of a locked site (only on purpose)
npm test                                                       # unit tests + the Acworth golden build
```

A build writes `dist/<domain>/` (clean URLs) and a report in
`dist/_reports/<domain>.md|json`. A QA failure makes the build exit non-zero.

**Built sites are locked.** A clean build writes `dist/_locks/<domain>.json`
(theme + a hash of every file). After that `build` refuses the site and
`batch` skips it. To change part of a built site, use `update` with the
section name(s), optionally limited to pages with `--page`: the engine
builds the site again in a temp folder and copies in only those sections,
plus the CSS rules that can only affect them. Every other page, section,
rule and file stays exactly as it was; anything else the engine would
change is listed as "not applied". `node src/cli.js lock <domain>` locks a
site that was built before locking existed.

## Variants

Each site gets one of 10 looks, `variant-1` … `variant-10`, each with its own
fixed colours; every home-page section has a different design on each
variant (`DESIGNS` in `src/design/theme.js`). Picked by `--theme`, else by
`"theme"` in `config/site-settings.json`, else from the domain name.

Local previews of one site in all 10 variants:

```bash
for n in 1 2 3 4 5 6 7 8 9 10; do node src/cli.js build acworthgaragedoorpros.com --theme variant-$n --out .cache/previews/variant-$n; done   # first time only (then locked)
node scripts/serve-variants.mjs        # list on http://localhost:8140, variant-N on 8140 + N
node scripts/audit.mjs --ports 8141-8150   # sideways scroll, contrast, overlaps, broken images
```

## Layout

```
config/      services, slugs, paths, quote form, settings, overrides
data/        contacts.json (real phone + address per domain)
src/inputs/  xlsx reader, business record
src/content/ read + classify, ids, cleanup, text fixes, report
src/site/    URLs, page list, titles/descriptions
src/render/  layout, sections, page templates, schema, markdown, icons
src/design/  theme.js (variants + colours), site.css, variants.css, parts/*.css, site.js
src/seo/     sitemap, robots, llms.txt
src/qa/      build gate
src/assets/  photo library + resizing
scripts/     batch check, contacts import, preview server, screenshots, audit
test/        unit tests + golden Acworth build
```
