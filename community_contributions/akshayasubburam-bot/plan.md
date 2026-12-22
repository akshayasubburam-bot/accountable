# Accountable MVP implementation plan

## Files that change

- `package.json`, `package-lock.json`, and `frontend/package.json` — workspace scripts and frontend dependencies for React, routing, forms, tables, charts, drag-and-drop, and Vitest.
- `pyproject.toml`, `uv.lock` — FastAPI, SQLAlchemy Core, SQLite support, and pytest dependencies.
- `backend/` — application entry point, configuration, database setup, schema/migrations or initialization, seed data, API routes, validation, and pytest suites.
- `frontend/` — Vite entry point, app shell/navigation, shared components, page views, forms, API client/types, formatting and calculation helpers, and Vitest suites.
- `e2e/` — Playwright Test configuration, isolated test database setup, and end-to-end scenarios.
- `docs/STATUS.md` — setup/run instructions, reset guidance, and progress as phases complete.
- `docs/plan.md` — mark phases complete and record material implementation decisions as the work proceeds.
- `docs/intent.md`, `docs/spec.md`, and `.agents/skills/brand/SKILL.md` — reference requirements; only change if a product decision is agreed and the relevant source document needs to reflect it.
- `.gitignore` — ignore the local SQLite database, test artifacts, and generated files if not already covered.

## Order of work

### Phase 1: Resolve design and data decisions

**Complete.** The chosen defaults are New 20%, Qualified 40%, Proposal 60%, Negotiation 80%, Won 100%, and Lost 0%. Linked organizations, contacts, and deals are restricted from deletion until dependents are moved or removed; deleting an activity removes its follow-up, and deleting a deal removes its stage events. A won deal without an actual close date uses the local date when it enters Won. Google Chrome is the supported walkthrough browser, pipeline stage selection and up/down buttons provide keyboard alternatives, and the named fonts use local system fallbacks so the app works offline.

1. Agree the default close probability for each of the six stages.
2. Choose explicit deletion behavior for organization, contact, deal, and activity relationships, then make confirmation copy match it.
3. Decide the rule for won deals with no actual close date, the supported browser for the manual walkthrough, and the accessible non-drag pipeline controls.
4. Confirm font packaging versus system fallbacks for offline use. Keep decisions in the spec before implementation.

### Phase 2: Establish the project skeleton and local run path

**Complete.** Root npm scripts coordinate Vite, FastAPI, Vitest, pytest, Playwright, build, and sample reset. The Vite proxy forwards `/api` to FastAPI. `uv run` must be available on `PATH` for the documented scripts.

1. Create root npm workspace scripts and the React/Vite frontend shell.
2. Create the Python/FastAPI backend environment and a health endpoint.
3. Make `npm run dev` start both services consistently on Mac, Linux, and Windows.
4. Add basic frontend and backend test configuration and document startup in `docs/STATUS.md`.

### Phase 3: Data model, persistence, and sample data

**Complete.** SQLite uses SQLAlchemy Core tables and restrictive foreign keys, `Numeric(12, 2)` money, explicit dates/timestamps, per-stage positions, seeded records, and an environment-selected database path. Pytest fixtures use a temporary database; Playwright gets its own process-specific database and resets it before every scenario.

1. Define SQLite tables and relationship constraints for organizations, contacts, deals, activities, and deal-stage events.
2. Implement database initialization, exact money handling, timestamp/date handling, and stable pipeline ordering.
3. Add coherent sample data covering each status/stage and upcoming, overdue, historical, and future dates.
4. Implement `npm run seed` with clear reset behavior and an isolated database configuration for tests.

### Phase 4: Backend API and unit tests

**Complete for the MVP routes.** CRUD, filters, timelines, stage changes, order, follow-up completion, and dashboard aggregates are implemented. The API tests cover validation, relations, reset, deletion, probability transitions, persistence, and calculated responses.

1. Implement validated CRUD endpoints for organizations, contacts, deals, and activities.
2. Add filtering/search/sort query support where useful, related-record endpoints, and timeline responses.
3. Implement stage changes, probability defaults, stage events, pipeline ordering, follow-up completion, and deletion policy.
4. Add dashboard aggregation endpoints for monthly won revenue, open totals, weighted expected revenue, stage funnel, recent activity, and follow-ups.
5. Cover routes, validation, persistence, relationships, and calculations with pytest before connecting the full UI.

### Phase 5: Frontend shell and record management

**Complete for the MVP views.** The responsive branded shell, tables, search and sort, status filtering, edit/create dialogs, detail views, related records, and timelines are implemented. Vitest covers record helpers, calculations, formatting, and API success/error responses.

1. Build the branded navigation shell, responsive laptop/desktop layout, shared feedback states, and accessible controls.
2. Implement organization, contact, and deal tables with search, stable sorting, contact status filter, and create/edit/delete flows.
3. Implement organization, contact, and deal detail views with linked records and newest-first timelines.
4. Add Vitest coverage for form validation, table behavior, formatting, API error handling, and relationship rendering.

### Phase 6: Activities, pipeline, and dashboard

**Complete for the MVP.** Activities and follow-ups can be managed from timelines and dashboard; the six-stage board supports drag and keyboard controls, stage changes, ordering, and live totals. Dashboard charts use backend aggregates.

1. Add activity forms and editing/deletion on contact/deal pages, plus follow-up completion controls.
2. Build the six-stage pipeline with drag reorder, keyboard/accessibility alternative, add-in-stage behavior, late markers, and live totals.
3. Build dashboard metrics, monthly charts, stage funnel/visual, recent activity, and upcoming/overdue follow-ups using backend data.
4. Add Vitest coverage for stage movement, probability rules, chart data transforms, totals, and follow-up state transitions.

### Phase 7: End-to-end proof and refinement

**Complete.** Nine Chrome Playwright scenarios cover dashboard, record management, activity logging, follow-ups, stage and order changes, and persistence. The manual walkthrough inspected the dashboard, organization/contact/deal tables, organization and contact detail pages, and pipeline at 1366×768. It found and fixed a missing favicon request and garbled UI symbols; the inspected pages then had no browser console errors.

1. Add Playwright setup that launches the application and uses a separate seeded test database.
2. Run the complete user workflow in a real browser at supported laptop widths; inspect all screens and resolve console errors.
3. Check offline behavior after local setup, reset behavior, and persistence across browser refresh and app restart.
4. Run the full unit and end-to-end suite, then update `docs/STATUS.md` with verified commands and known limits.

## Risks

- **Unresolved product rules:** stage probabilities, deletion cascades, and missing close dates can change data behavior and test expectations. Resolve in Phase 1.
- **Forecast accuracy:** month boundaries, time zones, rounding, manual probability overrides, and Won/Lost inclusion must be consistent across API, UI, and tests.
- **Pipeline ordering:** drag-and-drop across and within columns can create unstable ordering or racey totals. Persist a deterministic order and test refresh behavior.
- **Relationship deletion:** cascading removal can unexpectedly erase history; restrictive deletion can block common cleanup. Choose and explain one policy before coding.
- **Offline use:** remote fonts or browser-loaded dependencies would violate the offline requirement after setup. Bundle assets or provide reliable local fallbacks.
- **Cross-platform startup:** coordinating Node and Python processes can differ by shell and OS. Verify the single documented startup command on Windows, macOS, and Linux.
- **Test data isolation:** a test or seed command must never overwrite the user's local database. Use explicit test database configuration and verify it in E2E setup.
- **Dashboard/data drift:** duplicating calculations in the frontend and backend can produce mismatched figures. Keep business calculations in one authoritative layer and test displayed results against fixtures.
- **Visual density:** the dashboard and six-column pipeline must stay readable at laptop widths. Validate real browser screenshots and allow horizontal board scrolling where needed.

## Proof

### Frontend unit tests (Vitest)

- Form required fields, optional contact organization, value/probability bounds, and field-level error rendering.
- Search behavior across identifying fields, case-insensitivity, combined filtering, stable sort direction, and empty results.
- Currency, percentage, stage/status labels, local-date overdue logic, and won-revenue month grouping.
- Weighted expected revenue, open-pipeline totals, stage totals, and exclusion of Won/Lost records.
- Stage change updates probability to the configured default; manual probability stays until a later stage change.
- Pipeline order calculations for moving a card between and within stages.
- Activity and timeline ordering, follow-up upcoming/overdue/done states, and dashboard chart data transformations.
- API loading, success, validation failure, and server error states.

### Backend unit/API tests (pytest)

- Database initialization, sample seeding, reset behavior, and test database isolation.
- CRUD validation and persistence for each record type, including relationships and unique/stable IDs.
- Search/filter/sort query behavior and related-record/timeline responses.
- Deletion policy for organizations, contacts, deals, and activities; no dangling references.
- Deal stage transition events, default probability rules, and persisted pipeline ordering.
- Exact monetary calculations, weighted expected revenue, late-deal rules, monthly won totals, and missing-close-date handling.
- Follow-up due/completion behavior and dashboard aggregate responses.

### End-to-end tests (Playwright Test with installed Google Chrome)

- Start the app from the test harness and verify the seeded dashboard, charts, pipeline summary, recent activity, and follow-ups.
- Create, search, sort, edit, and confirm deletion for organizations, contacts, and deals; verify linked detail pages and contact status filtering.
- Add activities and follow-ups from a contact/deal, see them in timelines and dashboard, and mark follow-ups done.
- Move a deal between stages and within a stage; verify probability, stage event, totals, card order, and order after refresh.
- Add a deal from a pipeline column, verify its stage/default probability, and verify late-deal markers.
- Mark a deal Won and verify dashboard revenue and open-pipeline totals update correctly.
- Verify data survives browser refresh and app restart; verify reset restores sample data without test runs touching the user's database.
- Check keyboard navigation and non-drag stage controls, responsive laptop widths, and absence of browser console errors.

### Manual browser walkthrough

Use a realistic salesperson workflow through every section and action, inspect each screen visually against the brand skill and spec, and resolve all browser console errors. Passing automated tests alone does not satisfy the release criterion.
