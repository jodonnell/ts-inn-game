# AGENTS.md

## Repository expectations

- Run `npm run prettier; npm run lint; npm run test` after every change.
  - Between those full runs, for a quick answer while red or green, run only the
    tests a change affects: `npm run test:changed` (those that import what is
    changed and not yet committed) or `npm run test:related -- src/sim/jobs.ts`
    (those that import these files).
- Please be considerate that I need to review the PRs after you finish a turn.  A PR should be atomic.
- You should always implement code using strict TDD (Kent Beck):
  - For every behavior change or new production code, add a minimal test first.
  - Run tests immediately after adding the test and confirm the failure is expected.
  - Only then add the minimal production code to pass the test.
  - Re-run the full test suite after each green step.
  - Do not introduce new files or production code without a failing test unless I explicitly approve.
  - If you deviate from strict TDD (write production code before a failing test + test run), stop and ask for approval before continuing.
  - Exception: trivial config-only or script-only changes that do not alter runtime application behavior do not require a failing test first.
