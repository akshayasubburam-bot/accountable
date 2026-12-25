# Accountable

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/STANDARDS.md`: the standards to follow
- `docs/TECH_STACK.md`: the stack
- `.agents/skills/brand/SKILL.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run `npm run check` from the project root before calling any work finished, and fix failures until it passes. `npm run check:quick` runs the same checks without end-to-end or speed tests. Use `npm run format` to fix frontend and backend formatting.

The full check runs Prettier, ESLint, Ruff formatting and lint, TypeScript, ty, Gitleaks, and `npm test`. Unit test coverage must be at least 70%. It uses the test runner's temporary databases and chooses the number of end-to-end workers from the machine's cores and memory. `ACCOUNTABLE_TEST_WORKERS=2 npm run check` sets the end-to-end worker count by hand.

Pytest and Playwright refuse to start on their own, because `npm test` is what sets up those databases.
