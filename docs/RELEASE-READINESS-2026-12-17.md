# Release readiness — 17 December 2026
## v1.1.1 — keep independent of v1.2
- TASK 015 production RAM hotfix deployed; continue interpreting sampled memory separately from isolated tests.
- TASK 016/016.1 UI, mobile Spatial, localization, brand casing, duplicate editor fixes: integrated and CI green, live device review pending.
- TASK 017 scheduled publishing/calendar: integrated CI green; activation occurs on the first qualifying request after due time, not an exact-minute cron. Social caption/music notes removed at owner's request.
- Extended palette: integrated and CI green, optional extras display only.
- TASK 018/019 final Object/Exhibition Render View: integrated; five isolated responsive checks plus failure/retry fixture tests pass. Real uploaded front/back artwork and iPhone review outstanding.
- TASK 014/020 final audit: check counter inflation, admin alphabetic ordering and pagination reload behavior against reported symptoms; confirm Vercel duration/Fluid Compute and actual cold-start experience; check all public routes and auth on staging. Do not declare these reports fixed without reproduction.
- Staging DB: last startup refused missing project_identifiers. Owner verify exact non-production Turso identity, backup and pause writes, inspect schema, apply TASK09-ADDITIVE-SCHEMA.sql only if needed; verify before manual deploy. See HOTFIX-OPERATIONS-2026-12-17.md.
- TASK 021 v1.1.1 release: candidate PR #9, head 345654179a95ea1f135350597f0cac5888fa9dd6, CI run 50008119679 passed (637 backend, 149 browser, 36 lab, 5 final render responsive, 964 HTTP, 32/32 load at 313 MiB). Do not merge to main or deploy before release checks and local working-copy review.
- TASK 022 LinkedIn launch after production visual and behavior verification.
## v1.2.0 — Motion & Art Direction
- PR #10: replace Explore, optional Exhibition, single Hero and section entrances, native cinematic cover transitions. CI scope extended; validate on actual artwork, 25 locales, motion off, mobile and desktop.
- Active navigation and scroll progress remain optional prototypes, not approved production changes. No Infinite Canvas duplicate, Colour Atlas, compare, anatomy, living typography or contact sheet.
- Collection suggestions from actual uploaded public projects remain a separate curation task, not automatic activation.

## Verified follow-up
CI 50014221678 on 660d5cae40bcc5c03a3d36550acfac20709388c9 passed 640 backend, 150 browser, 6 editorial experience, archive state regression, and isolated media load at 312 MiB. The native transition probe returned 0, so animation itself is not confirmed. Follow-up tests use full Chromium and separately diagnose real transitions. Public catalog could not be retrieved from the deployed site by the review tool; do not invent uploaded collection membership.