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

Added `docs/spec.md` with the MVP requirements, user flows, data model, brand-led visual direction, technical boundaries, and acceptance criteria. The spec lists unresolved decisions at the top, including stage probability defaults and linked-record deletion behavior.

Added three standalone dashboard and pipeline concepts in `docs/mockups/`, each with a full-page Playwright screenshot. The concepts explore a sidebar with a pipeline donut, a wide momentum-led dashboard, and a compact six-column pipeline layout.

Added `docs/plan.md` with phased implementation order, affected file areas, risks, and frontend/backend unit plus Playwright end-to-end proof. No application code has been started.

The application has not yet been started. No CRM functionality has been implemented.
