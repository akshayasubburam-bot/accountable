# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date.
4. Update `docs/STATUS.md` with the exact final check result and remaining blockers. Don't call a fix complete based on intermediate output when the full run hasn't exited successfully.
5. Improve this file based on what this run taught us. Keep this as the last step.
