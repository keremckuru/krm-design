# KRM Design — Football, Reframed.

**Not just a shirt. A whole world.**

## Motivation

KRM Design brings football, fashion and culture into a single portfolio. The product brief is not simply to list images: it is to present each project as a visual story while allowing visitors to explore a broader collection by project, country and team.

The public experience is paired with a custom CMS. A carefully composed page is only sustainable if the owner can publish work, preserve drafts, reorder projects and manage supporting material without editing application code. This case study describes implemented decisions; it does not claim measured commercial growth, conversion improvements or a production service-level guarantee.

## Visual direction

The visual language is restrained and artwork-led: strong typography, deliberate spacing, light/dark presentation and compositions that carry the identity. Editorial and Spatial galleries offer different rhythms without creating separate versions of the collection: focused sequencing alongside a layered, spatial presentation.

Archive Grid supplies search, filters, sorting and paginated cards. Explore offers motion-led discovery with bounded rendering rather than an unlimited mounted collection. World Index adds geographic context; Darkroom creates space for closer inspection. Compact Additional Content disclosures keep the main project narrative concise while allowing visitors to open supporting text and imagery.

Eleven hidden experiences provide an optional layer of personality. Their activation codes are deliberately excluded from this public presentation.

## Engineering architecture

Next.js 16.5.0 App Router and React 19.2.6 provide the frontend, with JavaScript/JSX, Tailwind CSS 4 and Framer Motion. A custom Node.js HTTP backend handles sessions, validation, projects, settings, inquiries and uploads. Zod validates input; Sharp generates persisted image variants.

Local adapters use SQLite and a media directory. Cloud adapters support Turso/libSQL and private Cloudflare R2. The implemented hosting topology places the frontend on Vercel and backend on Render, with a Cloudflare Worker for public images. The [architecture diagram](../README.md#architecture) describes these paths; it does not attest to current deployed bindings.

The Next same-origin API proxy provides backend integration. The public Worker is a separate delivery path, not a public bucket: it checks the primary database for every admitted image request, then reads and verifies the permitted bytes. Optional internal byte caching saves object reads without replacing authorization or integrity checks.

## Security decisions

Publishing and storage are deliberately separate. A retained object, revision or original is not automatically public. Anonymous access requires a current association with a published, nondeleted project, including supporting-content associations. Unpublishing must affect subsequent requests to the same URL, not merely future page renders.

Uploaded public media therefore retains no-store responses and bypasses normal public Next optimizer caching. Restricted originals require administrative authorization; R2 remains private. These controls cannot retrieve bytes a visitor has already downloaded.

Passwords use salted scrypt hashes; random session tokens are stored hashed. Cookies use HttpOnly/SameSite protections and Secure for HTTPS. Origin checks protect mutation paths, and revision conflicts prevent silent concurrent overwrites. Processing and storage budgets are bounded. These are specific controls with regression coverage, not claims of invulnerability or independent certification.

## Media reliability without weaker revocation

The central trade-off is to reduce processing and unnecessary downloads without serving bytes on a stale publication decision. Persisted full-size and 600px WebP variants avoid per-request encoding in ordinary delivery. The Worker verifies complete bytes against the recorded SHA-256 checksum before responding.

During preview acceptance, intermittent 503s surfaced as Chromium ORB-blocked images. Queue saturation was investigated but not proven as the production cause. A successful direct parallel probe and absent CPU/memory-limit errors did not resolve that uncertainty.

The hotfix retained the two-active/eight-queued Worker budget. Compact Archive cards now select thumbnails on desktop as well as mobile, and Explore no longer eagerly requests every mounted slot. A failed public Worker image receives at most one delayed, jittered attempt through the existing authorized same-origin proxy; a second failure ends in an unavailable state. Fixed diagnostic codes provide attribution without exposing identifiers or secrets.

There are no unlimited retries, cached publication decisions, public originals or retained image blobs. TASK013.1 documents isolated mixed-burst verification and remaining live acceptance work.

## Localization and responsive interaction

Fifteen interface languages extend navigation, controls and messaging beyond one audience. This does not mean every owner-authored project text is automatically translated or every language has native-speaker certification.

Responsive layouts adapt galleries and controls for smaller screens. Touch, keyboard and pointer input have explicit roles. Geographic interaction is deliberate rather than automatically taking over page navigation. Reduced-motion support, a pause preference, offscreen lifecycle controls and on-demand optional views make animation a choice rather than a requirement.

Validation used responsive browser emulation. Physical-device and assistive-technology acceptance remain separate checks, not conclusions inferred from automated scores.

## Significant technical challenges

| Challenge | Implemented response |
| --- | --- |
| Revocation versus fast media | Per-request authorization, private storage, no-store responses and checksum verification even on byte-cache hits. |
| Rich browsing versus resource pressure | Paginated Grid, bounded Explore rendering, thumbnails, lazy optional views and motion lifecycle controls. |
| Supporting content privacy | Main/block media-reference union under the same authorization boundary. |
| Concurrent CMS editing | Revision checks and explicit conflicts instead of silent last-write-wins saves. |
| Cross-origin image failures | Bounded delayed proxy recovery and fixed diagnostics, without an unproven root-cause claim. |
| Credible performance reporting | Preserve scope, synthetic-fixture methodology and unresolved findings alongside headline numbers. |

## Evidence and limitations

TASK013 recorded **420 backend tests**, **964 production-mode HTTP checks including 809 media privacy/cache checks**, and **zero npm audit findings** for all dependencies and separately for runtime dependencies at audit time. TASK013.1 recorded **225 focused media regressions**. These scopes overlap and must not be summed. They are historical results, not checks rerun for this case study.

TASK013 Lighthouse performance was **92–96 for the homepage, 96 for the archive and 98 for project detail**. Scored accessibility, best practices and SEO were **100** in six samples. All used a **local optimized build, synthetic records and mobile emulation**, with warm services and blocked external delivery—not production or physical phones. Lighthouse 13.8.0/Chrome 158 used a 412×823 viewport, DPR 1.75, simulated 4× CPU and 150ms RTT/1638.4Kbps network, two runs per route.

These scores are not complete accessibility certification, production cold-start measurements or field guarantees. TASK013 records an unscored footer label-in-name issue and other limitations. The measurements predate the hotfix; no post-hotfix Lighthouse result is implied.

## Authorship and outcome

Kerem Can Kuru is credited for KRM Design's original design work, creative direction and software development. Implementation involved AI-assisted software development and iterative owner review. That assistance is distinct from authorship of the portfolio artwork and does not substitute for independent review or owner acceptance.

The outcome is a portfolio and owner-operated publishing system with complementary browsing modes, localization and publication-aware media. No revenue, growth or conversion outcome is asserted. The existing [MIT software license](../LICENSE) remains unchanged; rights to artwork, club marks and third-party branding must be considered separately.

See the [showcase checklist](../README.md#product-showcase) for the intended capture sequence. Historical synthetic validation screenshots are not presented as a current, approved product campaign.
