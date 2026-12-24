All 34 files were read in full. No tests or tsc were run, so equivalence claims come from reading. Bare filenames are under src/sim/. Line savings are estimates.

## 1. How a step fits together

**Signatures** (W = world, C = config; "slice" = a `Pick<GameState>`)

| Returns | Steps |
|---|---|
| Whole state | stepMaid, stepMorning, stepGoose, stepFirstDay, stepEnding (all `(W, state, C)`); wakeUp `(state, C)`; stepScene `(state, inputs, C)`; stepRooms `(W, guestsBefore, T, C) => T` |
| `guests` only | stepMouseSeen, stepMinding, stepShabbiness, stepShouts, stepSurprise, stepQuarrel `(W, slice, C)`; stepWishes, turnMeters `(slice, C)`; stepToilets `(W, slice, worked, C)`; disturbGuests, startleGuests `(W, playersBefore, slice, C)`; stepPassing `(W, before, after, C)`; stepLeftOpen `(W, before, pressedDoors, after, C)`; turnRestless `(guestsBefore, slice, C)` |
| `guests` + `random` | stepSitting, stepDays `(W, slice, C)`; stepOutings `(slice, C)`; stepSleepers `(W, before, after, C)`; stepSinging `(W, guestsBefore, slice, C)` |
| Other partials | stepCoffee: guests, fixtures, random. stepArrivals: guests, arrivals, random. stepMice: guests, doors, mice. stepCheckOuts: guests, keys, payments, fixtures, litter, laundry. stepGuests: guests, mud, doors, keys. stepPhone `(W, phoneBefore, after, C)`: phone, players, guests. stepJobs: fixtures, mud. stepPower: power, laundry. stepWebs: webs, random |
| One other field | stepBoards, stepFire, stepBlackout (players) |
| Per player | stepReader, stepInBed, stepYelp, stepTalk, stepPress |

**One shape?** Plain `(world, state, config)` is not enough. This is:
`(world, state, moment, config) => GameState`, with `moment = { before, pressed, beforeWalk, worked, workers, minutes }`.
Keep the narrow `Pick` signatures, since they document what each step reads. Wrap them with small adapters that merge the returned slice.

**Where a naive pipeline would change behaviour**
1. **Two clock conventions.**
   - Everything up to and including stepGuests gets the OLD `step` and adds 1 itself. Everything after `walked` (tick.ts:516-540) gets the new one.
   - Bumping the clock early double-counts. It also shifts raw old-step reads: `isBellTaken` (guests.ts:195), `isStoppedShort` (guests.ts:391), `isSleptIn` (routine.ts:139), `runsTo` (panic.ts:133).
   - Keep two ordered lists with the bump between them.
2. **stepFire** (tick.ts:531) tests `isFireLow` at the old clock, but stamps `fed` with the new minutes.
3. **keptRoomOf and keepPromises** use the old state (tick.ts:263, 433, 436).
4. **stepSleepers** compares old doors with the doors after players act but before guests do (waking.ts:47). It must stay before stepMice and stepGuests.
5. **stepLeftOpen** needs three door states: old, `settled.doors`, and final (tick.ts:557).
6. **stepRooms** compares against `out`, the guests after arrivals but before walking, NOT `state.guests` (tick.ts:541).
7. **withCupsLeft** compares `state.guests` with `out` (tick.ts:525).
8. **Old players, guests, mice or phone** are read by disturbGuests, startleGuests, stepSinging, stepPassing, stepPhone, turnRestless and seeOff.
9. **withBedsMade** needs fixtures from before and after stepJobs (tick.ts:449).
10. **Random order** is sleepers, sitting, coffee, days, outings, arrivals, rooms, singing, webs. Reordering changes every seeded game.

**Types hide extra keys.** stepMice returns its whole accumulator typed as `Changed` (panic.ts:488-516). stepCoffee:227 and stepPhone:128 return their whole input when the world lacks the machine or phone. So `...panic` at tick.ts:511 also overwrites `fixtures`. That is harmless today, but fragile while the chain is hand-threaded.

## 2. Ranked: do these

**A. Pipeline for stepPlay** (high value, medium risk). tick.ts:411-576 is 166 lines and could be about 70.
- Do the tail first (tick.ts:542-575, 22 calls), which is nearly mechanical.
- Then the head, threading `{...state, ...settled, ...jobs}` instead of hand-picked slices.
- First add a characterisation test: hash the state over several seeds and scripted inputs, across days 0-3. I saw no whole-game golden test, though I only searched by name.

**B. Split tick.ts** (high value, low risk). Move `stepPlayer` (100-221) and `settle` (223-386) into their own files. tick.ts drops from 596 lines to about 200.

**C. Clock helpers** (high value, low risk).
- `minutesAt(playStepAt(...))` appears 39 times in about 30 files. At least 10 of those are the "+1" form.
- Add `timeOf(state, config)`, `timeAfter(state, config)` and `todayOf(state, config)`.
- `now - day * MINUTES_PER_DAY` appears 6 times: bedtime:43, clues:45, coffee:82, outings:91 and 190, phone:133. Name it distinctly from `minuteOfDayAt`: this one runs past 1440 after midnight.
- Mostly clarity; about 40 lines.

**D. One "drop the line once it's said" helper** (high value, low risk).
- `hushed(guest, step, config)` is copied four times, differing only in its line list: minding:101, outage:59, makingUp:148, pileUp:81.
- It is also inlined in surprise:144-148, wishes:119-124 and mouseSeen:42-44.
- Use `withoutSaid(guest, lines, step, config)`. Saves about 35 lines.
- Leave coffee `goOn` and passingBy `arrived` out: they drop the line without waiting for it to end.

**E. Split guests.ts** (507 lines; medium-high value, low risk).
- Walking (58-165) goes to its own file; panic.ts and maid.ts import guests.ts only for that.
- Patience (236-295, 435-447) goes to its own file.
- `disturbGuests` (473-507) goes to intruding.ts, beside startleGuests and the predicates it uses.
- Fix imports in test/sim/ways.test.ts and test/sim/makingUp.test.ts.

**F. Split state.ts** (medium value, low risk). Keep types there; move `GameOptions`, `firstLaundry` and `createGame` (about the last 130 lines) out. The types file then has no runtime imports of arrivals, opening or strewing.

**G. Split morningAfter.ts** (1015 lines; medium value, low risk). The layout and plan (roughly lines 60-655, cached per world) and the per-step queries meet only at `plannedIn`.

**H. Exact duplicates** (medium value, very low risk; about 60 lines).
- `widerBy`: housework:523 equals ways:59.
- `isInSuite`: panic:227 equals intruding:46, but takes a mouse.
- Euclidean distance, five copies: ways:72, scurrying:64, morningAfter:129, children:82, mud:83.
- Replacing one guest in a list, about 8 times: checkingOut:127, guests:380, makingUp:175, panic:496, sitting:186, quarrel:74, talking:397, surprise.
- Putting a player in a talk, 3 times: phone:71, talking:424, visit:129.
- `type Drawn = {guest, random}`, 3 times (outings, sitting, waking), plus `Served` in coffee.
- "Anyone talking to them, phone included", 4 times: routine:113, minding:96, outage:79, kindWords:41. Give it its own name; `isTalkedTo` excludes the phone.

**I. `goalOf` (guests:298) and `endOf` (passingBy:108)** are nearly one function (low-medium value). The real difference is bringKey: a free spot versus the bell. Pass that in. Saves about 10 lines.

## 3. Guest: 71 fields, 51 optional

Clean clusters:
- **What pleased or bothered them (14):** noCoffee, lateWish, madeUp, notMadeUp, disturbed, wantedQuiet, heardSinging, ignored, sawLitter, sawMouse, gooseBit, sawCobwebs, sawBrokenFloor, doorLeftOpen.
- **Day plan:** decided, outing, walked, shift.
- **Mud:** wet, mudLeft, hallMud, sinceMud.
- **Desk:** waited, unanswered, answer, kept.

**Recommendation: group the types, not the data.** Declare `Guest = Identity & Meters & DayPlan & AtDesk & Tracks & StayRecord & ...`. Nothing changes at runtime, and functions can ask for `DayPlan` alone.

Nesting the data is not worth it:
- The 14 stay fields alone have about 240 mentions in 22 src files and 382 in 42 test files. This is a word search, so it includes same-named reasons and comments.
- Every write becomes a nested spread.
- SAVE_VERSION is 75, and format.ts:98-99 rejects older saves with no migration, so all existing saves would die.
- Much of check.ts's cross-field logic crosses the clusters anyway.

If one cluster is ever nested, make it the stay record.

## 4. Leave alone
- **Four or more "before" parameters:** real edge detection, not clutter.
- **`waking.wake` and `singing.wakeUp`:** look alike, but only one counts `woken`, which costs stars.
- **`isInOwnRoom` (makingUp:43) and `isGuestIn` (housework:458):** they treat bathrooms and doorways differently.
- **stepPhone's mutable `let`s** (phone:119-281): long, but draw order is delicate and it is self-contained.
- **`settle`'s switch:** move it, don't turn it into a table; it is exhaustive and order-sensitive.
- **panic.ts, housework.ts, routine.ts, waking.ts, walking.ts, whereTo.ts:** each has one coherent job.
- **`shared(...)` wrappers:** they preserve identity, and walking.ts:87 caches on `doors` identity.
- **`causesOf`** (stays:40): repetitive, but its order is meaningful.

## 5. Suspected bugs
No confirmed serious bug. Fix these separately from the refactor:
- **cobwebs.ts:43 (small, likely):** `isSeen` counts players who are `away`, so someone who dropped out in a room stops its cobwebs returning. makingUp:201, intruding `isSomebodyIn` and panic:396 all skip `away`.
- **tick.ts:592-594 (probably harmless):** the extra night steps run only stepPlay, skipping stepGoose, stepFirstDay and stepEnding. It looks safe because the goose and first-day events should be over by bedtime. The pipeline should keep this explicit, with a comment.
- **stepEnding.ts, `heldUp` (unsure, tiny):** it shifts `wants`, `tipsy.hushed` and `rings` by a step, but not `doorLeft` or `helpedAt`, which are also step-based. Those keep running while the inn is frozen.

**Order:** golden test, then D, H and C, then B, E, F and G, then A (tail, then head), then the Guest type grouping.
