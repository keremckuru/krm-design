# Project ZIP import

Open **Admin → Projects → Import from ChatGPT** in a new project or a draft.
Choose or drop one ZIP, check the image next to each heading and review the metadata.
**Apply to editor** uploads the WebP images via the existing transfer service and
applies the editor changes together. Add your gallery, review publishing settings
and save separately. Undo reverts the editor change, not the uploads.

The files can be at the archive root or in one common folder.

- `project.json` uses the [same fields as pasted JSON](RELEASE-v1.3.0.md).
- Include one `inspiration-01.png`, `inspiration-02.jpg`, etc. per inspiration,
  in array order. The two-digit index is required. PNG, JPEG and WebP are supported.
  Gallery and render views are never inferred from these images.
- Optional `instagram.txt` stays in the dialog. Copy caption uses the text before
  the first line starting with three or more box-drawing dashes (─). Put music,
  location and name suggestions below that line. No post is sent.
- Optional `inspiration-01-prompt.txt` and other numbered prompt notes are ignored.

Use an unencrypted, single-disk ZIP32 (stored or deflated), at most 48 MiB compressed
and expanded, 64 entries, 12 MiB per image, 40 MP per source image. No other assets.
The existing 20-block limit includes earlier blocks. Existing project URLs stay fixed.
Remove a package to start over. If a transfer fails, retry in the same dialog to
reuse confirmed transfers. Closing or abandoning edits may leave unattached media.
