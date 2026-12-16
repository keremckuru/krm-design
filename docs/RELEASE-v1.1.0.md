# KRM Design v1.1.0

## Archive, refined.

Version 1.1 expands the international interface, improves editorial presentation and introduces more structured publishing tools.

## Highlights

- 25 interface languages, up from 15.
- Arabic right-to-left layout support.
- Independent brand and collaboration management.
- Intelligent team and country suggestions.
- Kit Collections and front/back Render View.
- Improved Spatial galleries and mobile touch interactions.
- Refined typography, theme transitions and navigation.
- Project metadata links and smarter return-state recovery.
- Optional country-level analytics.
- Improved unsaved-change protection and media loading feedback.

## Compatibility

Existing project records and media associations are retained. Country analytics extends the existing daily aggregate storage without introducing a new database table.

Country reporting requires ANALYTICS_ENABLED=true and a matching server-only ANALYTICS_GEO_PROXY_SECRET on the production frontend and backend.

Historical visits cannot be assigned to countries retroactively.

## Local verification

- Backend regression tests: 617 passed, 0 failed.
- Browser QA: 128 passed, 4 warnings, 0 failures.
- Optimized Next.js build: passed.

Browser warnings concern pending image loading and optional Render View coverage. Manual and production verification are separate from these results.

## Release scope

Experimental Creative Lab routes, local development commands, private archives and temporary assets are excluded from this release.

## Previous release

See [v1.0.0 release notes](RELEASE-v1.0.0.md).
