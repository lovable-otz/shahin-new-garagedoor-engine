# How a Garage-Door Site Is Generated — Content, URLs, Page Sections

This document describes the process for turning one business plus its content
folder into a complete static website. It does not depend on any existing
code. It covers only:

1. the inputs
2. the content folder format
3. the generation steps
4. the URL structure
5. the sections on each page

Design is out of scope (colors, fonts, layouts, styles, animations). The
engine that follows this process creates its own design.

The example numbers come from one real site, Acworth, GA, where 95 content
files became 98 pages.

---

## 1. Inputs

| Input | What it gives |
|---|---|
| **Business list** (spreadsheet, one row per site) | serial, domain, business name, city, state, address |
| **City facts** (spreadsheet, one row per city) | population, latitude/longitude, county, tier, demand, suburbs/neighborhoods found |
| **Real contact list** | real phone + address per domain. A site with no real phone gets **no phone**, and no call button is shown anywhere |
| **Site settings** (optional claims) | hours, email, 24/7, free estimate, no service-call fee, same-day, upfront pricing, years in business, license, insured, warranty, certifications, brands serviced, review badges, financing, door styles. Each claim is **off/empty until a real value exists**, and any section that depends on it stays hidden |
| **Content folder** | the text of every page (see section 2) |

### No-fabrication rule (hard rule)
Never invent any of these:
- phone, email, address or hours
- reviews, ratings, years in business, licenses, certifications
- warranties, prices, 24/7, same-day, financing
- brands, awards, or a service-area list

If a value is missing, its section or page is not built.

---

## 2. Content folder format

There is one folder per site, named after the domain. Read it exactly as it is
and never edit it. All fixes are made in memory while loading (see 3.4).

| Subfolder | Holds | `page.type` | Example count |
|---|---|---|---|
| `01-money-pages/` | home page + service-areas hub text | `home`, `hub` | 2 |
| `02-service-lines/` | one file per city-wide service | `service` | 8 |
| `03-guides/` | blog posts (topic guides) | `topic` | 6 |
| `04-suburbs/` | one file per suburb (older exports may also have neighborhoods) | `suburb` (`neighborhood`) | 8 |
| `05-trust/` | about, contact, faq, request-a-quote + privacy, terms, accessibility | `trust` | 7 |
| `06-technical/` | the export's own robots, sitemap, llms, schema | — | **ignore** |
| `07-suburb-services/` | one file per suburb × service | `subsvc` | 64 |
| `index.json`, `_run.json`, `QA-REPORT.md` | export manifests and reports | — | **ignore** |

### 2.1 Page file shape (same for every type)

```json
{
  "status": "ok",
  "title": "Garage Door Repair in Acworth, GA | Acworth Garage Door Pros",
  "meta": "Meta description ...",
  "h1": "Page H1 ...",
  "sections": [ { "h2": "How It Shows Up", "body": "markdown text ..." } ],
  "faq": [ { "q": "Question?", "a": "Answer." } ],
  "schema_facts": { "areaServed": "Acworth, GA and ...", "priceRange": null },
  "page": {
    "url": "/garage-door-repair-acworth-ga",
    "custom_id": "acworth|svc|garage-door-repair-acworth-ga",
    "group": "02-service-lines", "type": "service", "template": "service",
    "links": ["/garage-door-installation-acworth-ga", "..."]
  }
}
```

The fields to use are:
- `title`, `meta`, `h1`
- `sections[]` (h2 + markdown body)
- `faq[]`
- `schema_facts.areaServed`
- `page.type`, `page.custom_id`
- `page.url`, only to map and rewrite links. It is **never** the published URL.

### 2.2 File names (fallback when `page.type` is missing)
| Type | File name pattern |
|---|---|
| home | `<city>-home.json` |
| service-areas hub | `<city>-hub-service-areas.json` |
| service | `<city>-svc-<service>-<city>-<st>.json` or `p-<city>-<st>-<service>.json` |
| suburb | `<city>-sub-<suburb>.json` |
| neighborhood | `<city>-nb-<name>.json` |
| guide | `<city>-top-<slug>.json` |
| trust | `<city>-trust-about.json`, `-trust-contact`, `-trust-faq`, `-trust-request-a-quote` |
| legal | `privacy.json`, `terms.json`, `accessibility.json` |
| suburb × service | `<city>-<st>-ss-<suburb>-<service>.json` |

### 2.3 Files to skip
- `index.json`, `_run.json`, and anything starting with `_` or `.`
- any page whose `status` is set and is not `ok`
- `.txt` notes, left where the writer refused to write a page because it had no
  real local fact. No page is better than an invented one.

---

## 3. Generation steps

### 3.1 Load the business
Take the business row and join its city facts (population, lat/lng). Apply the
real phone and address from the contact list.

### 3.2 Find the content folder
1. Look for the folder named after the domain.
2. If there is none, try `<city>-<state>`, then `<city>`.
3. If there is still none, build **fallback pages**. They use only known data
   (name, city, state, population, general service categories) and never
   invent facts.

### 3.3 Read and classify every file
- Read all `.json` files recursively. The subfolder does not affect classification.
- Classify by `page.type`. Use the file name patterns (2.2) only as a fallback.
- **Service id:** remove the city/state part from the file name, then match the
  result to the service list (section 4.1) using its aliases.
- **Suburb × service:** split `page.custom_id` on `|`:
  `acworth-ga|ss|austell|cable-repair` → suburb `austell`, service
  `cable-repair`. If that fails, use the last two parts of `page.url`. Never
  split the file name, because a name like `ss-east-hanover-garage-door-repair`
  has no safe boundary between suburb and service.

### 3.4 Clean up while loading
1. **Phone digits:** change a bare digit string equal to the business phone
   (`19566466904`) to the display format `(956) 646-6904`. Change nothing else.
2. **Services:** publish only services that have a file in
   `02-service-lines/`, in the order of the service list.
3. **Suburbs:**
   - a suburb wins over a neighborhood with the same slug; drop the duplicate
   - drop a suburb whose slug matches a root page (`about`, `contact`, `faq`,
     `request-a-quote`, `garage-doors`, `blog`, `service-areas`, `privacy`,
     `terms`, `accessibility`, `financing`, `maintenance-plans`, `reviews`,
     `assets`, `book`) or the city slug
   - drop a suburb whose slug matches a service slug
   - if the folder has `07-suburb-services/`, publish **only suburbs that have
     at least one suburb-service page**
4. **Suburb × service pages:**
   - publish one only when its parent suburb is published and its service is
     one of the city's services from `02-service-lines/`
   - drop duplicates of the same service in the same suburb
5. **Links inside the text:** markdown links in the content point to the
   export's own URLs (e.g. `/garage-door-repair-acworth-ga`). Rewrite each one
   to the generated URL. A link to a dropped page goes to the page that kept
   its slug, or to `/service-areas/`.
6. **Names of unpublished suburbs:** remove them from the text. Keep the
   sentence and remove only the name.
7. **Report:** list every dropped page in the build output. Never drop a page silently.

### 3.5 Decide which pages exist
Make one list of the pages that will be built. The nav, footer, sidebar and
every link read from this same list, so **no link points to a page that does
not exist**.

| Page | Built when |
|---|---|
| Home, Contact, Request a Quote, Garage Doors | always |
| About | about content exists |
| Services, city hub | at least 1 service |
| Suburbs, Service Areas | at least 1 published suburb |
| Blog | at least 1 guide |
| FAQ | 3 or more FAQ items |
| Privacy / Terms / Accessibility | the legal file exists |
| Reviews | real reviews or review badges exist |
| Financing / Maintenance Plans | a real content file exists |

### 3.6 Render each page, then set its meta
- **Title:** from the page's `title`, **60 characters max**, with no "…".
  Try these in order and use the first that fits:
  1. `<page> | <City> Garage Door Pros`
  2. `<page> | Garage Door Pros`
  3. `<page>`
- **Meta description:** from the page's `meta`, 158 characters max.
- **Per-page overrides (optional):** a list of domain + path → title,
  description and/or H1. It is applied over the content and used as written.
- **Head tags:** canonical `https://<domain><path>`, Open Graph and Twitter tags
  (title, description, URL).

### 3.7 Write the SEO files from the pages actually built
- `sitemap.xml`: every built page, in build order.
- `robots.txt`: `User-agent: *`, `Allow: /`, then the sitemap URL.
- `llms.txt`: business name, contact, the real local facts, and every page
  grouped by type with its description.

Ignore the export's own versions in `06-technical/`. They use the export's
URLs, so their links would be broken.

### 3.8 Output and checks
- Write each page as `<path>/index.html` (clean URLs) into a folder named after
  the domain.
- Check that every page has:
  - exactly one H1
  - no dead internal links
  - no duplicate URLs, in the sitemap or anywhere else
  - no claim text without real data behind it

---

## 4. URL structure (flat)

The generator **makes** every URL itself. Do not publish the content's
`page.url`, because it differs even inside one export. For example, the same
service is `garage-door-installation` on the city page and
`new-door-installation` on the suburb pages.

| Page | URL | Content source | Example |
|---|---|---|---|
| Home | `/` | `01-money-pages/*-home.json` | `/` |
| City hub | `/<city>/` | no file; generator text + lists | `/acworth/` |
| Service areas | `/service-areas/` | `01-money-pages/*-hub-service-areas.json` | `/service-areas/` |
| Service | `/<service>/` | `02-service-lines/*` | `/garage-door-repair/` |
| Suburb | `/<suburb>/` | `04-suburbs/*-sub-<suburb>.json` | `/austell/` |
| Suburb × service | `/<suburb>/<service>/` | `07-suburb-services/*` | `/austell/cable-repair/` |
| Blog index | `/blog/` | list of guides | `/blog/` |
| Blog post | `/blog/<slug>/` | `03-guides/*-top-<slug>.json` | `/blog/noises-that-mean-something/` |
| About | `/about/` | `05-trust/*-trust-about.json` | |
| Contact | `/contact/` | `05-trust/*-trust-contact.json` | |
| FAQ | `/faq/` | `05-trust/*-trust-faq.json` (else the home FAQ) | |
| Request a quote | `/request-a-quote/` | `05-trust/*-trust-request-a-quote.json` | |
| Garage doors | `/garage-doors/` | no file; generator text | |
| Privacy / Terms / Accessibility | `/privacy/` `/terms/` `/accessibility/` | `05-trust/privacy.json` etc. | |
| Reviews / Financing / Maintenance plans | `/reviews/` `/financing/` `/maintenance-plans/` | only with real data | |

### 4.1 Service list and URL slugs
Map each content slug (or alias) to one service, and each service to one URL
slug. The city page and the suburb pages then always share the same slug.

| Service | Aliases found in content | URL slug |
|---|---|---|
| Garage Door Repair | — | `garage-door-repair` |
| Garage Door Installation | `new-door-installation`, `door-installation`, `garage-door-installation` | `new-door-installation` |
| Garage Door Replacement | — | `garage-door-replacement` |
| Garage Door Service | — | `garage-door-service` |
| Opener Repair | `opener-repair`, `garage-door-opener-repair` | `opener-repair` |
| Opener Installation | `opener-installation`, `garage-door-opener-installation` | `opener-installation` |
| Broken Spring Repair | `spring-repair`, `broken-spring`, `broken-spring-repair` | `spring-repair` |
| Cable Repair | `garage-door-cable-repair` | `cable-repair` |
| Off-Track Door Repair | `off-track-repair`, `off-track`, `off-track-door-repair` | `off-track-repair` |
| Panel Replacement | `garage-door-panel-replacement` | `panel-replacement` |
| Roller Replacement | `garage-door-roller-replacement` | `roller-replacement` |
| Maintenance | `garage-door-maintenance` | `maintenance` |
| Commercial Garage Doors | `commercial-garage-door`, `commercial-garage-doors` | `commercial-garage-door` |
| Emergency Garage Door | `emergency-garage-door-repair` | `emergency-garage-door` |

A slug that is not on this list is still published as-is, with a title-cased
name.

### 4.2 URL rules
- Every URL has a leading **and** trailing slash (`/austell/`).
- City and suburb slugs are the lowercased, hyphenated names
  (`Holly Springs` → `holly-springs`).
- Services and suburbs share the root with the fixed pages, so a suburb can
  never use a reserved root slug (see 3.4).
- A suburb-service URL is always its suburb URL plus one segment.
- **Breadcrumbs follow the URL**, both the visible trail and the BreadcrumbList
  schema:
  - service: Home › Service
  - suburb: Home › Suburb
  - suburb × service: Home › Suburb › Service
  - city hub: Home › City
  - blog post: Home › Blog › Post
  - other pages: Home › Page

### 4.3 Example page count (Acworth, 98 pages)
| Pages | Count |
|---|---|
| Home, about, contact, quote, garage doors | 5 |
| Services | 8 |
| City hub + service areas | 2 |
| Suburbs | 8 |
| Suburb × service (8 suburbs × 8 services) | 64 |
| Blog index + posts | 7 |
| FAQ + privacy + terms + accessibility | 4 |
| **Total** | **98** |

---

## 5. Parts shared by every page

**Header nav**
- **Services** menu: every published service. The top link and "View all
  services" go to the city hub `/<city>/`.
- **Service Areas** menu: up to 15 suburbs, then "View all N areas" or "All
  service areas" (→ `/service-areas/`). It is a plain link when there are no
  suburbs.
- **Blogs** menu: every guide (short label), then "View all blogs" (→ `/blog/`).
- **About** (only if about content exists), **Contact**.
- **Call button** with the phone number, only when a real phone exists.

**Footer**
- Business name, address (or city, state) and phone (if real).
- **Services** column: 5 services A–Z, then "All Services" (→ `/<city>/`).
- **Company** column: About Us, Contact, Service Areas, Blog, Request a Quote.
  Each link appears only if that page exists.
- **Service Areas** column: the first 6 suburbs.
- Up to 4 short badges, e.g. "8 garage door services". Claim badges appear
  only when that claim is set.
- Privacy, Terms and Accessibility links (if the pages exist), and the
  copyright year.

**Mobile bar:** Call (if phone) and Request a Quote.

**Sidebar** (on content pages, beside the main text)
- Quote card with a phone button.
- Up to 3 other services (never the current one).
- Up to 2 guides (never the current one).
- Up to 2 nearby suburbs.

### Standard section texts (same on every site)
- **How it works**, 4 steps:
  1. Tell us what's wrong
  2. On-site diagnosis
  3. Clear, up-front plan
  4. Repaired & tested
- **What to expect**, 4 points:
  - Diagnosis first
  - The right part for the door
  - Straight answers
  - Clean, careful work
- **Mid CTA banner:** a short line, then Request a Quote + Call (or "Our
  Services" when there is no phone).
- **Closing CTA:** a heading, then Call + Request a Quote.
- **Trust bar:**
  - always: city and state
  - only when set: years in business, licensed & insured, warranty, free
    estimate, no service-call fee
  - otherwise: neutral lines
- **Stats:** city population, number of services, number of suburbs, state.
  Hidden when fewer than 3 items are available.

---

## 6. Sections on each page

### 6.1 Home `/`

From the home file, use `title`, `meta`, `h1` and `faq`. The home file's own
`sections[]` (e.g. "How the Visit Works", "Where We Work") can also be shown.
They are not used in the current sites.

| # | Section | What it shows | Hidden when |
|---|---|---|---|
| 1 | Hero | H1 is always **"<City> Garage Door Repair"**; subheading is the home file's `h1` (else `meta`); Call + Request a Quote buttons | never |
| 2 | Trust bar | see 5 | never |
| 3 | Brands bar | brands serviced / review badges | no brands or badges |
| 4 | Stats | see 5 | fewer than 3 items |
| 5 | Services | one card per service: name + that service page's `meta` → `/<service>/` | no services |
| 6 | How it works | the 4 standard steps | never |
| 7 | Mid CTA banner | see 5 | never |
| 8 | What to expect | the 4 standard points | never |
| 9 | Gallery | "Doors and work we handle" (photos) | never |
| 10 | Service areas | list of published suburbs → `/<suburb>/` | no suburbs |
| 11 | From the blog | latest guides (H1 + meta) → `/blog/<slug>/` | no guides |
| 12 | Reviews | real reviews, else review-platform badges | no real reviews |
| 13 | About highlights | up to 2 sections taken from the about page (contact-only sections skipped) | no about content |
| 14 | FAQ | home file `faq[]` | no FAQ |
| 15 | Closing CTA | see 5 | never |

**Order rules:**
- Hero comes first and the closing CTA comes last.
- The trust bar comes right after the hero.
- How it works comes after Services, and the mid CTA banner after How it works.
- The gallery comes after What to expect.
- From the blog comes right after Service areas.
- About highlights comes right before the FAQ, and the FAQ right before the
  closing CTA.
- The middle sections may change order per site, so sites do not all look the same.

**Schema:** LocalBusiness (name, phone, address, geo, areaServed = the city
plus each suburb's `schema_facts.areaServed`) + FAQPage.

### 6.2 Content pages (service, suburb, suburb × service, blog post, about)

These pages all share one template. Sections in order:

| # | Section | About | Service | Suburb | Suburb × service | Blog post |
|---|---|---|---|---|---|---|
| 1 | Breadcrumbs | ✔ | ✔ | ✔ | ✔ | ✔ |
| 2 | Page hero: H1 = file `h1`, sub = file `meta`, CTA buttons | ✔ | ✔ | ✔ | ✔ | ✔ |
| 3 | Trust bar | ✔ | ✔ | ✔ | ✔ | — |
| 4 | **"What we do in <Suburb>"**: cards for this suburb's services → `/<suburb>/<service>/` | — | — | ✔ | — | — |
| 5 | **Main text**: every `sections[]` item (h2 + body) + sidebar | ✔ | ✔ | ✔ | ✔ | ✔ (service names in the text link to their service pages) |
| 6 | How it works | ✔ | ✔ | ✔ | ✔ | ✔ |
| 7 | Mid CTA banner | ✔ | ✔ | ✔ | ✔ | ✔ |
| 8 | What to expect | ✔ | ✔ | ✔ | ✔ | ✔ |
| 9 | Stats | ✔ | ✔ | ✔ | ✔ | — |
| 10 | Gallery | ✔ | ✔ | ✔ | ✔ | — |
| 11 | Brands bar (only with real brands) | — | ✔ | — | — | — |
| 12 | Services grid (all services) | ✔ | ✔ | only if the suburb has no service pages | — | ✔ |
| 13 | Service areas list | — | ✔ | — | — | — |
| 14 | Reviews (only with real reviews) | ✔ | ✔ | ✔ | ✔ | — |
| 15 | **"More garage door services in <Suburb>"**: the other services in the same suburb | — | — | — | ✔ | — |
| 16 | FAQ: this file's own `faq[]` | ✔ | ✔ | ✔ | ✔ | ✔ |
| 17 | Closing CTA | ✔ | ✔ | ✔ | ✔ | ✔ |

**Schema:**
- all content pages: BreadcrumbList + FAQPage (when the page has FAQ)
- service: also Service
- suburb × service: also Service, with `areaServed` = the page's
  `schema_facts.areaServed` (or the suburb name)

### 6.3 City hub `/<city>/` — parent of services **and** suburbs
There is no content file. All text is written by the generator.

| # | Section | What it shows |
|---|---|---|
| 1 | Breadcrumbs | Home › City |
| 2 | Hero | H1 "Garage door service in <City>"; sub: "Every service we offer in <City>, and the N nearby communities we cover." |
| 3 | Trust bar | |
| 4 | Services | "Garage door services in <City>": all services → `/<service>/` |
| 5 | Coverage | full list of suburbs → `/<suburb>/` (a short "Serving <City> & nearby" text when there are none) |
| 6 | CTA banner | "Don't see your area covered above? We may still reach you…" |
| 7 | How it works | |
| 8 | What to expect | |
| 9 | Stats | |
| 10 | Reviews | only with real reviews |
| 11 | Closing CTA | |

Title: "Garage Door Service in <City> - <Business>". Schema: BreadcrumbList.

### 6.4 Service areas `/service-areas/`
Content: `01-money-pages/*-hub-service-areas.json`.

| # | Section | What it shows |
|---|---|---|
| 1 | Breadcrumbs | Home › Service Areas |
| 2 | Hero | H1 = hub file `h1`; sub = hub file `meta` |
| 3 | Trust bar | |
| 4 | Coverage | full list of suburbs |
| 5 | Hub text | hub file `sections[]` (first two joined into one) |
| 6 | CTA banner | "Don't see your area covered above?…" |
| 7 | What to expect | |
| 8 | Reviews | only with real reviews |
| 9 | FAQ | home FAQ |
| 10 | Closing CTA | |

Title: hub file `title`. Schema: BreadcrumbList.

### 6.5 Contact `/contact/`

| # | Section | What it shows |
|---|---|---|
| 1 | Breadcrumbs | Home › Contact |
| 2 | Contact details | phone (if real), email (if set), address and map (map centred on the city when there is no address) |
| 3 | Trust bar | |
| 4 | How to reach us | numbered steps; added only when the contact file has no "how to reach us" section |
| 5 | Contact text | contact file `sections[]` |
| 6 | Urgent block | "Door stuck open or won't close?" + CTA |
| 7 | Service areas list | |
| 8 | FAQ | home FAQ |
| 9 | Closing CTA | |

Schema: LocalBusiness.

### 6.6 Request a quote `/request-a-quote/`

| # | Section | What it shows |
|---|---|---|
| 1 | Breadcrumbs | Home › Request a Quote |
| 2 | Quote intro + form | city/state, H1 = quote file `h1` (else "Request a quote"), lead = quote file `meta`, 2–3 points ("Diagnosis first…", "Local service across <City>…", "Free estimates…" only if set), a Call button if there is a phone, and the embedded quote form (sends the site's domain with each lead) |
| 3 | Quote text | quote file `sections[]` |
| 4 | Trust bar | |
| 5 | What to expect | |
| 6 | Services | |
| 7 | Reviews | only with real reviews |
| 8 | FAQ | home FAQ |
| 9 | Closing CTA | |

### 6.7 Garage doors `/garage-doors/`
There is no content file. All text is written by the generator.

| # | Section | What it shows |
|---|---|---|
| 1 | Breadcrumbs | Home › Garage Doors |
| 2 | Hero | H1 "Garage doors we install" |
| 3 | Door styles | filter + list of door styles (sectional, carriage, modern flush, full view, raised panel, commercial) |
| 4 | Style comparison | |
| 5 | Insulation primer | |
| 6 | Brands bar | only with real brands |
| 7 | How it works | |
| 8 | Warranty | only if real warranty years are set |
| 9 | Gallery | |
| 10 | Reviews | only with real reviews |
| 11 | FAQ | home FAQ |
| 12 | Closing CTA | |

### 6.8 Blog index `/blog/`

| # | Section | What it shows |
|---|---|---|
| 1 | Breadcrumbs | Home › Blog |
| 2 | Hero | H1 "Garage door guides for <City> homeowners" |
| 3 | Posts | first guide as the featured post, then all the other guides (H1 + meta each) → `/blog/<slug>/` |
| 4 | Service areas list | |
| 5 | Services | |
| 6 | Closing CTA | |

### 6.9 FAQ `/faq/`
Needs 3 or more items. Use the FAQ file's `faq[]` if present, else the home FAQ.

| # | Section | What it shows |
|---|---|---|
| 1 | Breadcrumbs | Home › FAQ |
| 2 | FAQ list | H1 = FAQ file `h1`, lead = FAQ file `meta`, all questions |
| 3 | FAQ text | FAQ file `sections[]` |
| 4 | Services | |
| 5 | Closing CTA | |

Schema: FAQPage.

### 6.10 Privacy / Terms / Accessibility
Build these only from the real legal files and never from made-up text.
Sections: breadcrumbs, then one block with the H1 and the file's
`sections[]`. They have no marketing sections (no CTA, no reviews). Schema:
BreadcrumbList.

---

## 7. Key points

- Content `page.url` values (`/garage-door-repair-acworth-ga`,
  `/garage-doors-austell/`) are **not** the published URLs. Make every URL in
  one place and rewrite in-text links through it.
- `/<city>/` and `/garage-doors/` have no content file, so their text comes
  from the generator.
- Reviews, brands bar, financing, maintenance plans and all claim badges stay
  hidden until real data exists.
- A suburb is only published when it has suburb-service pages. A
  suburb-service page is only published when its service is a city-wide service.
- In the example export, about, contact, faq and request-a-quote all use the
  same three section headings ("Contacting Us", "What We Will Not Do",
  "Straight Answers").
