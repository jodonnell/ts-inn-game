# Full test runs

All tests run only before a deploy, and a push runs just lint, type checks and unit tests. This was begun on 2026-12-28
as a trial, to spend less time on tests. The price is that a bug that only a browser test finds is found later, among more
commits. Here we keep track of whether that is worth it.

Before, on 2026-12-27: 28 full runs in a day, some 7 minutes each, of which 3 failed. Of the 11 failures in 300 runs, 5 were
one browser test that was too slow, since split. `main` itself never failed.

## How it is kept

`npm run test:release`, and so each deploy, ends with a review (`npm run test:review`). Whoever ran it does what it says:

- **EXPLAIN:** a full run failed. Find out why, and add a line below, in the commit that solves it. A failure of the tests that
  draw is on no page of GitHub, so add it by yourself, with "here" as its run.
  - `bug`: the game was broken. `live`: it was, and players got it. `flaky`: a race in the test. `slow`: the test ran out of time.
  - The hours are what it took from the failure until it was solved, as a number such as 0.5. Say in the last column which commit
    brought it in, and which test found it.
- **ASK THE USER:** the numbers are over a limit (`LIMITS` in `scripts/github/review.ts`), or the trial is over. Tell the user in your
  report: the numbers, what you make of them, and one thing that you would do. Don't change anything about it before they answer.

## Who decides

- **The agent, by itself:** solving a flaky or slow test without checking less, and running a browser spec by hand
  before a merge when it covers what changed.
- **The user:** when all tests run, what a push runs, removing tests to save time, deploying without them, and the limits.

After a decision, write it below and set the day from which it counts to that day.

## Decisions

- 2026-12-28: all tests run before a deploy, and no longer before each merge into `main`.

Counting since: 2026-12-28

## Failures

| day        | run         | cause | hours | what                                                                                                                                                                                                                                                                                                                        |
| ---------- | ----------- | ----- | ----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-28 | here        | flaky |   0.7 | "what isn't in sight is darker by day too": it was at the very limit of the test in dry weather (6f9fc400), and the picture could still be coming up from black. Found by the test itself; the game was fine.                                                                                                               |
| 2026-12-28 | 52200572155 | bug   |   0.1 | Only the test was out of date, on a branch and not in `main`: `cast.test.ts` asked for a cross that `whole-new-ideas` had taken out. Brought in by the merge 1021ab4c, solved by c481a8e6.                                                                                                                                  |
| 2026-12-28 | 52210016502 | bug   |   0.2 | Only the test was out of date, on a branch and not in `main`: `town.spec.ts` looked for a guest without a room, and there is none since Room 5 is boarded up. Brought in by the merge af0a9cd9, solved by 20c7944d.                                                                                                         |
| 2026-12-28 | here        | flaky |   0.2 | "it is lighter by day than at night": it mostly compared with a picture that was still black, and so passed whatever the light was. On a busy computer it saw the real night, and 19:00 was then at the very limit, by lamps that flicker. In it since 0e8601f3c. Found by the test itself; the game was fine.              |
| 2026-12-28 | here        | flaky |   0.5 | "goes on in the opening" and "in the street after a reload": a fast game was past its minute outside before the test looked. It stands still for that now. "windows come back after a reload": a busy computer loads for longer than the test waited. All found by slowing the browser down; the game was fine.             |
| 2026-12-28 | here        | flaky |   0.5 | "what isn't in sight is darker by day too": it compared two pictures that a busy computer takes seconds between. It goes by frames now. "two meet by a link": the same with a link that is given up. "a friend comes back to their key" is only explained: see "A friend whose computer is very slow" in open-questions.md. |
| 2026-12-28 | here        | flaky |   0.2 | "what isn't in sight is darker by day too" again: on a busy computer the minute outside was over before the test had emptied the town. The clock stands still from the start now. Shown by a pause of 20 seconds, which the old one fails and the new one passes; the game was fine.                                        |
