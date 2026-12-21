# AGENTS.md

## Repository expectations

- While working, run only the tests a change affects: `npm run test:changed` (those that import what is
  changed and not yet committed) or `npm run test:related -- src/sim/jobs.ts` (those that import these
  files). For browser tests, run only the specs that cover what changed: `npx playwright test e2e/lobby.spec.ts`.
- Before each commit, run `npm run prettier; npm run lint; npm run typecheck; npm run test`, and make them pass.
- Run the whole browser suite, `npm run test:e2e`, once before merging into `main` and before a deploy, not for
  every commit. It takes 5 to 10 minutes and fails for time when other worktrees run tests too; a spec that
  fails only then is rerun alone before it counts as broken.
- Please be considerate that I need to review the PRs after you finish a turn. A PR should be atomic.
- You should always implement code using strict TDD (Kent Beck):
  - For every behavior change or new production code, add a minimal test first.
  - Run tests immediately after adding the test and confirm the failure is expected.
  - Only then add the minimal production code to pass the test.
  - Re-run the affected tests after each green step, and the full unit suite before committing.
  - Do not introduce new files or production code without a failing test unless I explicitly approve.
  - If you deviate from strict TDD (write production code before a failing test + test run), stop and ask for approval before continuing.
  - Exception: trivial config-only or script-only changes that do not alter runtime application behavior do not require a failing test first.

## Writing tests

The inn keeps growing, so tests should keep passing when rooms move or are added, and fail only when a rule breaks.

- Test what happens, not the numbers it happens at. "The guest reaches room 2 and stays" survives a new floor
  plan; "the guest is at (12800, 41600) at step 412" does not.
- When a test needs a place or a time, work it out from the world or `CONFIG` (a room's marker, a door, a job's
  length), never as a number written in the test.
- Building the inn in 3D is slow. Build it once per file and share it between the tests that only look, rather
  than calling `createInnScene` in each test.
- A browser test checks only what needs a browser: drawing, input, sound, saving and real links. Rules are tested
  in `test/sim/`.
