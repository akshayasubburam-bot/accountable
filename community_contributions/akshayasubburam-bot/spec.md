# Accountable MVP specification

## Concerns to resolve

- The first user is described as a salesperson, but no business type, sales process, or specific daily workflow is named. The implementation assumes a solo salesperson at a small business.
- The sales process does not provide evidence for stage probabilities. Initial defaults are New 20%, Qualified 40%, Proposal 60%, Negotiation 80%, Won 100%, Lost 0%; keep them in one backend constant so they are easy to revise.
- To protect linked history, deletion is restricted when a record has dependent contacts, deals, or activities. The UI explains what must be moved or deleted first. Deleting an activity removes its follow-up; deleting a deal removes its stage history. Deleting an unlinked record asks for confirmation.
- Use installed Google Chrome for the end-to-end walkthrough. Provide keyboard controls to change a deal's stage and move it up/down within its stage.
- Use the named brand fonts when installed, with local system fallbacks. Do not fetch fonts from the network at runtime, so ordinary use remains offline.
- Won deals without an actual close date receive today's local date when moved to Won. Dashboard month totals use that date.

## Product summary

Accountable is a local, single-user sales CRM for a salesperson at a small business. The MVP gives the user one place to manage organizations, contacts, deals, sales pipeline, activities, and follow-ups. It runs on the user's computer, stores changes between sessions, and starts with realistic sample data.

## Users and use cases

### Primary user

One salesperson using a laptop or desktop computer. They need to:

1. Review sales performance, open pipeline, recent activity, and due follow-ups.
2. Find and maintain organizations, contacts, and deals.
3. Move deals through a fixed sales process and see the impact on forecasts.
4. Record calls, emails, and notes, and set follow-ups tied to a contact or deal.

No multi-user collaboration, permissions, or audit attribution is required in this release.

## Scope

### Included

- Dashboard with sales and follow-up summaries and visualizations.
- Organization, contact, deal, and activity records.
- Searchable, sortable organization, contact, and deal tables with create, edit, and delete actions.
- Contact status filtering and record detail pages with linked records and timelines.
- Pipeline board with six fixed stages, drag-and-drop ordering, stage movement, and stage-based probability defaults.
- Follow-up completion and upcoming/overdue states.
- Persistent local data, sample data on first run, and a documented reset command.
- Light mode and laptop/desktop layouts.

### Excluded

Authentication, multiple users, remote hosting, mobile-specific layouts, dark mode, AI, email/calendar/phone integrations, non-USD currencies, reports beyond the dashboard, tags, custom fields, editable stages, and data import/export.

## Information architecture and design

Use a persistent left navigation rail with the Accountable name/mark and links to Dashboard, Organizations, Contacts, Deals, and Pipeline. The selected destination is clear. Place the page title and primary action in the main content area. On desktop, use a compact rail and a broad content canvas; at narrower laptop widths allow the rail to collapse and tables to scroll horizontally without hiding actions. Phone-specific layouts are out of scope.

Use the brand skill in `.agents/skills/brand/SKILL.md`:

- Instrument Sans for headings and body text, Instrument Serif sparingly for an accent, and JetBrains Mono for figures and identifiers.
- Light page background `#F0F4F5`, white rounded panels without outlines, and Midnight `#073B4C` for readable ink.
- Sea Green `#06D6A0`, Marigold `#FFC145`, and Coral `#F78C6B` distinguish three adjacent series or pipeline stages. Use Cerulean `#118AB2` and Raspberry `#EF476F` for additional series and alerts. Ensure readable contrast by darkening bright colors for small text on light surfaces.
- Use color with labels/icons so status and stage are not conveyed by color alone. Keep the visual hierarchy calm and professional; avoid one-edge panel borders and excessive gradients.
- Always show currency with its symbol/code. Use plain business English and concise labels.

Shared interaction and presentation requirements:

- Provide clear loading, empty, error, and success states. Empty lists should offer the relevant add action; empty charts should explain that data is needed.
- Forms label every field, show validation beside the relevant field, preserve entered values after validation errors, and identify required fields.
- Destructive actions use a confirmation dialog that states the record being deleted and the effect on linked records.
- Support keyboard focus visibility and accessible names for controls. Provide a non-drag way to change a deal's stage/order if practical, or document the accessibility limitation for review.
- Dates use the user's local date for due/overdue comparisons; display dates consistently. Values are USD and probabilities are percentages.

## Functional requirements

### Navigation and shared tables

- The five sections are directly reachable from the navigation.
- Organizations, Contacts, and Deals each have a table with text search, sortable columns, an add action, and row-level edit and delete actions.
- Search filters the displayed records as the user types and is case-insensitive across the main identifying fields. Search and sort can be used together.
- Sortable headings show the active direction and can toggle ascending/descending. Use stable tie-breaking so rows do not jump unpredictably.
- Tables show a useful empty state when no records match.
- Successful create/edit/delete actions update the visible data without requiring a reload and remain persisted after refresh/restart.

### Dashboard

Show:

- Won deal count and won revenue by month.
- Total value and weighted expected revenue of open deals. Weighted expected revenue is the sum of each open deal's value multiplied by its close probability.
- A funnel showing deal value by stage.
- Recent activities, including automatic deal-stage changes.
- Upcoming and overdue follow-ups, with an action to mark each done.
- At least one line chart, one bar chart, and one visual representation of the pipeline. Use realistic sample data to make each visualization meaningful on first run.

Dashboard figures must be derived from current records and refresh after relevant changes. Won and Lost deals are excluded from open-pipeline totals. Won revenue is grouped by actual close date; clarify and consistently apply a documented rule if a won deal lacks that date.

### Organizations

- List organizations with name, website, industry, and concise notes/status information as space allows.
- Create, view, edit, and delete organizations.
- Detail view shows organization information, its contacts, and its deals, with links to each related detail page.
- Organization name is required. Website, industry, and notes are optional.

### Contacts

- List contacts with name, email, phone, job title, organization, and status.
- Filter by Lead, Qualified, and Customer; allow returning to all statuses.
- Create, view, edit, and delete contacts.
- Contact detail shows contact information, organization, related deals, and an activity timeline newest first.
- A lead is represented by Contact status `Lead`; there is no separate Lead entity.
- Contact name is required. Email, phone, title, and organization are optional unless implementation discovers a clear validation need; do not require an organization for a person who is not yet associated with one.

### Deals

- List deals with name, organization, main contact, stage, USD value, probability, expected/actual close date, and late status.
- Create, view, edit, and delete deals.
- Deal detail shows all deal fields, related organization/contact, and timeline newest first.
- A deal is late when it is still open (not Won or Lost) and its expected close date is before the current local date. Make late status clear in both table and pipeline card, with text/icon as well as color.
- Deal name, organization, value, stage, and expected close date are required. Main contact can be empty. Validate values as non-negative and probability from 0% through 100%.
- Stages in order: New, Qualified, Proposal, Negotiation, Won, Lost. Won and Lost are terminal for open-pipeline totals but can be changed through the normal edit flow if corrected.
- Moving a deal to a different stage sets the probability to that stage's configured default, even if manually customized previously. Editing probability manually keeps the entered value until the next stage change.
- On stage change, create a timestamped system timeline entry such as “Moved from Proposal to Negotiation”. Include transitions to Won and Lost in recent activity.

### Pipeline

- Display one column per stage in the specified order, with open deals as cards. Won and Lost remain available in their columns for history but are not included in open totals.
- Each card shows deal name, organization, value, probability, expected close date, and a late marker when applicable.
- Show total value and weighted expected revenue for open deals across the board and per open stage. Update totals immediately after a move or edit.
- Dragging a card between columns changes its stage and sets the new stage probability. Dragging within a column changes and persists its position. Dropping at different locations must result in a stable order after refresh.
- Adding a deal from a column initializes it in that column's stage and default probability.
- Provide an alternative stage-change control on the deal/card for users who cannot drag.

### Activities and follow-ups

- An activity is a Note, Call, or Email with a description, event timestamp, and a link to exactly one contact or deal.
- Users can add activities from a contact or deal, then edit or delete them. Activity changes update the associated timeline and dashboard recent activity.
- An activity may have a follow-up date. It is upcoming when its date is today or later, overdue when before today, and complete when marked done. A completed item is not shown in active upcoming/overdue follow-ups.
- A follow-up can be marked done from the dashboard or the associated record view.
- Timelines show activities and automatic stage-change entries newest first, with readable dates and type labels.

### Deletion and relationships

- Always ask for confirmation and state the consequences before deletion.
- Deleting an organization must explain what happens to its contacts and deals; deleting a contact must explain what happens to its deals and activities; deleting a deal must explain what happens to its activities. Choose a consistent cascade/restrict policy before implementation and enforce it in the UI and data layer. Never leave dangling references.
- Activity deletion removes its follow-up as part of the activity.

### Sample data and persistence

- On a new local database, seed organizations from several industries, contacts across all statuses, deals across all stages, closed deals from prior months, future deals, late deals, and activities with upcoming and overdue follow-ups.
- Sample data should be coherent: linked records refer to existing organizations/contacts, and dates and statuses support dashboard views.
- Store data in the local SQLite database described in `docs/TECH_STACK.md`. Changes survive browser refresh and app restart.
- `npm run seed` resets data to the sample dataset. Explain that this replaces current local data before running it, or otherwise make destructive reset explicit.
- The app's documented run command works on Mac, Linux, and Windows. After setup, ordinary CRM use does not require an internet connection. Bundle required fonts or provide system fallbacks.

## Data model

| Entity | Required fields | Optional fields / relationships |
|---|---|---|
| Organization | id, name | website, industry, notes; has contacts and deals |
| Contact | id, name, status | email, phone, job title, organization; has deals and activities |
| Deal | id, name, organization, stage, value_usd, probability, expected_close_date | main contact, actual close date; ordered within stage; has activities |
| Activity | id, type, description, occurred_at, exactly one target | follow_up_date, done state; target is a contact or deal |
| Deal stage event | id, deal, from stage, to stage, occurred_at | System-generated for each stage change; appears in timeline/recent activity |

Use stable IDs and explicit relationship rules. Keep stage probabilities centrally configured. Persist pipeline order per stage. Store money as an exact decimal representation (not binary floating-point) and use a consistent UTC/local-time conversion strategy for timestamps and local calendar dates.

## Acceptance criteria

1. A non-technical user can follow the documented setup and start command, open the app, and land on a populated dashboard without internet access after dependencies/fonts are available locally.
2. Organizations, contacts, and deals can be created, searched, sorted, edited, and deleted with confirmation. Changes persist through refresh and restart; reset restores sample data.
3. Contact status filters work, and all detail pages show correct related records. Timelines are newest first.
4. A deal moved between stages receives the target stage's default probability and a timeline/recent-activity entry. A manually edited probability persists until another stage change.
5. Pipeline ordering can be changed within and across columns, remains stable after refresh, and totals/weighted revenue respond immediately. Deals added from a column start in that stage.
6. Late deals are clearly marked in table and card views. Won/Lost deals do not inflate open pipeline totals.
7. Activities and follow-ups appear on the correct timeline and dashboard. Upcoming, overdue, and done states follow the local date and completion state.
8. Dashboard numbers match the underlying records, including month grouping and weighted revenue, and update after a deal is won or a follow-up is added/completed.
9. Every screen follows the brand, works at laptop/desktop widths, and has sensible loading, empty, validation, and error states.
10. Before release, walk through every section and action in a real browser, inspect each screen visually, and resolve browser console errors. Automated tests are required but do not replace this walkthrough.

## Technical boundaries

Follow `docs/TECH_STACK.md`: React/TypeScript/Vite frontend in `frontend/`; FastAPI/Python 3.12 backend in `backend/`; JSON API; SQLite persistence using SQLAlchemy Core without raw SQL; npm workspace scripts; Vitest, pytest, and Playwright Test coverage. Use mature table, chart, and drag-and-drop libraries rather than custom implementations. Tests use a separate database and must not mutate a user's local data.

## Later work

Sign-in, shared/team data, attribution of who changed records, remote access/deployment, and broader ERP functionality belong to later intents.
