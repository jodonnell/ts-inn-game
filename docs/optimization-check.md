# Is the game slow anywhere?

Measured on 2026-12-26 at 9ac84f93, on a cloud VM with 4 cores and no graphics card. Four things were worth doing, and are
built: see "What was built". All numbers outside of that part are from before.

## The answer

The rules are fast, and will be for a long time. Playing alone is smooth in JavaScript. Three things were slow, and
players noticed them:

1. **A friend on a slow computer never gets in.** Building the inn holds their window up. After some 5 seconds of
   silence the host gives the link up. The friend is let back in, builds the inn again, and is dropped again, on and on.
   It happens to a computer three times slower than this VM.
2. **Two players on Wi-Fi that isn't perfect see the game jerk.** The host sends the whole inn 20 times a second. If one
   packet in a hundred is lost, only 10 of 20 states arrive with 5 rooms, and 4 with 15.
3. **Starting takes long.** Some 4 s after the click on this VM with 5 rooms, and 15 s on a computer four times slower.

A fourth is felt on slow computers as soon as the inn grows: each picture works out where all things of all rooms are, also
of those that nobody sees.

These four were worth doing at once. All else can wait, or never needs doing. The next thing to be hit as the inn grows is
memory, at some 30 to 50 rooms.

## What was built

Each can be left out without the others. The painting has a second commit, which has it say "still here" too. Taking out the
first of them, what is sent, clashes with "still here" over two lines of `ARCHITECTURE.md` and nothing else.

|                                                                                  | before                              | after               |
| -------------------------------------------------------------------------------- | ----------------------------------- | ------------------- |
| **Only what is new goes to a friend** (`src/net/changes.ts`), 15 rooms           | 395 kB a second                     | 2 kB                |
| of 20 states a second, with 1% of packets lost: 5 rooms                          | 11, longest gap 0.34 to 0.48 s      | 20, 0.06 s          |
| the same with 15 rooms                                                           | 5, longest gap 0.44 to 0.50 s       | 20, 0.06 s          |
| **"Still here" while the inn is built**, a friend 3 times slower                 | built it 5 to 7 times, never got in | in at the first try |
| the same, 4, 6 and 8 times slower                                                |                                     | in at the first try |
| the same with 15 rooms, 4 times slower                                           |                                     | in at the first try |
| **Patterns painted while the menu is open**: standstill after the click, 5 rooms | 4.0 s                               | 3.0 s               |
| the same, slowed 4 times                                                         | 14.2 s                              | 11.3 s              |
| **Hidden rooms left alone**: JavaScript for a picture, 15 rooms                  | 3.3 ms                              | 2.4 ms              |
| the same with 55 rooms                                                           | 8.9 ms                              | 6.2 ms              |

- **What is new** is told apart in 0.05 to 0.09 ms a step, and put together in 0.03 to 0.06 ms. The friend still checks all of
  the state each time. If the network can't keep up, a step is left out as before, and the next one makes up for it.
  The first state is still sent whole. So the limit of 256 KB, at some 180 rooms, is still there for that one message.
- **"Still here"** leaves the limit of 5 s as it is. The window says it at most once a second, and only between two parts of the
  work, so one that hangs for good still counts as gone. The longest silence was 2.9 s, on a computer 8 times slower. Getting in
  isn't all, though: that one then takes in some 7 states a second of 20.
- **Patterns** are painted in pieces of some milliseconds, for a few seconds after the page has opened. Whoever plays at once
  waits for the rest, as before: 4.1 s either way.

## The numbers

"Slowed 4 times" is Chrome's own way to act like a slower computer. Each number is the middle one of its run, and the
important ones were measured two or three times. They differed by up to 10%.

### The rules

A guest in every room, all day, two players. One step has 50 ms.

| rooms | a step, ms | slowest twentieth | a step of the night | slowest twentieth |
| ----- | ---------- | ----------------- | ------------------- | ----------------- |
| 5     | 0.14       | 0.38              | 7.5                 | 10                |
| 10    | 0.19       | 0.35              | 9.4                 | 14                |
| 15    | 0.27       | 0.46              | 12                  | 16                |
| 30    | 0.71       | 1.2               | 48                  | 63                |
| 55    | 1.4        | 1.9               |                     |                   |
| 105   | 3.4        | 4.2               |                     |                   |
| 255   | 7.5        | 13                |                     |                   |

- It grows evenly, some 0.03 ms for each room with its guest. At that pace 1000 rooms take 30 ms or more.
- A first day played by the bot of `scripts/count/`: 0.20 ms, and 0.46 in the slowest twentieth.
- No rule stands out. With 15 rooms the largest are guests 11%, Sally and the cleaners 10%, sitting down 7%.
- A step of the night plays 100. From 30 rooms on it takes longer than its 50 ms, so the night takes longer than its 2.6 s.
  On a slow computer that is so from about 15 rooms on.

### Drawing

Playing alone, walking about. Nothing was really drawn, only counted.

| rooms | JavaScript for a picture, ms | slowed 4 times | things in the scene | memory of shapes |
| ----- | ---------------------------- | -------------- | ------------------- | ---------------- |
| 5     | 2.7                          | 16.6           | 4,900               | 212 MB           |
| 10    | 3.0                          |                | 6,190               | 275 MB           |
| 15    | 3.5 to 4.0                   | 23.2           | 7,570               | 341 MB           |
| 30    | 5.4                          |                | 11,920              | 540 MB           |
| 55    | 9.3                          |                | 20,750              | 876 MB           |

- 60 pictures a second leave 16.7 ms for each. So a slow computer is at the limit with 5 rooms, and past it with 15.
- With 15 rooms some 40% of that is `updateMatrixWorld`: three.js goes through all things, though 5,400 of the 7,500 are
  in rooms that aren't shown.
- 51 draw calls and 71,000 triangles, for any number of rooms. That is little.
- Over three days of play nothing grew: no shader, texture or buffer was made while playing, and memory went from 304
  to 311 MB.
- The shapes are in memory twice, in the page and on the graphics card. Each room more takes 6 to 7 MB in each.
  People who wait to be used take 78 MB, whatever the size of the inn.

### Starting

From the click to the first picture, in ms:

| rooms | building the inn | first drawing | longest standstill | the same slowed 4 times |
| ----- | ---------------- | ------------- | ------------------ | ----------------------- |
| 5     | 2,030            | 1,700         | 4,000              | 14,400                  |
| 10    | 2,530            | 1,930         | 4,700              |                         |
| 15    | 3,160            | 2,000         | 5,400              | 19,900                  |
| 30    | 4,970            | 2,290         | 7,500              |                         |
| 55    | 7,490            | 2,730         | 10,600             |                         |

- Of the first drawing, 900 ms go on painting the patterns of floors and walls, once in each window. The shaders take 400.
- Building is spread over hundreds of shapes: rooms 610, people 350, the lines round goals 290, junk 160, beds 125.
- The day on which a wing opens, the inn is built again in the middle of the game, for both players.
- Downloaded: 2.8 MB of code (0.9 packed) before the menu, then sounds and music in the background, 20.6 MB in all.
  The game doesn't wait for those. The 45 MB of records are only loaded when one is played.

**The friend, over the real link:**

| the friend's computer | what happened                                   |
| --------------------- | ----------------------------------------------- |
| as fast as this VM    | in after 1 try                                  |
| 2 times slower        | in after 1 try, just                            |
| 3 times slower        | built the inn 7 times in 40 s, and never got in |

Making it faster alone doesn't help enough: without the painting the limit goes from about 2 times slower to 2.5, and each
wing takes some of that back.

### The link and saves

| rooms | state, bytes | what changes in a step | read and check a state, ms | save code | keep a save, ms |
| ----- | ------------ | ---------------------- | -------------------------- | --------- | --------------- |
| 5     | 7,800        | 210                    | 0.5                        | 930       | 1.7             |
| 15    | 21,000       | 300                    | 1.2                        | 2,000     | 3.7             |
| 30    | 42,000       |                        | 2.2                        | 3,300     | 7               |
| 105   | 148,000      |                        | 4.0                        | 8,800     | 18              |
| 255   | 346,000      |                        | 9.6                        | 10,200    | 44              |

- The host sends 150 kB a second with 5 rooms, and 400 with 15. That is 1.2 and 3.2 megabits.
- A message can have 256 KB. A state is longer from about 180 rooms on, and then a friend gets nothing at all.
- States that reach the friend in a second, of 20, with 40 ms each way and 10 megabits:

  |                           | nothing lost | 1% of packets lost | longest gap then |
  | ------------------------- | ------------ | ------------------ | ---------------- |
  | 5 rooms, the game itself  | 20           | 9.9                | 0.29 s           |
  | 15 rooms, the game itself | 20           | 4.0                | 0.50 s           |
  | messages of 300 bytes     | 20           | 20                 | 0.05 s           |

- The game is saved every 5 s. Codes and saves are far from their limits, also with 1000 rooms.

## Who notices what

- **Players today:** the friend who never gets in, the jerks on Wi-Fi, the wait after the click.
- **Slow computers with a wing and a floor:** pictures below 60 a second.
- **Only in a far bigger inn:** memory from 30 to 50 rooms on, the night from 30, messages too long from 180, the rules
  from several hundred.
- **Nobody:** the time of a step by day, saving, codes, checking states, draw calls.

## What could be done

### Now: all four are built

|                                                                                                                                                 | gain                                                                                      | size           | risk                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------- |
| **1. Send only what has changed.** The link brings each message once and in order, and a state shares with the one before all that is the same. | 210 to 300 bytes for 7,800 to 21,000. All 20 states arrive. No limit up to 1000 rooms.    | some 100 lines | Small: the friend checks the whole state as before. |
| **2. Say "still here" while the inn is built.** The limit stays 5 s.                                                                            | A friend 3 times slower gets in, who never did.                                           | some 30 lines  | Small.                                              |
| **3. Paint the patterns while the menu is open.**                                                                                               | 900 of 4,000 ms after the click. Tried out.                                               | some 40 lines  | None: the same pictures.                            |
| **4. Leave alone where things are in rooms that aren't shown.**                                                                                 | With 15 rooms 2.4 ms for a picture and not 3.7, with 55 rooms 6.9 and not 9.3. Tried out. | some 10 lines  | Small: it is worked out as a room is shown.         |

### Later

- **Send the first state to a friend in parts: before 180 rooms.** It is the only message left that grows with the inn. Small.
- **Rooms of the same plan share their shapes: at some 30 rooms.** They are the same but for where they stand. It would save
  up to 100 ms and 13 MB for each room. Large: the shapes are made where they stand, and some go by that.
- **Go through less in each picture: at some 50 rooms.** Then `show` takes 4 of 9 ms, a third of it on the cards at the doors
  of all rooms. They only need looking at once a step.
- **Keep people, junk and goal lines as a wing opens: when that wait annoys.** Some 1 of 3.5 s. Middling.
- **Smaller numbers in shapes.** Colours and directions in bytes would halve the memory. It changes colours by a hair, so
  that is for the user to decide.
- **Fewer steps in one of the night, or far floors as sums: at 30 rooms and more.** Both change what happens in the game. The
  sums are planned in `growing-plan.md`.

### Never, unless a measurement says otherwise

- **Any single rule of a step.** None takes more than a tenth, and a step takes a hundredth of its time.
- **Checking less when a state comes, or a save is kept.** It is 1 to 4 ms, and guards against broken games.
- **Compiling shaders side by side.** Tried out: no gain on this VM. A real graphics card may say otherwise, see below.
- **Making the sounds smaller.** Nobody waits for them. Lossless packing would save some 4 of 20 MB, once.

## To measure on the user's computer

The VM can't say how long drawing takes.

- The time of the graphics card for a picture, in the hallway and in a room with the doors open, at 5 and 15 rooms.
- The first drawing, on the PC with Windows: 60 shaders are made there, one after another. If that takes over 2 s,
  compiling them side by side (`renderer.compile` before the first drawing) is worth another try.
- How long a friend's slowest computer takes from the click to the first picture.

## How it was measured

The scripts were only for this, and aren't in git. To do it again:

- **More rooms:** `WINGS` in `rooms.ts` with more floors like `second-floor`, each over the last, and a price for their rooms.
- **A full inn:** `gameFrom` in `laterDay.ts` for 5:40 AM of day 4. Then open the wings, take the boards off all rooms, and
  put a copy of one of the guests who sleep there as the game starts in each bed, with their key. `stateOf` takes that state.
- **The rules:** `tick` with nobody pressing anything, for one day of the clock, with each step timed. For the night, both
  players are put to bed at 11 PM.
- **The page:** a build with that state for a new game, and with `performance.now()` around `createScene`, `takeIn` and `draw`
  in `gameView.ts`. Playwright's Chromium at 1280x720. The page is told that there is a graphics card, or it draws the
  plainest picture. The four `draw...` functions of WebGL only count.
- **Slower computers:** `Emulation.setCPUThrottlingRate` of the DevTools.
- **The link:** two browsers with `stayLocal` of `e2e/helpers/localNetwork.ts`, and `Network.emulateNetworkConditions` with
  `latency` 40, 10 megabits up and `packetLoss` 1, set before the page is opened.
- Nothing else ran meanwhile.

## Bugs come across

- **A friend with a slow computer is dropped again and again.** See above. To make it happen: host a game, and join it from a
  browser that is slowed 3 times in the DevTools (Performance, CPU).
- **`scripts/perf-inn.mjs` can't start any more.** It changes the start time in `src/sim/config.ts`, which has moved to
  `src/sim/config/clock.ts`, and stops with "has changed".
