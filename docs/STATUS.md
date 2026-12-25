# Status

## Coding agent setup

- Added the project Codex permission profile and Playwright MCP server in `.codex/config.toml`.
- Added project command rules for `uv` and `npm` in `.codex/rules/default.rules`.
- Moved the Accountable brand guidance into `.agents/skills/brand/SKILL.md` and removed the old `docs/BRAND.md`.
- Installed the `frontend-design` skill in `.agents/skills/frontend-design/` and recorded it in `skills-lock.json`.
- Updated `AGENTS.md` to point to the brand skill.

Restart Codex to load the project config and skills, then use `/mcp` and `/skills` to confirm they are available.

Course checklist audit: the repository files match the Week 1 Day 2 Codex setup. The `brand` and `frontend-design` skills are present, `.codex/config.toml` contains the permission profile and Playwright MCP server, command rules allow `uv` and `npm`, and `docs/BRAND.md` is removed. Runtime `/mcp` and `/skills` output still needs checking in a restarted Codex session.

## Product

Implemented the Accountable MVP across the React/Vite frontend and FastAPI/SQLite backend. The app includes the dashboard, organization/contact/deal tables and detail pages, activity timelines, follow-ups, and the six-stage pipeline. Key decisions and implementation details are recorded in `docs/spec.md` and `docs/plan.md`.

- Updated the dashboard toward the `03-focus` mockup: navigation, focus summary, stage bars, won-deal bars, follow-up and activity sections, and pipeline heading. Playwright screenshots are saved in `artifacts/mockup-03-focus.png`, `artifacts/dashboard-before.png`, and `artifacts/dashboard-after.png`.

### Local setup and commands

Prerequisites: Node.js 24 or later, Python 3.12, `uv`, and Google Chrome for end-to-end tests. From the repository root, install dependencies once with `npm install` and `uv sync`.

- `npm run dev` starts the API at `http://127.0.0.1:8766` and the frontend at `http://127.0.0.1:5173`.
- `npm test` runs Vitest, pytest, and the Playwright suite. Playwright starts the app with a separate test database.
- `npm run build` builds the frontend.
- `npm run seed` replaces the local database contents with the sample dataset. This removes existing local CRM records.

The local database defaults to `data/accountable.db`. Set `ACCOUNTABLE_DB_PATH` to use a different path. Tests use temporary or dedicated databases and do not touch the default local database.

### Verification

- `npm run check` runs the full test suite; `npm run check:quick` runs frontend unit and backend tests without Playwright.
- Playwright dashboard assertions now match the current `Sales overview` heading, `Follow-ups to make` panel, and pipeline preview. All 9 end-to-end scenarios passed using the project-local `uv` executable and Python cache directories.
- `npm test` includes the Vitest, pytest, and Playwright suites in a failure-propagating sequence. In the current environment, Vitest passed (12 tests), but pytest could not start because `uv` is unavailable; therefore the complete command returned nonzero and Playwright was not reached. Install/provision the documented Python 3.12 `uv` environment before treating the full suite as verified.

- Frontend: 12 Vitest tests passed.
- Backend: 10 pytest tests passed.
- Playwright: all 9 scenarios passed, covering seeded dashboard, organization and contact CRUD, linked details, activity logging, follow-up completion, deal stage changes, pipeline order, and refresh persistence.
- Manual browser walkthrough: dashboard, organization/contact/deal tables, organization/contact/deal details, activity modal, and pipeline were inspected at 1366 by 768 in Chrome. A favicon 404 and garbled UI symbols were fixed; the inspected pages then had no console errors.
- `npm run build` passed. Vite reports a bundle size advisory for the Recharts-heavy frontend chunk.

Backend pytest emits deprecation warnings from the current FastAPI startup hook and `datetime.utcnow()` calls; behavior is passing, but those warnings should be cleaned up in a follow-up maintenance pass.

## Ideas for later

- Show Won and Lost deal details in the dashboard pipeline.
- Make the purpose and actions in the “Follow-ups to make” column clearer.
