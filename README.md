# KRM Design

## Football, Reframed.

**An independent design archive by Kerem Can Kuru.**

A multilingual design portfolio and custom publishing system at the intersection of football, fashion and culture. Built to give each project room to tell its story, while keeping the collection easy to explore and publishing under the owner's control.

[Visit the live website](https://krmdesign.vercel.app) Â· [Read the case study](docs/PORTFOLIO-CASE-STUDY.md) Â· [Product showcase](#product-showcase)

![KRM Design homepage - Football, Reframed](docs/showcase/01-home-hero.webp)

---

## The experience

KRM Design presents football design as a visual world, not a catalogue of isolated shirts. Editorial typography, generous space and artwork-led compositions establish the identity; alternative viewing modes let visitors choose how to move through it.

| Experience | Purpose |
| --- | --- |
| **Editorial & Spatial** | Complementary desktop gallery presentations and a unified, touch-first mobile Spatial experience. |
| **Archive Grid & Explore** | A filterable, paginated collection alongside motion-led browsing with bounded rendering. |
| **World Index** | Geographic discovery through country/team navigation and deliberate map interaction. |
| **Darkroom** | Focused inspection for looking more closely at project imagery. |
| **Inspiration & project identity** | Compact content bubbles, single-image editorial expansion and accessible stored-palette accents/HEX copying; all Additional Content categories share one coordinated presentation. |
| **15 interface languages** | Localized navigation, controls and interface copy; owner-authored project content remains separate. |
| **11 hidden experiences** | Optional discoveries add personality without replacing primary navigation. Activation codes are intentionally not documented here. |

Responsive layouts support touch, keyboard and pointer interaction. Reduced-motion support, an explicit pause preference and on-demand optional views make motion a choice. These are implemented features, not universal device or accessibility certification.

### The custom CMS

The private administration interface manages projects, ordering, drafts, publication, trash/restore, uploads, supporting content, settings and inquiries. Revision checks surface conflicting edits rather than silently overwriting another save. Main-gallery and additional-content images use the same publication-aware authorization model.

Archive search/date sorting, independent scrolling, persistent save actions and unsaved-change protection support larger collections. Duplication shares assets safely and creates drafts; galleries retain their selected order. Homepage Hero supports independent Manual and Europe/Istanbul Daily Random modes, preserving the manual choice. Admin statistics describe tracked application media, not provider billing or account quotas.

The public archive includes shareable search/filters, pagination restoration, density preferences, related/recent projects and Random Project discovery. Mobile project viewing is unified; desktop retains Gallery/Spatial. The editorial About presents the owner's design practice and software engineering studies. Authored project descriptions retain paragraph breaks, whitespace and case.

Optional first-party anonymous analytics adds bounded page-view/referral aggregates in a separate private tab; collection is off by default, with unique visitors, sessions and geography explicitly unavailable. Public archive totals include only published records; persistent archive numbers remain independent from portfolio order.

### Archive intelligence

- Persistent archive identifiers independent of display order.
- Optional design dates with year, month or day precision.
- Chronological browsing, separate from archive addition dates.
- Bulk design-year assignment with revision protection.
- Translation completeness indicators and local draft autosave.
- Metadata export, storage accounting and read-only orphan inspection.
- Optional provider usage integrations, disabled by default.

Analytics collection remains disabled by default.

## Engineering

| Layer | Implementation |
| --- | --- |
| Web application | Next.js **16.5.0** App Router, React **19.2.6**, JavaScript/JSX |
| Interface | Tailwind CSS **4**, Framer Motion, shadcn/Base UI and Radix primitives, Lucide icons |
| API | Custom Node.js HTTP backend and Zod validation; Node **24.x** runtime |
| Persistence | Local SQLite via Node's SQLite API; Turso/libSQL cloud adapter |
| Media | Sharp **0.35.6**, persisted WebP variants, private Cloudflare R2 via the AWS S3 SDK |
| Public media edge | Cloudflare Worker with per-request primary authorization and SHA-256 verification |
| Hosting topology | Vercel frontend, Render backend, Turso database and private R2 storage |
| Verification | Node test runner, production-mode HTTP smoke suite and ESLint; recorded browser/Lighthouse checks |

This describes the implemented repository topology, not a fresh attestation of live deployment configuration or hosting eligibility.

### Architecture

```mermaid
flowchart TD
    Visitor[Public visitor] --> Web[Next.js frontend / Vercel]
    Admin[Authenticated editor] --> Web
    Web -->|Server reads and same-origin API proxy| API[Node.js backend / Render]
    API -->|Records, sessions and associations| DB[(Turso / libSQL)]
    API -->|Private reads and writes| R2[(Private Cloudflare R2)]
    Visitor -->|Public WebP in Worker mode| Edge[Cloudflare media Worker]
    Edge -->|Authorize each request at primary| DB
    Edge -->|Read and verify permitted bytes| R2
    Edge -->|Reauthorize and rehash every hit| Cache[(Optional internal byte cache)]
    Visitor -->|One delayed fallback after Worker image error| Web
    API -. Local mode .-> SQLite[(Local SQLite)]
    API -. Local mode .-> Disk[Local media directory]
```

Worker and same-origin proxy delivery are supported paths; local configuration defaults to the proxy. The browser receives no database or R2 credentials. Restricted originals remain on authorized backend paths, not the public Worker.

### Security and optimized media delivery

- Passwords use salted scrypt hashing. Random session tokens are stored hashed; cookies are HttpOnly and SameSite=Strict, with Secure for HTTPS.
- Administrative routes require authorization; mutations enforce the configured origin policy. Revision checks protect concurrent edits.
- Public uploaded images require a current association with a published, nondeleted project. Retained history and stored objects do not independently grant public visibility.
- R2 stays private. The Worker authorizes before optional byte-cache access and verifies the complete object checksum before delivery. Publication decisions are not cached.
- Persisted full-size and 600px WebP variants avoid per-request encoding in ordinary delivery. Uploaded media bypasses public optimizer caching and retains no-store responses so unpublishing can revoke subsequent requests to the same URL. This cannot erase bytes already downloaded.
- Compact cards use thumbnails and Explore avoids eagerly loading every mounted image. Worker concurrency/queue limits remain bounded. A failed public Worker image can make **one** jittered, delayed attempt through the existing authorized same-origin proxy, without unlimited retries or retained blob caches.

The media hotfix mitigates failures and adds privacy-safe diagnostics. The production cause of intermittent 503/Chromium ORB failures remains **unconfirmed**. See TASK013.1.

## Run locally

Use **Node.js `>=24.0.0 <25`** and npm. Run commands from the repository root with isolated local data, not production credentials or backups.

1. Install dependencies: `npm ci`.
2. If environment files do not already exist, copy the tracked examples:

   ```sh
   cp backend/config/local.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```

   On PowerShell, `Copy-Item` is the equivalent. Do not overwrite existing configuration; compare and merge manually instead.

3. Confirm the local settings below, then run `npm run admin:setup`. The password prompt is hidden. This creates or updates your local account and revokes its existing sessions in the configured database.
4. Run `npm run dev`. Open [localhost:3000](http://localhost:3000) or [the local admin login](http://localhost:3000/admin/login). The backend binds to `127.0.0.1:4000`.

| Configuration | Relevant values |
| --- | --- |
| `backend/.env` | `APP_ENV=local`, `DATABASE_MODE=local`, `STORAGE_MODE=local`, `PUBLIC_ORIGIN=http://localhost:3000`, `DATA_DIR=data` |
| `frontend/.env.local` | `APP_ENV=local`, `BACKEND_URL=http://127.0.0.1:4000`, `NEXT_PUBLIC_MEDIA_DELIVERY=proxy` |

Use the same frontend hostname as `PUBLIC_ORIGIN` when signing in or saving. Keep secrets out of source control and all `NEXT_PUBLIC_` variables. Cloud configuration is separate: [backend examples](backend/config/), [frontend cloud example](frontend/config/cloud.env.example), [Worker example](workers/media/wrangler.example.jsonc). Consult the existing cloud guide and migration runbook before planning deployment or migration; neither is part of local setup.

For a local optimized build:

```sh
npm run build
npm start
```

The build may need network access for its configured Google font. On Windows with PowerShell script restrictions, invoke `npm.cmd` instead of `npm`.

## Verification, with context

These are **historical, separately scoped results**, not new measurements of the current live website. Their overlapping counts must not be added together.

| Evidence | Recorded result |
| --- | --- |
| TASK013 final validation | **420** backend tests passed |
| TASK013 production-mode HTTP suite | **964** checks passed, **including 809** media privacy/cache checks |
| TASK013.1 media hotfix | **225** focused media/authorization/recovery regressions passed |
| TASK013 npm audit | **Zero findings** for all dependencies and separately for runtime dependencies at audit time |

### Local Lighthouse measurements

| Route | Performance |
| --- | ---: |
| Homepage | **92â€“96** |
| Archive | **96** |
| Project detail | **98** |

Lighthouse's **scored accessibility, best practices and SEO categories were 100** in all six recorded runs. These used a **local optimized build, synthetic records and mobile emulation**, two runs per route, with Lighthouse 13.8.0/Chrome 158 on Windows: 412Ã—823 viewport, DPR 1.75, simulated 4Ã— CPU and 150ms RTT/1638.4Kbps network. Services and fixtures were warm; a loopback allowlist proxy blocked external delivery.

They are **not live production scores**, physical-device results, field performance guarantees or complete accessibility certification. TASK013 records an unscored footer label-in-name issue alongside other limitations. The measurements predate the media hotfix; no post-hotfix benchmark is implied.

### Reproduce the checks

```sh
npm test
npm run lint
npm run build
npm run test:smoke
```

Build before the smoke suite, which uses disposable local fixtures and real frontend/backend processes. For the media-focused selection:

```sh
node --test backend/tests/media-edge.test.js backend/tests/media-recovery.test.js backend/tests/media-privacy.test.js backend/tests/media-compatibility.test.js backend/tests/project-authorization.test.js backend/tests/image-performance.test.js
```

Counts evolve. The reports preserve the baselines, methods and limitations behind historical measurements; use the current pre-launch report below for the latest verification.

### December 2026 production release

The December 14, 2026 release introduced eleven coordinated development tasks covering administration, archive discovery, localization, responsive layouts, visual storytelling and infrastructure.

| Release evidence | Result |
| --- | --- |
| Isolated release build | Passed |
| Automated regression tests | 498/498 passed |
| Production database integrity | Passed |
| Independent local recovery rehearsal | Passed |
| Additive database migration | Passed |
| Frontend and backend deployment | Successful |
| Final production HTTP route checks | 9/9 passed |
| Mobile navigation follow-up | Built and deployed |

The regression results apply to the tested release before the final CSS-only navigation adjustment. The follow-up passed its deployment build and production route checks.

The production release included verified database and media backups, checksum validation and a local recovery rehearsal. Production credentials and private backup artifacts are excluded from source control.

These results are scoped engineering checks, not claims of universal browser compatibility, independent security certification or live Lighthouse performance.

Optional About settings are documented in [the frontend example](frontend/.env.example): `ABOUT_LINKEDIN_URL`, `ABOUT_GITHUB_URL`, `ABOUT_ADANA_PROJECT_SLUG`, `ABOUT_USKUP_PROJECT_SLUG`, `ABOUT_ESPORTS_PROJECT_SLUG`. Missing profiles/images are deliberately omitted. Supply owner-verified personal URLs and exact published project slugs only; no placeholder destination or substitute artwork is shown. Restart the frontend after environment changes.

## Product showcase

Actual public-site captures from December 12, 2026. Independent design concepts are not official club or brand collaborations unless explicitly stated.

| Editorial gallery | Spatial gallery |
| --- | --- |
| ![Editorial gallery with artwork and material details](docs/showcase/02-home-editorial-desktop.webp) | ![Spatial gallery in dark mode](docs/showcase/03-home-spatial-desktop.webp) |
| **Archive Grid** | **Archive Explore** |
| ![Archive search, filters and project cards](docs/showcase/04-archive-grid-desktop.webp) | ![Motion-led archive browsing in dark mode](docs/showcase/05-archive-explore-desktop.webp) |
| **World Index** | **Mobile localization** |
| ![Interactive world index and country navigation](docs/showcase/06-world-index-desktop.webp) | <img src="docs/showcase/09-home-mobile-localized.webp" alt="Norwegian localized mobile homepage" width="250"> |

Desktop viewport: 1440 x 1000. Mobile viewport: 390 x 844 (2x capture). Screenshots are public-site examples, not independent deployment or performance verification.


## Authorship & license

**Original design work, creative direction and software developer attribution: Kerem Can Kuru.** The application was developed with AI-assisted software development and iterative owner review. That assistance is distinct from authorship of the owner's artwork and is not an independent security certification.

The software retains its [MIT License](LICENSE), copyright Â© 2026 Kerem Can Kuru. Do not infer rights to third-party club marks, brands or displayed artwork from the software license; confirm applicable permissions before reusing portfolio assets.
