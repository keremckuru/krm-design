# KRM Design v1.1.1 — Stability & Refinement
Release candidate, not yet deployed.

## User-facing
- Refined mobile Spatial gallery and layout across 25 languages.
- Scheduled project publication and publication calendar in Studio. Istanbul time, first qualifying request after the chosen instant; no cron or exact-second guarantee.
- Optional third and further palette colours for display. Primary/secondary remain the only theme-driving colours.
- Premium Object/Exhibition Render View with on-demand front/back images, decoded frame retention, palette swatches, keyboard and responsive support.
- Admin project switching, archive order, filtering, localization and palette validation refinements.
- No Instagram caption/music notes; the existing Instagram URL remains.

## Operational
Production RAM hotfix already deployed independently; remaining release includes bounded public cold-start reads and other staging changes. No new paid service or background keep-alive. Existing database JSON fields; no new table for these features. Staging still needs its existing additive schema preparation. Verify backup and database identity first.

## Release gate
Keep auto-deploy off. Check local git status before syncing. Verify exact staging Turso DB identity, backup, required tables and marker, deploy tested staging revision manually, validate public and authenticated flows, real device/render review, Vercel function limit and cold start. Only then approve production deployment and LinkedIn launch. New v1.2 motion and Exhibition changes remain independent.