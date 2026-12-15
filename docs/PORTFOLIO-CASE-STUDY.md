# KRM Design — Football, Reframed.

**Product & engineering case study · v1.0 · 15 December 2026**

[Live product](https://krmdesign.vercel.app) · [Repository overview](../README.md) · [Release notes](RELEASE-v1.0.0.md)

![KRM Design production homepage](showcase/01-home-hero.webp)

## The brief

Since 2021, Kerem Can Kuru's independent sportswear and graphic design practice has developed a body of work around football, fashion and culture. KRM Design gives that collection a digital home: a visual archive that can be explored by story, geography or project, rather than a static grid of images.

The central product challenge was twofold: preserve an editorial, artwork-first identity for visitors while building an owner-operated system that can maintain a growing archive without manually editing application code. No commercial growth or conversion outcome is claimed.

## Experience design

Editorial typography, restrained spacing and deliberately contrasting compositions make the artwork the focal point. Homepage Editorial and Spatial modes offer distinct rhythms; Archive Grid handles precise search and filtering while Explore supports visual discovery. World Index gives the same collection geographic context. Darkroom offers close inspection. The project page combines the gallery with authored text, palette information, inspiration and related projects.

![Editorial gallery](showcase/02-home-editorial-desktop.webp)

The interface supports 15 languages, independent of owner-authored project copy. Mobile layouts consolidate the project viewer into a touch-first Spatial presentation. Reduced-motion support, explicit pause controls and bounded/offscreen gallery lifecycles keep movement optional. Keyboard, touch and pointer interactions are supported by specific components, not certified across all assistive technologies.

## A calendar-driven brand system

A seasonal identity is more than a one-off holiday landing page. The implementation resolves 21 editions using Europe/Istanbul time and explicit priority for overlapping events. Year-specific dates handle movable celebrations; automatic expiry restores the default identity when no edition applies. The owner can configure exclusions, date ranges, hero overrides and localized greetings. Private website preview validates an owner session on the canonical site before activating a requested edition. It does not modify the saved public setting.

| King's Day | Christmas |
| --- | --- |
| ![King's Day production owner preview](showcase/seasonal/oranje-light-desktop.webp) | ![Christmas production owner preview](showcase/seasonal/christmas-dark-desktop.webp) |

These are authenticated production owner previews captured on 15 December 2026 using the saved featured projects Netherlands - Oranje In Bloei and Norway - Krystallis. They do not imply simultaneous public activation. Only configured theme behaviours apply; motion and saved artwork overrides differ by edition.

## Building an owner-operated product

Admin Experience 2.1 reorganizes operations around Overview, Projects, Seasonal Editions, Analytics and Storage & System, alongside other settings and inquiry tools. The English/Turkish admin interface is independent of public language. Project readiness is advisory, not a new publication gate. Project saves give contextual feedback; revision checks prevent silent conflicting edits.

Design dates support year, month and day precision without inventing missing information. Persistent archive IDs remain stable when a project moves in the portfolio. Daily Random hero selection uses Istanbul calendar boundaries and preserves the manual hero choice. Media uploads generate stored variants; duplication shares existing media under the same authorization policy. Metadata export and read-only storage inspection support maintenance.

Optional first-party analytics uses bounded anonymous aggregates. Equal-period comparison windows exclude incomplete dates from the historical comparison where applicable; unavailable history remains unavailable rather than becoming an invented zero. System health probes are manually initiated, bounded and read-only; a successful sample is not proof of every stored object or provider-wide uptime.

## System architecture

Next.js App Router and React provide server-rendered pages and interactive client surfaces. A custom Node.js HTTP API validates input with Zod and manages sessions, projects, settings, inquiries and uploads. Local SQLite and filesystem adapters allow isolated testing. Turso/libSQL and private Cloudflare R2 support the cloud deployment on Vercel and Render. The optional media Worker path authorizes each public request using current primary publication state and verifies the complete object checksum before responding. The same-origin proxy remains an authorized delivery path. See the [architecture diagram](../README.md#architecture).

### Key trade-offs

| Challenge | Implemented response |
| --- | --- |
| Fast media vs. publication revocation | Persisted WebP variants, private objects, current-association authorization before cache lookup, SHA-256 verification and no-store uploaded responses. |
| Rich galleries vs. resource pressure | Bounded Explore rendering, thumbnails, lazy views, bounded admission and a single delayed recovery attempt through the authorized proxy. |
| Multiple editorial content surfaces | Main and additional-content media references follow the same public visibility rule. |
| Concurrent edits | Revision checks, explicit conflicts, unsaved-change safeguards. |
| Recurring design campaigns | Calendar resolver, priority, configurable dates and private preview; one codebase rather than separate seasonal sites. |
| Operational signals vs. false precision | Bounded aggregates and sample probes, with unknown or stale values explicitly represented. |

Public access to retained media is not granted merely by object existence, a past revision or a stored original. Original downloads remain restricted; unpublishing affects subsequent requests, not copies already downloaded. Password hashing, protected sessions and origin checks protect mutation paths. These are implemented controls, not an independent security certification.

The media hotfix addressed intermittent 503/Chromium ORB symptoms using bounded admission, thumbnail selection and delayed authorized recovery. Queue saturation was investigated but not conclusively established as the production cause. The implementation avoids unlimited retries, cached publication decisions and public originals. No claim is made that every production image failure is solved.

## Verification and release

On 15 December 2026, application commit `b680673` passed all 552 backend regression tests and the optimized Next.js build. The Render health endpoint returned `ok: true`; the Vercel canonical domain was confirmed on the new Ready deployment. GitHub main and staging were synchronized. The owner reviewed the new admin design and the public release preview. The backend commit itself was not independently established by the health response.

Historical TASK013 checks recorded 420 backend tests and 964 production-mode HTTP checks (including 809 media checks); TASK013.1 recorded 225 focused regressions. These scopes overlap. The historic npm audit found zero findings at audit time. These are not new checks performed for this case study.

Historical Lighthouse measurements used a local optimized build, synthetic records and mobile emulation: performance 92–96 homepage, 96 archive, 98 project detail; scored accessibility, best practices and SEO 100 in six runs. The setup used Lighthouse 13.8.0/Chrome 158 on Windows, 412×823 viewport, DPR 1.75, simulated 4× CPU, 150ms RTT/1638.4Kbps, warm services and external delivery blocked. The measurements predate the media hotfix. TASK013 recorded an unscored footer label-in-name issue. No new live Lighthouse result, comprehensive device testing, production uptime guarantee or accessibility certification is inferred.

## Outcome & next direction

The result is a deployed, maintainable portfolio and custom publishing platform with a coherent identity across browsing, content management and seasonal presentation. Version 1.0 marks a transition from feature development to maintenance and observation rather than a claim of a permanently finished product.

Original creative work, visual direction and software developer attribution: Kerem Can Kuru. Implementation involved AI-assisted software development and owner review. The [MIT software license](../LICENSE) does not automatically cover third-party brands or portfolio artwork.
