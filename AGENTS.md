# AGENTS.md

## Repository expectations

- While working, run only the tests a change affects: `npm run test:changed` (those that import what is
  changed and not yet committed) or `npm run test:related -- src/sim/jobs.ts` (those that import these
  files). For browser tests, run only the specs that cover what changed: `npm run test:e2e:only -- e2e/lobby.spec.ts`.
- The code is in areas, and lint refuses an import over a border: the inn (`src/sim`, `src/ui` and so on), what is outside
  (`src/outside/combat` and `src/outside/town`), what they share (`src/shared`), and the game on top (`src/game`,
  `src/newGame.ts`), which alone knows both. See `docs/areas.md`. A change of the inn runs no test of the outside with
  the commands above, nor the other way round. If it does, an import is wrong. Tests are in the same areas:
  `test/outside/`, `test/shared/`, `test/game/`, and else the inn's.
- To run all of one side, with the tests of the game on top: `npm run test:inn` or `npm run test:outside`, and in the
  browser `npm run test:e2e:inn` or `npm run test:e2e:outside`.
  Of these only the ones that draw: `npm run test:e2e:inn:draws` or `npm run test:e2e:outside:draws`. `npm run test:e2e:draws`
  runs all that draw, and is part of a deploy.
- GitHub does the checking in place of this computer, wherever it can. Here run only the tests that you need while you
  write, and those that draw, which GitHub can't. Leave lint, type checks and unit tests to it: run
  `npm run prettier`, commit, push the branch, and have `scripts/github/wait.sh` wait for it in the background while you
  go on. Not whole suites here, unless GitHub can't be reached.
- How often to push is up to your judgement. The point is that a regression doesn't go unnoticed for long, and is
  easy to trace to the commit that brought it in. Usually that means after each commit. With a row of commits that only
  move code, push a few together. A newer push stops the run before it, so let one end where a change is risky, and say
  in your report what wasn't checked.
- All tests run only before a deploy, not before a merge: see "Tests at GitHub". So a browser test that your change can break
  runs only if you run it: before a merge into `main`, run the specs that cover what changed, also those that draw. A spec
  that fails now and then has a race in it to be fixed: don't just rerun it.
- Tests, lint and type checks wait for their turn over all worktrees, in two lines: one for whole suites
  (`npm run test`, `npm run test:e2e`, and the parts of them such as `test:inn`, `test:e2e:draws` and `:undrawn`), one for the smaller runs, lint and type
  checks. Give them all a timeout of 10 minutes or run them in the background, and don't stop one that says it is waiting.
- Always run them with these npm scripts. Don't call `vitest`, `playwright`, `eslint` or `tsc` directly, split a suite
  into parts that run side by side, or raise the number of workers: that goes around the lines, overloads the
  computer and makes tests of every worktree time out.
- Your own scripts that open a browser, play the game for long or build it wait for their turn too, in the line of
  the smaller runs: `npm run in-turn -- node look.mjs`, or from another folder
  `<worktree>/scripts/in-turn.sh --quick node look.mjs`. Don't start several side by side with `&`. A dev server
  that stays on isn't run in turn, as it would hold up everyone: stop it when you are done.
- When a test times out, look at `uptime` before running it again. With a load far above the number of cores, wait
  for it to fall first.
- A worktree that you make yourself for part of a job, also in the scratchpad or through a subagent, is yours to remove:
  as soon as its work is merged or not needed, and at the latest before you report the job done. Stop what still runs in
  it, check that `git status` there is clean and that its commits are on a branch that stays, then
  `git worktree remove <path>`, without `--force`, and `git branch -d` for a branch made only for it. If either refuses, keep it
  and say so in your report. Never remove one that the user or another session made.
- We don't use pull requests: finished work is merged straight into `main`. Don't open one or offer to.
- Please be considerate that I need to review the commits after you finish a turn. A commit should be atomic.
- You should always implement code using strict TDD (Kent Beck):
  - For every behavior change or new production code, add a minimal test first.
  - Run tests immediately after adding the test and confirm the failure is expected.
  - Only then add the minimal production code to pass the test.
  - Re-run the affected tests after each green step. GitHub runs the others once you push.
  - Do not introduce new files or production code without a failing test unless I explicitly approve.
  - If you deviate from strict TDD (write production code before a failing test + test run), stop and ask for approval before continuing.
  - Exception: trivial config-only or script-only changes that do not alter runtime application behavior do not require a failing test first.
  - Exception: pure looks (a colour, a shape, a decoration) get no unit test. Look at them in the game instead, and show me a
    screenshot to judge. What can be right or wrong still gets its test first: rules, movement, what must fit or line up,
    what is shown when, and speed, such as the most triangles a thing may have.
  - When a change of looks breaks a test that only says how something looks, delete that test rather than update it, and say so
    in the commit.

## Saves can be trashed

Nobody plays this yet but the user, who doesn't care about their saves. So any change may break or lose saved games, without
asking or mentioning it. Write no upgrades, no warnings and no tests for old saves, and never hold back, delay or complicate
something because of them, also not because it can't be saved yet. This holds until the user says otherwise.

## The story

What is true in this world, and players are never told, is in `docs/story.md`. Read it before you add or change anything that
players see, read or hear: a place, a thing, a sound, a line, an event, a sign. It says how to leave a clue, how many, and
which words never appear in the game. Look at its table of what has been left already, and add yours in the same commit. None is
better than a forced one, and nothing is built just for the story.

## Tests at GitHub

GitHub runs lint, type checks and the unit tests for each push to any branch but `deploy` (`.github/workflows/tests.yml`).
The browser tests run there only when asked for, and those that draw only here, as its machines have no graphics card.

It runs only the inn's tests if a branch changes only the inn, and only the outside's if it changes only that, both with
those of the game on top. For all else, and in any doubt, it runs all unit tests (`scripts/github/parts.ts`). A branch is
compared with `main`, or with `combat` if it was made from that. `main` and `combat` themselves always run all of those.
"All passed" fails unless all that was chosen ran.

- **Before a merge into `main`:** merge the latest `main` in, push the branch, and have `scripts/github/wait.sh` say that it
  passed. Run the browser specs that cover what changed here meanwhile. Then push that same commit to `main`. If `main` got something else meanwhile,
  start again. A branch that changes only docs needs none of it.
- **Before a deploy** all tests run: `npm run deploy` does that by itself, with `npm run test:release`, and stops if any fails. The
  commit has to be pushed first. It takes some ten minutes, so in the background. A commit whose tests at GitHub all passed before isn't
  tested there again (`scripts/github/earlierRun.ts`). `scripts/github/wait.sh --all` runs only GitHub's part.
- **If that fails**, find the commit that brought it in with `git bisect` and the one spec, rather than whole suites. Solve it on
  `main` before anything else is merged.
- **This is a trial.** The deploy ends with a review of how it goes. Do what its lines "EXPLAIN" and "ASK THE USER" say, by
  `docs/full-test-runs.md`, which also says what you may decide by yourself.
- **Several branches at once:** merge them into one, and have that tested once for all of them.
- **To see more of a failure:** `gh run view <run> --log-failed`, or on a VM
  `gh api repos/{owner}/{repo}/actions/jobs/<job>/logs`. What was on the page of a browser test is in
  `gh run download <run> -p 'failed-*'`. The page of the run lists the slowest test files.
- **If GitHub can't be reached**, or doesn't run them: `npm run test` and `npm run test:e2e` here, which run all.
- **A warning "Over the time budget"** (`scripts/github/budget.ts`) means that the unit tests grow too slow: a file, or all
  together. Make the slowest of what you added faster. Raise the budget only if I agree, in a commit of its own.
- **A failure there for time** is a race, or a test that is too slow. Neither goes away with a rerun.

## Playing a branch of the PC on the Mac

The Mac reaches the PC over Tailscale, so a branch can be played there without pushing it. When the user asks for that,
run `npm run dev:mac` in the branch's worktree on the PC, in the background (`npm install` first if it has no
`node_modules`), and give them the "Network" link that it prints, with the number: Vite refuses the PC's name.
Only the user's own devices on Tailscale can open it. Leave it on while they play, and stop it when they are done.
Saves belong to the address and port, so branches played on the same port share them.

## Working in the cloud

Big pieces of work go to a cloud VM of their own, so that they don't wait in line for this computer. Do small jobs here,
and merging, the browser tests that draw, looking at the game and deploying. With three or more jobs at once, or while the
user plays, new ones go to the cloud. This was tried on 2026-12-25 with Claude Code 2.1.358.

- **Start one** from a pushed branch, as the VM gets that branch from GitHub. It needs a terminal, so give it one:
  `tmux new-session -d -s cloud-<job> 'claude --name "vm-<worktree>-<job>" --cloud "$(cat <file with the task>)"; sleep 60'`, and read its id with
  `tmux capture-pane -p -t cloud-<job>`. It takes some ten seconds.
- **Name it** `vm-<worktree>-<job>`, after the worktree that you work in, so that the user sees in the Claude app whose it
  is. Names with `o-` are for the sessions that the user opens (`o-<worktree>`): give none to a VM, and keep your own.
- **Not with the Agent tool's `isolation: "remote"`:** that ran here, in a local worktree, without saying so. Nor as a
  scheduled task: those couldn't be messaged. Have `hostname` run first: it is `vm` there.
- **Read along** with the tool `mcp__claude-code-remote__list_events`, with the session's id, and `after_id` for what is new.
- **Talk to it while it works** with `SendMessage` to its name in `ListAgents`, or with
  `claude -p "<message>" --cloud <id> --output-format json`. It gets it between two steps. The user can type to it too, at
  claude.ai/code.
- **It can't be counted on to answer or to say that it is done**, and nobody is woken when it is. So have it push an
  empty commit named `Done: ...` as the last thing, and wait for its branch in a background command, which does wake you:
  `until git fetch -q origin claude/<job> && git log -1 --format=%s FETCH_HEAD | grep -q ^Done; do sleep 60; done`.
  Look at its events now and then as well, as it may be stuck.
- **One can freeze** in the middle of a step, and then reads no messages either. Have the command that waits also end when
  nothing has been pushed for 75 minutes. `ListAgents` says "waiting on a human" of such a one, and its last event is
  hours old. Then start another from what it had pushed, on a branch of its own, and tell the old one to stop.
  It waits for an answer to something that can't be seen from here, so if the next one stops at the same step, finish the
  job on this computer.
- **Long runs there** go in the background with their output in a file, not through `tail`, which shows nothing until the end.
- **The task says all of it:** what to build, what is decided, which files others work on, to follow this file, to push only its own `claude/<job>` branch, early and after each commit, and what to report. A VM that has
  been idle can be cleared away, with all that wasn't pushed.
- **Its line for tests is its own**, so there it may run whole suites whenever that helps.
- **Whoever started it** checks its branch, merges the latest `main`, has it tested as said under "Tests at
  GitHub" and merges it. A cloud session never pushes to `main` or `deploy`.

## Writing tests

The inn keeps growing, so tests should keep passing when rooms move or are added, and fail only when a rule breaks.

- Test what happens, not the numbers it happens at. "The guest reaches room 2 and stays" survives a new floor
  plan; "the guest is at (12800, 41600) at step 412" does not.
- When a test needs a place or a time, work it out from the world or `CONFIG` (a room's marker, a door, a job's
  length), never as a number written in the test.
- Building the inn in 3D is slow. Build it once per file and share it between the tests that only look, rather
  than calling `createInnScene` in each test.
- A test that shows many pictures in a row looks only for what it asks about in each, with `finderIn` and `boxAround`
  (`test/render/finding.ts`), and doesn't place or go through the whole inn.
- Most tests of rules and drawing run one after another in the same copy of the game (`sharedTests.ts`), so they leave it as
  they found it. What `sim/` exports can't be written to in tests (`locked.ts`): copy it with your changes. One that uses `vi.`, `globalThis` or `process.env` itself gets its own copy, which is slower: only where needed.
- Tests that need the same long stretch of play share it, played once per file, and only read it.
- Most of the time of the tests is steps of the game. A new rule first asks whether anything of it is going on, and only
  then copies the state or goes through rooms, guests or things.
- A browser test checks only what needs a browser: drawing, input, sound, saving and real links. Rules are tested
  in `test/sim/`.
- A browser test of the outside is in `e2e/outside/`, one of going out and coming home in `e2e/game/`, and all others are
  the inn's.
- A browser test starts next to what it is about, with `startAt`, rather than walking there. Its game runs fast,
  by the frames it draws (`e2e/helpers/fastGame.ts`): only tests of sound, pace or still pictures go in real time.
- A browser test that looks at the picture (pixels, light, shaders, what is drawn) has `@draws` at the end of its
  title. In all others nothing is drawn in 3D, and looking fails. Leave it out where the test can fail without it.
