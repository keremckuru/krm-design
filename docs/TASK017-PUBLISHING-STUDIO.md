# TASK 017 — Publishing Studio (design contract and foundation)

Status: draft implementation foundation only. No live behavior or schema changes.

## Scope
- Keep existing durable drafts, revision guards, upload validation and local draft recovery.
- Add scheduled publication and an owner-only publication calendar.
- Private Instagram caption and music notes are a separate optional extension, pending explicit scope and privacy review.
- Do not introduce a paid scheduler or a keep-alive mechanism.

## Time and persistence
Store canonical UTC scheduledAt in the existing project JSON. A scheduled project keeps the persisted published flag false until an explicitly designed publication transition or effective-visibility decision. No schema migration is required for this proposal. The UI uses Europe/Istanbul wall time (UTC+03:00 for the supported future horizon), displays its timezone, and converts explicitly. Validate real dates, reject invalid/ambiguous inputs and future-only schedule creation. Use an injected clock in tests.

The foundation module distinguishes draft, scheduled, published and trashed states; its pure calendar selector is not a live calendar UI.

## Mandatory integration gates
1. Define one fail-closed effective visibility SQL contract for catalog, homepage hero, project detail (via catalog), collection views, backend media authorization, visitor analytics and Cloudflare Worker media authorization. Existing published=0 must keep scheduled projects private on older deployments, including rollback. Never set persisted published=1 before due.
2. Ensure direct image URLs, original files, thumbnails, shared assets and Worker private byte cache follow current authorization. No caching of publication decisions. Old Worker may deny newly due assets until updated: coordinate rollout or use the existing authorized backend delivery path.
3. Decide whether due state is read-time effective or an atomic state transition. Read-time effective visibility avoids an always-on cron and can work on the first request after the scheduled instant, but requires consistent public serializers and every relevant SQL predicate. Do not combine both approaches without clear revision semantics.
4. Scheduling, rescheduling, canceling and publish-now must use the existing optimistic revision checks and transactions. Delete/restore/duplicate/bulk unpublish must not silently retain a pending schedule. Preserve local draft recovery and avoid accidental publication.
5. Keep future schedules and private notes out of every public payload, serialized frontend state, analytics and public exports; admin-only data remains authenticated.
6. Test UTC boundaries, Istanbul midnight, restart/cold start, conflict edits, schedule cancellation, manual publish, duplicate/trash/restore, unauthenticated catalog/hero/media and Worker/cache access before and after due. Include exact-time access and rollback tests.
7. Implement admin calendar list/month view with accessible controls and consistent en/tr labels; a calendar event is not a second publication record. Existing drafts keep required project fields. No automatic social posting.

## Release
Keep this feature branch independent from infrastructure remediation. Do not merge or enable scheduling until all visibility paths and integration tests pass, then validate staging Turso/R2/Worker and frontend deployment order. Do not write to production DB during development.

## Implementation update
The selected model is **atomic activation on the first catalog, hero or authenticated project-list request at or after the scheduled time**. This is deliberately not exact-second delivery without traffic; a direct Worker media request before that transition remains denied. Once the transition commits, existing Worker and backend authorization both use the same durable published flag. No Worker redeploy or visibility predicate change is needed. ScheduledAt is removed at activation, revision incremented, and previous record snapshotted. Schedule cancellation, duplication, trash and restore clear it. The initial calendar is an owner-only month-filtered list in Overview; it is not a full grid or social posting tool. Production enablement still requires local/remote and media authorization tests, cold-start validation and owner review.

## Hardening update
Older full-save clients omitting scheduledAt retain an existing future schedule unless manually publishing. Explicit null cancels. The catalog/hero/list activation and reads share one transaction per request to avoid an additional remote transaction. The calendar now includes a Monday-first month grid, counts by day, day filtering and a return-to-today action. Privacy guarantees apply to managed uploaded media; public static files and assets already shared by another published project cannot be embargoed retroactively. No external social post is triggered.


## Final edge-case review
Unchanged, valid schedules remain editable when the scheduled instant passes while an owner has the editor open. A new past timestamp is rejected. The first subsequent qualifying read still performs the atomic publication and increments the revision; already-published revisions cannot be overwritten by a stale editor. Private social notes were removed at the owner's request; no social posting or caption/music storage is included.