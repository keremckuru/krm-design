# Growth & Social · v1.6.0

This is an admin release. Public pages, the contact form, analytics ingestion and visitor tracking are unchanged.

## Admin → Analytics

Select 7, 30 or 90 days. The weekly report copies the selected seven UTC days including today. Team and primary-brand rankings use currently published project metadata. Trending projects show the biggest absolute increases over the preceding window. Check recorded-day coverage before interpreting differences. There is no previous 90-day window within retention.

The map uses existing country totals and the site's own geography. Colour intensity reflects views. Select a country to see its share of known-country views. Use the selector for territories without geometry.

Portfolio, services and contact numbers are independent page views. Website inquiries are non-trashed, non-manual submissions created during the selected period. Started or completed counts their current status. These are not linked sessions or a conversion rate. Anonymous measurements can be missing, including very short views and blocked requests. The direct Instagram and LinkedIn numbers only count referrals to Contact, not referrals to other pages that may later result in an inquiry.

## Admin → Instagram Studio

Select a project. Review the generated two-line heading, edit the story, add an emoji, set location, record one music selection and two alternatives, choose tags and reorder the carousel. Copy the caption or slide sequence. One plan is saved per project. Change the state and date to place it on the calendar. Marking a post as posted records your own action. It does not publish to Instagram, change the gallery or edit public links.

The **Your club, next season** preset prepares an editable Instagram caption and a bio link to the existing form. Use a production example with permission. The draft is private until you choose to use it externally. Only share links whose campaign slug is safe to disclose.

Tagged URLs identify a destination and placement. The existing site does not ingest UTM identifiers. Record taps manually from Instagram Insights. For confirmed sources, select the project under **Inbox → Instagram campaign** and save the job. Attributed jobs include manually entered briefs but exclude trash. The counts are lifetime totals by project. They do not claim automatic click attribution.

## First campaign experiment

1. Record the seven-day admin summary and current Instagram link taps.
2. Use one actual kit project to show concept, textile detail, front/back and finished product. End with one invitation to submit a brief.
3. Point the bio and Story link directly to the contact page. Use distinct placement labels and note each placement's taps separately.
4. After another seven days compare contact views, website inquiries and confirmed starts. Small changes in sparse data are not proof of causality.

No new database tables or environment variables are required. Private plans are revision checked and stored under the studioSocial prefix in meta. A portfolio export does not include these records.
