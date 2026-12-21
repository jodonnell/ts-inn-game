# How long the tests take

Measured on an 8-core Mac, 2026-12-20, at 37a809c, with other worktrees idle.

## Unit tests: `npm run test`

41 s from start to end, for 120 files and 2,984 tests. All the files together
take 213 s, so with 8 cores the run can't get much below 30 s. Even then,
innScene alone takes 35 s.

The slowest 15 files, in seconds:

| s    | tests | file                           |
| ---- | ----- | ------------------------------ |
| 35.4 | 104   | test/render/innScene.test.ts   |
| 32.5 | 57    | test/newGame.test.ts           |
| 29.2 | 33    | test/session/online.test.ts    |
| 28.2 | 31    | test/sim/story.test.ts         |
| 12.7 | 82    | test/sim/talking.test.ts       |
| 9.0  | 24    | test/save/goingOn.test.ts      |
| 6.9  | 21    | test/render/gameView.test.ts   |
| 6.9  | 37    | test/sim/keys.test.ts          |
| 5.9  | 46    | test/session/room.test.ts      |
| 5.1  | 66    | test/save/version1.test.ts     |
| 4.3  | 20    | test/save/code.test.ts         |
| 4.1  | 99    | test/render/room.test.ts       |
| 3.7  | 9     | test/render/signs.test.ts      |
| 3.3  | 99    | test/session/menu.test.ts      |
| 2.4  | 35    | test/render/bedding.test.ts    |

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
