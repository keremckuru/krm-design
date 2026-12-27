# KRM Design

## Football, Reframed.

**An independent design archive and publishing platform by Kerem Can Kuru.**

Football, fashion and culture, presented through an artwork-led digital experience. KRM Design combines a multilingual public portfolio with an owner-operated content management system, publication-aware media delivery and a calendar-driven visual identity.

[Explore the live website](https://krmdesign.vercel.app) · [Engineering case study](docs/PORTFOLIO-CASE-STUDY.md) · [v1.3 release notes](docs/RELEASE-v1.3.0.md) · [v1.1 release notes](docs/RELEASE-v1.1.0.md) · [v1.0 release notes](docs/RELEASE-v1.0.0.md)

![KRM Design homepage, dark mode](docs/showcase/01-home-hero.webp)

| Release | Interface languages | Seasonal editions | Regression tests |
| :---: | :---: | :---: | :---: |
| **1.6.0 (current code)** | **25** | **21** | [CI runs](https://github.com/keremckuru/krm-design/actions) |
| 1.2.0 | 25 | 21 | Passed at `1409f07` |
| 1.1.0 | 25 | 21 | 617 passed |
| 1.0.0 | 15 | 21 | 552 passed |

Version 1.0 was released on 15 December 2026. The test result refers to application commit `b680673`, not a live performance measurement.

## What is new in v1.6

[Growth & Social](docs/RELEASE-v1.6.0.md) adds admin reports, an interactive audience map and a private Instagram planning calendar.

## What is new in v1.5

[Business Studio](docs/RELEASE-v1.5.0.md) connects the admin inbox to client history, quotes, payment tracking, delivery dates and project drafts.

## What is new in v1.4

[Content Intelligence](docs/RELEASE-v1.4.0.md) adds archive checks, suggested editorial collections and a preview of previous versions before restoring project content.

## What is new in v1.3

Studio Productivity adds reviewed JSON imports, reusable project templates, natural image ordering and multi-folder draft creation. Editing tools include quick metadata changes, undo and redo, and navigation to the next draft. Reloading the admin workspace restores the active project and archive filters.

[Read the publishing guide and copy the JSON example](docs/RELEASE-v1.3.0.md)

## What is new in v1.2

- **Editorial motion:** optional entrance animations, gallery transitions and refined project navigation, with reduced-motion support.
- **Portfolio discovery:** redesigned Explore and dedicated collection presentation rather than a duplicated homepage project grid.
- **Collection Studio:** dedicated admin workspace for editorial and kit collections, thumbnail/banner selection, ordering, preview, draft/public and featured controls. Collection removal is designed to retain projects and media.
- **Render View:** neutral light/dark presentation, front/back selector with project palette accent, optional detail magnification and compact gallery mode controls.
- **Publishing:** scheduled publication and calendar; activation occurs on a qualifying request after the scheduled Istanbul time, not through a guaranteed background cron.
- **Palette:** optional additional saved colours for presentation.

The v1.2 main code CI passed at `1409f07` before this documentation update. Staging CI, current deployment identity and authenticated live collection deletion were not independently verified in this documentation review. Showcase images below are historical captures, not current v1.2 screenshots.

## What is new in v1.1

Version 1.1 refines the archive, publishing workspace and visual experience.

- **International experience:** 25 interface languages, Arabic RTL support and expanded localization.
- **Brand architecture:** independent primary brands and collaboration partners.
- **Publishing workflow:** intelligent team suggestions, country assistance and improved unsaved-change protection.
- **Kit Collections:** structured relationships between complementary kit designs.
- **Render View:** dedicated front and back garment presentation.
- **Visual experience:** refined Spatial galleries, mobile gestures, typography, cursor behavior and theme transitions.
- **Archive discovery:** improved metadata links, globe navigation and return-state recovery.
- **Analytics:** optional country-level page-view aggregates through an authenticated production proxy.
- **Media reliability:** improved loading feedback and image recovery.

### v1.1 local verification

| Check | Recorded result |
| --- | --- |
| Backend regression suite | 617/617 passed |
| Browser QA | 128 passed, 4 warnings, 0 failures |
| Next.js optimized build | Passed |
| Interface languages | 25 |

The browser warnings concern pending image loading and an optional Render View fixture. These are local verification results, not live production measurements.

## A different way to see the game

| Experience | Description |
| --- | --- |
| Editorial & Spatial | Complementary homepage galleries and an adaptable project viewer; mobile project galleries use a touch-first Spatial presentation. |
| Archive Grid & Explore | Search, intersecting filters, shareable URLs, sorting, density preferences and pagination, alongside motion-led discovery. |
| World Index | Explore the collection through country and team navigation. |
| Darkroom | Focused image inspection with zoom and navigation. |
| Project storytelling | Authored descriptions, supporting content, inspiration, saved colour palettes and related/recent projects. |
| International interface | 25 localized interfaces, including Arabic RTL support, light/dark presentation and user-controlled motion. Authored descriptions remain separate. |

### Product showcase

Public production screenshots captured on 15 December 2026.

| Editorial | Spatial |
| --- | --- |
| ![Editorial homepage gallery](docs/showcase/02-home-editorial-desktop.webp) | ![Spatial homepage gallery in dark mode](docs/showcase/03-home-spatial-desktop.webp) |
| **Archive Grid** | **Archive Explore** |
| ![Searchable archive](docs/showcase/04-archive-grid-desktop.webp) | ![Explore archive](docs/showcase/05-archive-explore-desktop.webp) |
| **World Index** | **Darkroom** |
| ![Geographic archive](docs/showcase/06-world-index-desktop.webp) | ![Darkroom image inspection](docs/showcase/07-project-darkroom-desktop.webp) |
| **Project gallery** | **Project story** |
| ![Project gallery with colour accents](docs/showcase/10-project-gallery-desktop.webp) | ![Inspiration and project discovery](docs/showcase/12-project-story-desktop.webp) |

### Mobile, without losing the identity

<p align="center">
  <img src="docs/showcase/09-home-mobile-localized.webp" alt="Norwegian-language mobile homepage" width="29%" />
  <img src="docs/showcase/11-project-spatial-mobile.webp" alt="Mobile project Spatial gallery" width="29%" />
  <img src="docs/showcase/15-archive-mobile.webp" alt="Mobile archive" width="29%" />
</p>

## A living visual identity

The seasonal system schedules **21 distinct editions** using the Europe/Istanbul calendar. Each edition can adapt the website's palette, messaging, selected hero and, where implemented, motion. The normal identity returns when an active edition ends; the owner can disable editions, configure dates or preview an edition privately without changing the public setting. The calendar resolves overlaps by defined priority and supports year-specific movable celebrations.

The six examples below are authenticated **production owner previews**, captured on 15 December 2026 after assigning the featured projects. They show real published archive artwork and saved hero selections, not six simultaneously active public editions. The preview indicator is retained in the captures.

| Christmas — Norway / Krystallis | Eid al-Fitr — Morocco / The Blue Medina |
| --- | --- |
| ![Christmas edition featuring Norway - Krystallis](docs/showcase/seasonal/christmas-dark-desktop.webp) | ![Eid al-Fitr edition featuring Morocco - The Blue Medina](docs/showcase/seasonal/eid-fitr-dark-desktop.webp) |
| **Día de Muertos — Mexico / Flor De Sombra** | **Oranje — Netherlands / Oranje In Bloei** |
| ![Día de Muertos edition featuring Mexico - Flor De Sombra](docs/showcase/seasonal/muertos-dark-desktop.webp) | ![King's Day edition featuring Netherlands - Oranje In Bloei](docs/showcase/seasonal/oranje-light-desktop.webp) |
| **Mediterranean Summer — Napoli / Luce di Costa** | **Autumn Editorial — Scotland / Moor Mist** |
| ![Summer edition featuring Napoli - Luce di Costa](docs/showcase/seasonal/summer-light-desktop.webp) | ![Autumn edition featuring Scotland - Moor Mist](docs/showcase/seasonal/autumn-light-desktop.webp) |

## The publishing workspace

Admin Experience 2.1 brings content and operations into a dedicated workspace, with an independent English/Turkish interface, an overview of upcoming editions, simplified navigation, contextual feedback and advisory project-readiness indicators.

- **Projects:** drafts, publication, duplication, ordering, trash/restore, supporting content, image variants and palette editing.
- **Archive:** persistent identifiers; optional year/month/day design dates; bulk year assignment; independent creation, design and display ordering.
- **Homepage:** manual or deterministic daily-random hero selection with the manual choice preserved.
- **Seasonal Editions:** calendar, exclusions, date overrides, selected hero, greeting copy and private website preview.
- **Analytics:** optional first-party anonymous aggregates and equal-period comparisons where records exist; no invented values for unavailable history. Collection is disabled by default in configuration.
- **Storage & System:** tracked media accounting, metadata export, read-only orphan inspection, optional provider reporting and bounded health probes. Sample checks are not provider-wide uptime or billing measurements.

Revision checks and unsaved-change safeguards protect editing. Administrative screenshots are not included in this public showcase.

## Engineering

| Layer | Implementation |
| --- | --- |
| Frontend | Next.js 16.5 App Router, React 19.2, JavaScript/JSX |
| UI & motion | Tailwind CSS 4, Framer Motion, shadcn/Base UI, Radix, Lucide |
| API | Custom Node.js HTTP backend, Node 24, Zod |
| Data | Local SQLite or Turso/libSQL |
| Images | Sharp, persisted full-size and 600px WebP variants, private Cloudflare R2 |
| Media delivery | Publication-aware Cloudflare Worker or authorized same-origin proxy |
| Hosting | Vercel frontend, Render backend, Turso and Cloudflare R2 |

### Architecture

```mermaid
flowchart TD
    V[Visitor] --> W[Next.js / Vercel]
    A[Authenticated owner] --> W
    W -->|Server reads and same-origin API| B[Node.js / Render]
    B --> D[(Turso / libSQL)]
    B --> S[(Private Cloudflare R2)]
    V -->|Public media in Worker mode| E[Cloudflare media Worker]
    E -->|Current publication authorization| D
    E -->|Read permitted bytes| S
    E -->|Reauthorize and verify every hit| C[(Optional internal byte cache)]
    V -->|Bounded image recovery| W
    B -. Local mode .-> L[(SQLite + local media)]
```

This is the implemented topology; supported delivery paths and adapters are configurable. Secrets never belong in public environment variables or client bundles.

### Security and media reliability

- Salted scrypt password hashing; hashed random session tokens; HttpOnly, SameSite=Strict cookies, Secure on HTTPS.
- Authenticated admin routes, origin checks for writes and revision-aware updates.
- Current published, nondeleted project associations govern public media access; history and retained originals do not independently grant access.
- Private R2, authorization before optional byte-cache access, and checksum verification of admitted bytes. Public uploaded responses use no-store; revocation cannot erase bytes already downloaded.
- Persisted WebP variants, thumbnail delivery, bounded queues and lazy optional views reduce unnecessary processing. A failed Worker image may make one delayed attempt through the existing authorized proxy.

These controls are covered by regression tests, not a claim of independent security certification. The historical cause of intermittent 503/Chromium ORB failures was not conclusively established.

## Run locally

Use Node.js `>=24.0.0 <25` and npm. Work with isolated local data and never use production credentials for local testing.

```sh
npm ci
```

Copy the tracked environment examples only if the destination files do not exist. On PowerShell, use `Copy-Item` instead of `cp`.

```sh
cp backend/config/local.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

| File | Local configuration |
| --- | --- |
| `backend/.env` | `APP_ENV=local`, `DATABASE_MODE=local`, `STORAGE_MODE=local`, `PUBLIC_ORIGIN=http://localhost:3000`, `DATA_DIR=data` |
| `frontend/.env.local` | `APP_ENV=local`, `BACKEND_URL=http://127.0.0.1:4000`, `NEXT_PUBLIC_MEDIA_DELIVERY=proxy` |

```sh
npm run admin:setup
npm run dev
```

Open [localhost:3000](http://localhost:3000) or [admin login](http://localhost:3000/admin/login). The local backend listens on `127.0.0.1:4000`. Use the exact configured frontend origin for admin sign-in and writes. The setup command creates or updates a local account and revokes that account's existing sessions.

Production-style local build:

```sh
npm run build
npm start
```

The build may need network access for the configured Google font. On Windows use `npm.cmd` if PowerShell script execution blocks npm.

Cloud examples: [backend configuration](backend/config/), [frontend configuration](frontend/config/cloud.env.example), [media Worker configuration](workers/media/wrangler.example.jsonc). Keep private backups and production credentials out of source control. Optional About profile links and imagery require owner-verified URLs and exact published slugs; see [frontend environment example](frontend/.env.example).

## Verification

### v1.0 — 15 December 2026

| Check | Recorded result |
| --- | --- |
| Backend regression suite | **552/552 passed**, 0 failures, 0 skipped |
| Next.js optimized build | Passed |
| Render health endpoint | `ok: true` |
| Vercel production promotion | Ready; canonical domain confirmed on the new deployment |
| GitHub | `main` and `staging/cloud-infrastructure` synchronized to `b680673` |

Backend health alone does not establish the deployed backend commit or full service health. No fresh live Lighthouse run, full physical-device matrix or independent audit is asserted for v1.0.

### Historical evidence (separate, overlapping scopes)

| Recorded check | Result |
| --- | --- |
| TASK013 regression tests | 420 passed |
| TASK013 production-mode local HTTP suite | 964 checks, including 809 media privacy/cache checks |
| TASK013.1 focused media regressions | 225 passed |
| TASK013 dependency audit | Zero findings at the time of the audit |
| 14 December pre-launch regression suite | 498 passed |

Historical mobile-emulated Lighthouse performance: homepage **92–96**, archive **96**, project detail **98**; scored accessibility, best practices and SEO were **100** in six runs. These used a local optimized build, synthetic records, warm services and blocked external delivery; they predate the media hotfix. They are not live production scores or accessibility certification. See the [case study](docs/PORTFOLIO-CASE-STUDY.md) for scope and limitations.

```sh
npm test
npm run lint
npm run build
npm run test:smoke
```

Build before the smoke suite. Counts are not additive. The 552 result above is the final observed backend suite; the other commands are reproduction instructions, not newly verified v1.0 results.

## Authorship & license

Original portfolio design, creative direction and software development: **Kerem Can Kuru**. The application was developed with AI-assisted implementation and iterative owner review. This is distinct from authorship of the artwork.

The software retains the [MIT License](LICENSE). Independent design concepts do not imply official collaboration or endorsement by featured clubs or brands unless expressly stated. Software licensing does not grant rights to third-party marks, artwork or other media.
