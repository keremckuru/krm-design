# Business Studio · v1.5.0

Open **Admin → Inbox**. The sidebar shows the unread count and the overview links to due dates and follow-ups. Refresh fetches the latest records. All changes stay in the admin workspace unless you explicitly copy text into a message or publish a project.

## Inbox and clients

- Website inquiries arrive unread. Opening an inquiry marks it read. Mark it unread again to return to it later.
- Search names, email addresses, companies, briefs, team names and notes. Filter by New, Contacted, Negotiating, In progress, Completed or Declined.
- Use **Add job** for work received outside the website. Clients groups jobs by email address without regard to letter case. A client can have multiple jobs and currencies.
- Changes to notes, prices and dates require **Save job**. A stale revision is rejected. Copy pending changes before refreshing. Private notes and reply drafts are never written to browser storage by Business Studio.
- Archive removes an item from the active queue. Trash can be restored. Permanent deletion in Trash requires confirmation and removes the inquiry including its financial records.
- **Start project draft** opens an unpublished commission in Projects using only the entered project title, team and design count. Check country, category, brand and artwork before saving. A new draft in progress must be saved or discarded first.

## Quotes

Enter quantity, unit price, extras, discount and the cumulative amount actually received. Input accepts a comma or decimal point and up to two decimals without thousands separators. The calculator works in minor units. The suggested 50% initial payment follows the existing studio terms, rounded up to the nearest cent. Balance equals the total less actual receipts. No payments are initiated.

Totals are grouped separately in EUR, USD, TRY and GBP. Archived jobs are included. Declined and trashed jobs are excluded. Quoted amounts include unaccepted proposals. There is no exchange rate conversion. Clear receipts before correcting an incorrectly recorded currency.

Select Turkish or English reply templates for a brief, quote, follow-up or decline. Copy or open a draft in the mail app and review before sending. Edits to the reply text are temporary and expire when the dialog closes or a job is saved.

## Calendar

Set a confirmed delivery date and an optional reminder. The original requested deadline stays visible as supplied. Dates use Europe/Istanbul. Active inbox items appear on the calendar. Completed, declined, archived and trashed items are excluded. The agenda highlights due and overdue entries in the panel only. No email, OS notification or external calendar entry is created.

## Operations

The authenticated /api/admin/business routes page through existing inquiries, including records beyond the first 200. Admin fields live under studio in the existing inquiry JSON. The original submission fingerprint remains unchanged. Public submissions cannot set studio fields. No migration or credentials are required. The portfolio archive export is not a backup of client records.
