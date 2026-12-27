# Content Intelligence · v1.4.0

## Content health

Choose a tile to review saved projects (including drafts). Search within a category and open a project. **Save & fix next** saves the current editor through the regular save action, then opens the next match in the category in portfolio order. Skip moves without saving and keeps the normal unsaved changes prompt. Search narrows the starting list only. Saving a published project updates its live page.

Repeated files share a path, including reuse in galleries, editorial blocks and render views. This can be intentional. **Check images** requests each unique original in the browser, three at a time. It can use significant bandwidth. A timeout or connection error can also cause a failed check. Recheck before replacing media. Nothing is removed.

## Smart collections

Open a saved project and choose **Smart collections**. Suggestions use saved country, team, brand including collaborations, national status, and design year (falling back to project year). Groups require at least two projects. Similar projects are shortcuts based on shared teams, countries and brands.

Review the members, then stage an unpublished editorial collection or append missing projects to an existing editorial collection of the same name. Existing ordering and publication flags are retained. Check the collection before saving settings, especially when updating a live collection. Suggestions refresh with the archive. The saved selection only changes on explicit edits.

## Version history

Open **Version history** on a saved project. Expand a previous revision to compare it with the editor. Applying a version is an undoable edit. Review the gallery, story and publication settings before saving. History uses existing database snapshots, not backups of image bytes. Re-upload unavailable assets if needed.

The current URL, revision guard, archive identity, placement, kit membership, visibility and schedule are preserved. Saving creates another snapshot. Restore trashed projects before viewing their history.

The admin endpoint GET /api/projects/{slug}/versions returns up to four snapshots per page with an exclusive before cursor. No schema or environment changes are needed.
