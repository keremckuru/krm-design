# KRM Design hotfix handoff — 17 December 2026

## Confirmed state
- Production backend: main commit `6956bf20b220232db95809b1dccc066fe4817675`, Render deploy `dep-dchj8ls0916s73df3bq0`, live. Free plan; auto-deploy off.
- Production RAM hotfix passed 621 backend tests, 964 HTTP checks, and the isolated 512 MiB Docker test (32/32 requests).
- Latest observed production instance Render memory: 90 MiB at 04:12 Türkiye time, compared with approximately 401 MiB before the deployment. These are not equivalent traffic measurements and must not be presented as a proven reduction. Application RSS and provider memory are different metrics. No restart observed in queried post-deploy app logs.
- Staging branch `5df86a7dc275da4364bdc06330175268384d4966`: UI integrity changes, 625 backend tests, 964 HTTP checks, 143 isolated Chromium browser checks, 32/32 load requests at 277 MiB peak. Not deployed to frontend production. Real Safari/iOS and visual review remain outstanding.
- Staging Render deployment blocked by missing `project_identifiers` table, verified by safe startup diagnostic. The previous v1.0-era staging deploy remains the fallback. Production DB schema is already compatible.
- Both Render backend auto-deploy settings were verified off. Vercel auto-deploy/configuration is not independently verified.

## Owner-gated staging preparation
1. Confirm the exact staging Turso database identity from staging service configuration and the Turso dashboard. Do not share tokens in chat. Confirm it is different from production.
2. Take and verify a staging backup using the provider-supported procedure; retain the backup independently. Pause staging writes before applying changes. Do not touch production.
3. Inspect existing schema and row counts read-only. Confirm missing project_identifiers; check analytics_days and all other required tables. Preserve all existing IDs and mappings.
4. Review the existing owner-run additive SQL at [TASK09-ADDITIVE-SCHEMA.sql](TASK09-ADDITIVE-SCHEMA.sql). Apply only to the verified staging database after backup/write pause, using a client supporting its transaction syntax. Do not clear reserved identifiers or apply an import/overwrite workflow.
5. Verify schema, project-to-identifier coverage, row counts, reserved mappings and startup markers. Resume staging writes only when verified.
6. Manually deploy the tested staging commit (not an arbitrary newer revision); inspect health and memory logs. Check public catalog/media and authenticated admin on isolated staging fixtures.
7. Verify Vercel Fluid Compute and duration limits before releasing cold-start budget changes. Keep production and staging deployment controls manual.

## Cold start
Render documents that a free instance may sleep after 15 minutes and take about a minute to wake. Existing server-side catalog and hero reads abort after 30 seconds. This proposed patch extends only those two public reads to 75 seconds and sets a 90-second page function duration. It does not keep the service awake, bypass provider terms, cache private data, or retry writes. Other reads and API proxy keep their prior budgets. Verify actual Vercel entitlement, cold-start behavior and user experience before release; this does not guarantee cold starts are eliminated.

## Owner laptop safety
The working copy may contain local-only and uncommitted files. Begin with git status and git fetch origin; do not reset, clean, force pull or blindly merge. Review the current branch and local changes before synchronization. Keep the Render View design lab and Publishing Studio decisions separate from emergency fixes.
