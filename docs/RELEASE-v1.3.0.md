# Studio Productivity · v1.3.0

In **Admin → Projects**, the editor toolbar provides import, templates, bulk upload, undo and redo. The pencil beside an archive entry edits metadata without navigating away. Changes to a published entry through Quick edit take effect on save.

## From a brief to a draft

Create a new project, open **Import from ChatGPT**, paste a JSON object, review the preview and select **Apply to editor**. Fenced JSON works too. Add the gallery, assign each inspiration an image, review the publishing switch and save. Paste only the fields you want to change.

```json
{
  "title": "Nar",
  "slug": "turkiye-nar",
  "team": "Türkiye",
  "country": "Türkiye",
  "kind": "National",
  "brand": "adidas",
  "year": "2026",
  "designDate": "2026-12",
  "status": "Concept",
  "designCount": 1,
  "description": "Fine layers of jacquard soften the pomegranate red of the Türkiye shirt.",
  "palette": {
    "primary": "#781B31",
    "secondary": "#F4EDE4",
    "additional": ["#B14751"]
  },
  "inspiration": [
    {
      "heading": "Güllaç",
      "description": "Thin sheets soften in milk beneath a scattering of pomegranate seeds."
    }
  ]
}
```

- Use Club or National for kind. Choose Concept, Commissioned or Produced for status. Year has four digits. The original design date accepts YYYY, YYYY-MM or YYYY-MM-DD.
- Separate brands with ×. The first is primary. The editor accepts up to five collaborators and six additional colours.
- Optional instagramUrl accepts an HTTPS Instagram post, reel or share URL. An optional kitCollection object requires a valid collection id, title and role. Use the collection picker when the ID is unknown.
- Inspiration entries append to the existing story. Images are selected in the editor. Existing project URLs are locked. Unsupported fields, including publication flags, schedules, media paths and revisions, are rejected. The parser runs in the browser with no AI API call.

## Working through a collection

1. Choose Bulk upload and drop folders, choose a parent directory, or select a group of images for a single draft. Each folder directly containing images becomes one draft. Up to 50 folders are accepted in one queue.
2. Check the common team, country, brand, type and year. Override individual folders as needed. Inspect the generated URLs and cover order. Supported files are JPG, PNG and WebP, up to 12 MB each and 30 images per project. Numeric filenames sort naturally, including 1, 2, 10. Existing galleries retain their current order.
3. Select Create drafts. Uploads use the existing optimization and transfer flow. Completed drafts remain if processing stops. Retry from the same dialog to reuse confirmed files. After a connection failure, verify the archive before retrying. A partially uploaded folder can leave unattached media. The queue and selected files do not survive closing the dialog or reloading.
4. Filter the archive to drafts and open one. Save & next draft follows the visible order, wraps to the start and skips scheduled or published entries. It appears when another draft is available. The current project's publishing controls still apply.

## Recovery and scope

The active section, project ID, filters, search, sort, editor panels and scroll positions use per-account session storage. Reload fetches the current server project. The existing local draft recovery prompt handles unsaved edits. Personal templates stay in this browser under the admin identity and reuse metadata only. Remove them on shared devices.

Undo and redo cover up to 40 unsaved editing steps. Saving or switching projects starts a new history. Undo quick edit separately reverses the latest quick change with a revision check. It does not remove uploaded files or undo a publication or deletion.

The release reuses the existing project endpoints and storage schema. No data migration or new environment variables are required.

## Verification

Run npm test and npm run build. The CI smoke suite runs with a temporary local database and a separate Chromium installation. It covers tab and project restoration, safe JSON import, undo and redo, presets, a quick edit and reversal, and mobile upload preview. Keep test writes on isolated fixtures.
