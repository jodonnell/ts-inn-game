# How long the tests take

Measured on an 8-core Mac, 2026-12-20, at 37a809c, with other worktrees idle.

## Unit tests: `npm run test`

41 s from start to end, for 120 files and 2,984 tests. All the files together
take 213 s, so with 8 cores the run can't get much below 30 s. Even then,
innScene alone takes 35 s.

The slowest 15 files, in seconds:

| s    | tests | file                         |
| ---- | ----- | ---------------------------- |
| 35.4 | 104   | test/render/innScene.test.ts |
| 32.5 | 57    | test/newGame.test.ts         |
| 29.2 | 33    | test/session/online.test.ts  |
| 28.2 | 31    | test/sim/story.test.ts       |
| 12.7 | 82    | test/sim/talking.test.ts     |
| 9.0  | 24    | test/save/goingOn.test.ts    |
| 6.9  | 21    | test/render/gameView.test.ts |
| 6.9  | 37    | test/sim/keys.test.ts        |
| 5.9  | 46    | test/session/room.test.ts    |
| 5.1  | 66    | test/save/version1.test.ts   |
| 4.3  | 20    | test/save/code.test.ts       |
| 4.1  | 99    | test/render/room.test.ts     |
| 3.7  | 9     | test/render/signs.test.ts    |
| 3.3  | 99    | test/session/menu.test.ts    |
| 2.4  | 35    | test/render/bedding.test.ts  |

In innScene.test.ts, 42 of the 51 s of processor time in a profile go to
`createInnScene`, which most tests call again for themselves. Building the
rooms (`buildRoom`) is about half of that.

## End-to-end tests: `npx playwright test`

9 min 48 s for 75 specs on 2 workers: 72 passed and 3 failed.

- story.spec.ts:116 failed at its 5-minute timeout. That one spec is half of
  the run.
- lobby.spec.ts:109 failed after 43 s, while waiting on a 5 s poll.
- new-game.spec.ts:73 failed after 20 s: it walked 0.11, and the limit is
  under 0.1.

The slowest passing specs: new-game "hangs a key back…" 55 s; two-players
"two windows play together" 34 s; new-game "the opening scene is heard…" 33 s;
new-game "greets the guest…" 31 s; hosting-again "the friend hosts the game
again…" 28 s; lobby "a friend comes back…" 27 s; clear "signs of the master
bedroom…" 25 s.

## After, 2026-12-20, 23:40

Timings on this machine drift by 30% or more from run to run: other sessions
run their own tests, and at times it swaps. These are the best fair
comparisons there are.

Unit tests: 38 to 41 s on a quiet machine, the same as before. Pool, worker
and isolation settings made no difference that stood out from the drift, and
without isolation the tests of the screens fail. What helped was less work:
test/sim/story.test.ts 21 s to 13 s alone, and building the inn about 10%
faster (test/render/innScene.test.ts 24 s to 21 s alone). Unit tests now
time out at 20 s and not 5, after 27 failed for nothing on a busy machine.
`npm run test:changed` and `npm run test:related -- <file>` run only the
tests a change affects.

Browser tests, 2 workers:

|                         | specs | one run        | all specs together | runs that passed  |
| ----------------------- | ----- | -------------- | ------------------ | ----------------- |
| before                  | 75    | 9.8 min        |                    | 0 of 1 (3 failed) |
| fixed, all specs        | 75    | 5.6 to 7.8 min | 669 s              | 2 of 3            |
| fewer and shorter specs | 73    | 4.6 to 5.9 min | 538 s              | 2 of 3            |

The runs of the trimmed suite had the other worktree's browser tests going at
the same time. Since then, a run with the machine swapping had 9 of 73 fail
for time, and was stopped.

More workers don't help: with 3 or 4, the tests that draw most fail, as the
browsers draw without a graphics card. A browser that draws with Metal is
available headless, but it changes the pixels of light.spec.ts.

## The inn built once, 2026-12-21

test/render/innScene.test.ts takes 4.5 s alone (21.4 s before), and 6.9 s in
the full suite, where it was the slowest file: 118 tests, most of which now share
one inn. `npm run test` took 29.8 s for 126 files and 3,105 tests.

## Browser tests with the graphics card, 2026-12-21

|                                        | specs | one run        | processor time | runs that passed  |
| -------------------------------------- | ----- | -------------- | -------------- | ----------------- |
| before                                 | 80    | 6.2 min        | 38 min         | 0 of 1 (1 failed) |
| after                                  | 71    | 1.1 min        | 4 to 5 min     | 3 of 3            |
| after, with 8 busy processes beside it | 71    | 1.2 to 1.3 min | 5 min          | 2 of 2            |

- They draw with Metal, still without a window. Drawing with the processor took
  6 of the 8 cores, which made everything late. Limits on light go by Metal now,
  as that is what players see.
- The tests of a file run side by side, on 4 workers. new-game.spec.ts was half
  of the run, one test after another.
- Games run two steps for each frame drawn: six times as fast as for players, and
  slower on a busy computer rather than skipping ahead.
- Tests of what the inn looks like read the canvas, and take no screenshots,
  which could take over 30 s on a busy computer.
- Nine specs went, as unit tests have the same rules: the pillow, the towels, the
  bottle and the tray, walking out of earshot, Q, answers by number, the voice,
  and two old addresses.

## At GitHub, 2026-12-26

263 s from push to end, twice, with the caches there. The machines start after
some 20 s, in which one looks at what changed.

| job                           | machines | each         |
| ----------------------------- | -------- | ------------ |
| lint and types                | 1        | 36 s         |
| unit tests                    | 6        | 146 to 230 s |
| browser tests that don't draw | 3        | 161 to 211 s |

- The machines have two cores that look like four, and no graphics card. With
  more than 2 workers each test takes longer, and slow ones fail for time.
- That is 10 of the 20 jobs which a free account runs at once, so two branches
  can be tested side by side.
- `scripts/github/seconds.json` says how long the slow unit test files take, to
  split them evenly. Only the split depends on it, so it may be out of date. When one
  machine takes much longer than the others, copy the new times from the table of
  the slowest files on the page of a run.
- Before the unit tests got faster, 8 machines took 489 s, and 9 tests failed for time.

## Unit tests after the many events, 2026-12-26

Whole suite, each before and after on the same computer:

|                   | workers | tests             | before                 | after                    |
| ----------------- | ------- | ----------------- | ---------------------- | ------------------------ |
| cloud VM, 4 cores | 4       | 11,488 and 11,605 | 29 min 15 s, 19 failed | 11 min 46 s, none failed |
| the PC            | 6       | 11,645            | 8 min 22 s             | 3 min 29 s               |

These are the times of the first part, merged as 19ccc1cf. The whole suite was not timed
again after the second part, but its files were, alone or a few together on the VM:

| s before | s after | file                                                   |
| -------- | ------- | ------------------------------------------------------ |
| 97       | 25      | test/render/gameView.test.ts                           |
| 50       | 25      | six files on what people do, such as atWork and asleep |
| 54       | 39      | test/sim/busyStart.test.ts                             |
| 11       | 0.7     | test/render/dogs.test.ts                               |
| 9        | 5       | test/render/growingView.test.ts                        |
| 34       | 32      | test/sim/randomPlay.test.ts                            |
| 32       | 27      | test/sim/keys.test.ts                                  |

How it got slow, from 29.8 s for 3,105 tests on 2026-12-21:

- Four times as many tests, in 487 files and not 126.
- A step of the game took 30 times as long: 0.012 to 0.016 ms with nobody doing
  anything on 12-21, some 0.2 on 12-24 and 0.41 to 0.46 before this. Each new event
  added a rule that copied the state, or went through the whole inn, in each step, even
  with nothing of it going on. The test that a state is plain data went through all of it
  as well. Two thirds of the time of the tests in test/sim is steps.
- Tests of pictures looked through the whole inn, or placed all of it, for each picture.

What is left is spread evenly: the slowest 50 tests are a quarter of the time, and no rule
of a step stands out. These made no difference beyond the drift: isolation off, more
memory for young objects, Vitest's cache of modules and Node's cache of compiled code.
Building the inn takes 1.6 s, spread over hundreds of shapes; making its blocks without
three.js gained 4%, and was left out.
