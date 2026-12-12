# KRM Design

## Football, Reframed.

**Not just a shirt. A whole world.**

A multilingual design portfolio and custom publishing system at the intersection of football, fashion and culture. Built to give each project room to tell its story, while keeping the collection easy to explore and publishing under the owner's control.

[Visit the live website](https://krmdesign.vercel.app) · [Read the case study](docs/PORTFOLIO-CASE-STUDY.md) · [Showcase checklist](#product-showcase)

---

## The experience

KRM Design presents football design as a visual world, not a catalogue of isolated shirts. Editorial typography, generous space and artwork-led compositions establish the identity; alternative viewing modes let visitors choose how to move through it.

| Experience | Purpose |
| --- | --- |
| **Editorial & Spatial** | Complementary gallery presentations: a focused editorial rhythm and a layered spatial view. |
| **Archive Grid & Explore** | A filterable, paginated collection alongside motion-led browsing with bounded rendering. |
| **World Index** | Geographic discovery through country/team navigation and deliberate map interaction. |
| **Darkroom** | Focused inspection for looking more closely at project imagery. |
| **Additional Content** | Compact disclosures keep supporting text and imagery available without overwhelming the main project story. |
| **15 interface languages** | Localized navigation, controls and interface copy; owner-authored project content remains separate. |
| **11 hidden experiences** | Optional discoveries add personality without replacing primary navigation. Activation codes are intentionally not documented here. |

Responsive layouts support touch, keyboard and pointer interaction. Reduced-motion support, an explicit pause preference and on-demand optional views make motion a choice. These are implemented features, not universal device or accessibility certification.

### The custom CMS

The private administration interface manages projects, ordering, drafts, publication, trash/restore, uploads, supporting content, settings and inquiries. Revision checks surface conflicting edits rather than silently overwriting another save. Main-gallery and additional-content images use the same publication-aware authorization model.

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
| Homepage | **92–96** |
| Archive | **96** |
| Project detail | **98** |

Lighthouse's **scored accessibility, best practices and SEO categories were 100** in all six recorded runs. These used a **local optimized build, synthetic records and mobile emulation**, two runs per route, with Lighthouse 13.8.0/Chrome 158 on Windows: 412×823 viewport, DPR 1.75, simulated 4× CPU and 150ms RTT/1638.4Kbps network. Services and fixtures were warm; a loopback allowlist proxy blocked external delivery.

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

Counts may evolve. The reports preserve the baselines, methods and limitations behind the numbers above. No application tests or performance audits were rerun for this documentation-only package.

## Product showcase

The sequence below is ready for an authorized capture pass. **No screenshots are embedded yet:** existing validation captures are historical synthetic-fixture evidence, not a confirmed current, publication-approved portfolio set. There are no placeholder image links.

| Order / proposed filename | Genuine application view | Capture direction |
| --- | --- | --- |
| 01 / `01-home-editorial-desktop.png` | Editorial homepage | Desktop composition with readable navigation and approved artwork. |
| 02 / `02-home-spatial-desktop.png` | Spatial gallery | Settled frame showing depth without transitional blur. |
| 03 / `03-archive-grid-desktop.png` | Archive Grid | Filters and representative cards in one frame. |
| 04 / `04-archive-explore-desktop.png` | Archive Explore | Browsing layout with controls visible. |
| 05 / `05-world-index-desktop.png` | World Index | Geographic navigation and representative selection. |
| 06 / `06-project-darkroom-desktop.png` | Darkroom | Public, approved artwork in the inspection experience. |
| 07 / `07-project-content-mobile.png` | Additional Content | Collapsed/expanded captures with surrounding context. |
| 08 / `08-home-mobile-localized.png` | Mobile and localization | A real translated interface at phone width, not composited UI. |
| 09 / `09-cms-synthetic-project.png` | Custom CMS, optional | Disposable synthetic project only; no inquiries, users, tokens or real private records. |

Use 1440×1000 desktop and 390×844 mobile where appropriate. Record revision, route, locale, theme, motion setting and viewport. Wait for fonts/images to settle, inspect every capture for private data and confirm artwork publication rights. Do not reveal activation codes, credentials, account menus or developer tools. Save approved captures under a future `docs/showcase/` directory; add relative image links and descriptive alt text only after files exist. See remaining owner actions.

## Authorship & license

**Original design work, creative direction and software developer attribution: Kerem Can Kuru.** The application was developed with AI-assisted software development and iterative owner review. That assistance is distinct from authorship of the owner's artwork and is not an independent security certification.

The software retains its [MIT License](LICENSE), copyright © 2026 Kerem Can Kuru. Do not infer rights to third-party club marks, brands or displayed artwork from the software license; confirm applicable permissions before reusing portfolio assets.
