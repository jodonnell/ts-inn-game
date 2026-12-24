# AGENTS.md

## Repository expectations

- While working, run only the tests a change affects: `npm run test:changed` (those that import what is
  changed and not yet committed) or `npm run test:related -- src/sim/jobs.ts` (those that import these
  files). For browser tests, run only the specs that cover what changed: `npm run test:e2e:only -- e2e/lobby.spec.ts`.
- How often to check is up to your judgement. The point is that a regression doesn't go unnoticed for long, and is
  easy to trace to the commit that brought it in. Usually that means this before each commit:
  `npm run prettier; npm run lint; npm run typecheck; npm run test:changed`. Where that costs more than it tells, as
  with a row of commits that only move code, check a few commits together: `npm run test:changed -- <commit>` runs the
  tests of all that changed since that one. Check more often where a change is risky, and say in your report what
  wasn't checked.
- Run both whole suites, `npm run test` and `npm run test:e2e`, once before merging into `main`, with the latest
  `main` already merged in. Not for a deploy or for every commit. The browser suite takes one to two minutes, also while other worktrees run tests. A spec that fails now and
  then has a race in it to be fixed: don't just rerun it.
- Tests, lint and type checks wait for their turn over all worktrees, in two lines: one for `npm run test` and
  `npm run test:e2e`, one for the smaller runs, lint and type checks. Give them all a timeout of 10 minutes or run
  them in the background, and don't stop one that says it is waiting.
- Always run them with these npm scripts. Don't call `vitest`, `playwright`, `eslint` or `tsc` directly, split a suite
  into parts that run side by side, or raise the number of workers: that goes around the lines, overloads the
  computer and makes tests of every worktree time out.
- Your own scripts that open a browser, play the game for long or build it wait for their turn too, in the line of
  the smaller runs: `npm run in-turn -- node look.mjs`, or from another folder
  `<worktree>/scripts/in-turn.sh --quick node look.mjs`. Don't start several side by side with `&`. A dev server
  that stays on isn't run in turn, as it would hold up everyone: stop it when you are done.
- When a test times out, look at `uptime` before running it again. With a load far above the number of cores, wait
  for it to fall first.
- We don't use pull requests: finished work is merged straight into `main`. Don't open one or offer to.
- Please be considerate that I need to review the commits after you finish a turn. A commit should be atomic.
- You should always implement code using strict TDD (Kent Beck):
  - For every behavior change or new production code, add a minimal test first.
  - Run tests immediately after adding the test and confirm the failure is expected.
  - Only then add the minimal production code to pass the test.
  - Re-run the affected tests after each green step, and before committing as said above. The full suites wait until the merge into `main`.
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
- A browser test starts next to what it is about, with `startAt`, rather than walking there. Its game runs fast,
  by the frames it draws (`e2e/helpers/fastGame.ts`): only tests of sound, pace or still pictures go in real time.
