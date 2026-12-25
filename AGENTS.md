# Accountable

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `.agents/skills/brand/SKILL.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Verification

- Run `npm test` from the repository root to run all frontend unit tests, backend pytest tests, and Playwright end-to-end tests.
- Keep the suites chained with failure propagation: `npm test` must exit nonzero if any suite fails, and must not mask a failed suite with `|| true` or equivalent.
- The backend and end-to-end suites require the project Python environment from `uv sync` (Python 3.12); Playwright also requires Google Chrome.
