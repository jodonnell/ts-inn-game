**Bottom line**
- The suite is in good shape for a big `src/` refactor. Most tests go through `tick`, `stateOf`, `interactionsOf` or `createInnScene`, not internals.
- Copied helpers are widespread but small. Exact top-level copies come to only about 345 lines (73 groups). With near-variants I estimate 600–900 lines saved, so test cleanup will not make 85,000 lines much smaller.
- There is no golden test. Make a temporary one before touching the sim.

Method: I scripted the repeated definitions and import counts. I read the shared helpers and large samples of the big files, not every test body. I ran nothing.

## Do first: safety net (Q6)

**What exists**
- `test/sim/frozen.ts:27` freezes inputs and checks that the result is plain JSON.
- `Story.play` (`test/sim/play.ts:780`) also validates every state with `stateOf`. `Story.replay` (play.ts:~795) checks determinism.
- `goingOn.test.ts` compares step for step after a reload, and `movedInn.test.ts` after moving the inn.
- There are random-play tests at `talking.test.ts:1832` and `keys.test.ts:577`.
- All of these compare the code with itself or check invariants. None would notice that behaviour changed consistently.
- `test/save/version.test.ts` pins the save shape, numbers and floor plan, not play. `rulesVersion` hashes source text, and its test pins no value, so refactoring won't fail it.

**Temporary sim golden (about 100 lines, not merged)**

Record a hash every 100 steps, plus the final state, for:
1. `playAlone().history` and `playTogether().history` (`test/save/stories.ts`).
2. Idle games on the real `innWorld`, about 5 seeds, over several days, with one using `scene: true`.
3. `copes`, `runs` and `luresFrom` (`test/sim/bots.ts`) through the first-day pile-up.
4. A seeded button-masher, taken from the input code in `keys.test.ts:577`.
5. `morning()` / `wanting()` starts (`downstairs.ts`, `coffeeTime.ts`) for sitting and coffee.

- Sort object keys before hashing, or harmless spread reordering will fail it. Keep array order.
- It won't catch lost object sharing (tick.ts promises to share what didn't change). Add a check that unchanged sub-objects stay `===`.

**Temporary render golden**
- No `toHaveScreenshot` or snapshot baselines exist.
- `createInnScene` runs in Node. For about 30 states, dump each object's name, visibility, rounded world matrix, geometry hash and material values. Sort by path, so moved construction code doesn't matter.
- For shaders and light, compare canvas pixels before and after with `getDrawing` (`e2e/helpers/innView.ts:233`).

## Coupling (Q5)

| Refactor | Test files affected | Verdict |
|---|---|---|
| Step functions to `(world, state, config) => state` | 6 import one that tick.ts uses: arrivals, newGuests, blackout, firstDay, shabbiness, makingUp. About 6 more call other tick helpers (`heldUp`, `keepPromises`, `seeOff`, `pressDoor`, `dumpBag`, `payEvening`). | Safe |
| `tick` signature | 55 import it directly | Keep |
| Split `innScene.ts` | 19 import only `createInnScene` (plus types); `newGame.test.ts:96` mocks the path | Safe if the path stays as a facade |
| `check.ts` as a schema | 47 import only `stateOf` | Safe; `check.test.ts` is the specification |
| `interactionsOf` | 44 | Keep signature |
| `sim/rooms` | 140, nearly all for `innWorld`; 5 files `vi.mock` that exact path | Don't move |
| `sim/state` / `sim/config` / `sim/world` | 185 / 201 / 137 | Don't move |
| `GameHud` | 8 | Safe |
| `createEars` | 4 | Safe |

- `stateOf` returns the same object (`toBe`) and must not walk payments repeatedly (`check.test.ts`, "looks at each payment only a few times"). A schema must keep both.

## Shared setup worth extracting (Q1), by value

1. **Silent ears.** The no-op block `rain(){} ring(){} mop(){}…crickets(){}` appears 13 times in 4 files: `sounds.test.ts` (10), online, seat, firstMorning. Every new continuous sound means 13 edits. One `silentEars` saves about 80 lines. Low risk.
2. **Empty room.** The literal `windows: [], lamps: [], scenery: NO_SCENERY…` appears about 14 times in 11 files (three in `talking.test.ts:71-125`; also keys, press, jobs, doors, interaction, walking, world, guests, view, oldHallway). `emptyRoom()` saves about 100 lines, and a new required `RoomMap` field becomes one edit. The hall/den coordinates (`DEN_X`, `inHall`, `inDen`) are copied in 4–5 of these. Share those, but keep each file's world.
3. **State helpers** in one `test/sim/states.ts`:
   - `PRESS`/`HOLD`: the press literal is in 29 files.
   - `guestOf` (13 files, 9 variants), `withGuest` (9 files, 8 variants), and `playerOf` (4 identical).
   - `step`: 25 files, with 11 copies identical.
   - Step loops: `run` (13 variants) and `after` (15).
   - `at` and `minutesOf` are re-declared in `mornings.test.ts:40` and `upAndAbout.test.ts:31`, though `saturday.ts` exports both.
   - Saves about 200–300 lines. **Trap:** some `run`s use `tick`, others `frozenTick`. Keep that choice per file, for speed.
4. **Still frame.** `{ previous: state, current: state, alpha: 0 }` appears 51 times in 25 files, and about 15 render files repeat create, dispose and `show`. Generalise `builtOnce` (`innScene.test.ts:127`) or `createStage` (`render/atWork.ts`). About 100 lines.
5. **"Needs no shape that wasn't there"** has 6 near-copies: `working:177`, `asleep:426` and `:615`, `cup:283`, `sitting:198`, `upAndAbout:277`. A `newShapesIn(scene, act)` helper keeps all six tests and saves about 45 lines.
6. **Small ones:**
   - `mount` in Report and Mortgage tests (13 identical lines).
   - `setVisibility` in `localGame.test.ts:23`, already in `fakeFrames.ts:51`.
   - `peakOf` in 4 audio tests.
   - The fake-network setup and `pass`, copied in menu, room, online and firstMorning.

## Files to split (Q2)

This helps navigation and merge conflicts, not line count. Move blocks verbatim, one file per commit.

- **`innScene.test.ts` (3364)**: first move its 212-line header to a helper.
  - Rooms and doors: 213–991
  - People: 992–1611
  - Lobby, litter and closet: 1612–2311
  - Keys: 2312–2818
  - Light: 2819–3208
  - Resources and cobwebs: 3209–end
  - Each file builds its own inn, so stop at 4–6 files and time it. Sharing one inn cut this file from 21 s to 4.5 s.
- **`talking.test.ts` (2213)**: move random play (1832–end, with its 100-line inn) out, then the guest who speaks first (1572–1831).
- **`check.test.ts` (1678)**: the core (74–916) versus per-feature blocks. Do this along with any schema work, matching its modules.
- **`rooms.test.ts` (1921)**: general rules over `SIZED_INNS` (135, 1146, 1261) versus particular rooms.
- **`menu.test.ts` (1668)**: saves and codes (155–700), with a friend (701–1374), joining and links (1375–end).
- Leave GameHud, hud, sounds and words whole unless their source is split.

## AGENTS.md violations (Q3)

These are few; `sturdy-tests-plan.md` did most of this.

- `rooms.test.ts:46-76` pins marker and door positions (`83200`, `80000`), so it restates the floor plan. Check order and alignment instead.
- `rooms.test.ts`, "has a price for each guest room", repeats the `CONFIG` values. Keep only "every room has one, the master's is highest".
- `words.test.ts:~64` expects exactly `182` texts. Use `lineIds.length + choiceIds.length`; now every new line edits it.
- `keys.test.ts:388-390`, `hud.test.ts:121,1082` and `guests.test.ts:280` use raw units within a room.
- The literal `3200` for a tile: 45 lines in 9 files, 23 of them in `innScene.test.ts`.
- Building the inn per test is essentially solved. The remaining extra builds test disposal or allocation and need their own inn.

## Duplicate or useless tests (Q4)

I found no block safe to delete. The price and `182` assertions above are the only ones I would weaken.

## Looks like a smell, LEAVE ALONE

- **`version.test.ts`** (1158 lines, one test): deliberately a tripwire for save compatibility. Don't generate `SHAPE` from the code.
- **Step counts in `guests.test.ts`** (103, 104) and **coordinates in `world.test.ts` / `walking.test.ts`**: they use the fixed `oldHallway.ts` or tiny worlds, so real floor-plan changes don't touch them.
- **`check.test.ts`'s long "refuses…" tables**: the only specification of what `check.ts` rejects.
- **The two random-play tests**: different invariants (guests and complaints versus contested keys).
- **The several starting inns** (quiet, calm, booked, allStay, hallwayStart): each isolates different rules.
- **Per-file `gameOf` / `gameWith`** (15 and 5 variants): same names, different setups. One helper would need many options.
- **`play.ts`** (802 lines): cohesive.
- **e2e helpers**: already shared, with only a few two-file copies.

## Suggested order

1. Temporary goldens.
2. `silentEars`, `emptyRoom`, `states.ts`.
3. Source refactors, with no test edits in the same commit beyond imports and signatures.
4. File splits, alongside the matching source split.
5. Assertion fixes.
