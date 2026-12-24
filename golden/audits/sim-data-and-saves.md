I read all the files in scope, plus tick, state and housework. Nothing was run. "Saved" figures are my estimates of net lines.

## Do these, best value for risk first

**1. One table for loose carried things (~150 lines saved; low-medium risk)**

`bags`, `towels`, `cups` and `linen` repeat the same logic:
- **Find what is in hand:** `at.kind === "carried" && at.by === playerId` is at linen.ts:84, towels.ts:31, cups.ts:33 and litter.ts:274 and 419. The negated form is at litter.ts:523 and 601.
- **Remove by id, 6 times:** laundry.ts:235 `without`, cups.ts:75 `without`, litter.ts:524, linen.ts:166, towels.ts:162 and 213.
- **First free id:** linen.ts:113, towels.ts:39, cups.ts:71 (cups also reuses the oldest one lying about).
- **`isBag / isTowel / isCup / isLinen` chains, 4 times:** litter.ts:259 `whereIs`, 308 `kindOf`, 540 `sizeOf`, 561 `withWhereabouts`. `litterIn` (230-243) is a fifth per-kind list.
- **Deliver to a guest:** towels.ts:141 `bringTapOf` and cups.ts:110 `serveTapOf` differ only in the names.
- **Check and save:** check.ts:812-829 and 831-854 are near copies. So are byRoom.ts:475-484 and 486-492.
- **The five-record `Pick`** is retyped in litter:136, talking:84, strewing:14, faults:8, and (from grep) minding:37, panic:50, guests:46, makingUp:37 and 74.

Add `loose.ts` with `LOOSE = { bags: {sizeOf, kindOf}, … }`, the `Carriables` type, `heldIn`, `without` and `firstFree`. Keep `is` and `count` by spreading.

Traps:
- Iteration order differs on purpose or by accident: `allCarriedBy` goes litter, bags, linen, towels, cups (litter.ts:272), while `litterIn` goes bags, towels, cups, linen. Preserve both.
- Don't merge the state's records. That changes the save format.
- Don't fold in `litter` itself. It has world-defined sizes and `putAway/used/inWash`.

**2. Let modules own their reducers (~70-90 lines saved; low-medium risk)**

`settle` (tick.ts:255-386) handles all taps with mixed signatures: `playerId` or `player`, and `step`, `step + 1` or `state`. housework.ts:88-115 and 200-227 dispatch many of the same taps again for Sally, with a `lastStep` adjustment.

- Use one signature: `(world, current, tap, by: {id, place}, before: {step, playFrom, power}, config)`.
- Make `settleThings` cover litter, towels, cups, linen and laundry, used by both `tick` and housework. Add `settleTalk` in talking. `tick` keeps about 8 cases.
- Put `settleThings` in a new file. litter → cups → wishes → talking → faults → litter is already a runtime import cycle (litter.ts:2 needs only `isUsedCup`). Item 1 can break it.
- Keep the player order and the visitor check first (tick.ts:270).
- The switch is exhaustive today, because `default` must narrow to `KeyTap`. Keep that property.

**3. Split check.ts and tidy it (1315 lines; ~60-90 saved; low risk)**

It is **already** a combinator schema (133-184), and `Fields<T>` makes a missing field a type error. A new schema library would save little: most of the file is cross-field rules, not repeated types. Worth doing:
- `perId(ids, is)` for the 6 hand-built `recordOf(Object.fromEntries(...))` at 1000-1058.
- Named ranges: `MOST_DAYS * MINUTES_PER_DAY` appears on 17 lines and `whole(0, MOST_STEPS)` on 19. `isMinute` exists only from line 652.
- Split into combinators, fields (411-1085), likely guest (273-405) and whole state.
- Break the 160-line `&&` (1152-1313) into named predicates by topic, so a failure can be located.
- `stateOf` rebuilds every validator on each call, and net/messages.ts:79 calls it per state message. Cache the validator per world and config. I haven't measured the gain.

**4. Split talking.ts (911 lines; ~15 saved; low risk, mostly moves)**

At least 25 other src files import its general helpers. It holds five topics:
- `hearing.ts`: `isWithinTiles`, `heardFar`, `heardAt` (436-460, 851-911). The falloff formula is duplicated at 868-871 and 907-910.
- `speech.ts`: `sentenceSteps`, `lineSteps`, `isSaidBy`, `isAsked`, `hushed` (669-720).
- `freeRooms.ts`: 66-118 and `keptRoomOf`.
- `standing.ts`: `bodyOf` and the counter (49-58, 205-248).
- The conversation itself stays.

Also add `changeGuest(guests, id, change)`. The map-one-guest pattern is at talking 573, 618, 640, 653, 664, towels 242, cups 160, mice 79, bitten 216, phone 164.

**5. dialogue.ts: put sentence lengths on the lines (~165 saved; low-medium risk)**

Each id is listed three times: the union (9-227), `DIALOGUE` (376-567) and `SENTENCE_LENGTHS` (576-743). Of the `DIALOGUE` entries, 86 are only `{ choices: [] }` and 40 only add `isShouted: true`. Use `plain(29, 14)` and `shouted(24)`. Keep the `LineId` union: its comments are the documentation, and deriving it is circular through `next`.

**6. Split world.ts (961 lines; ~20 saved; low risk)**

It mixes plan and world types (1-425), builders (427-607), a 212-line validator (636-848) and runtime queries (850-889). Move the builders and validator to `buildWorld.ts`. 126 src files import `world`, so keep types and queries there. Dumpster, can and rail are each handled separately at 561-563, 583-585, 603-605 and 758-769; loop over them.

**7. Split config.ts by topic (1338 lines; low risk, wide diff)**

- It is one 777-line type (88-864) and one 473-line value (866-1338), so each number and its explanation sit about 800 lines apart.
- Make slices (guests, lobby, laundry, goose, mouse, firstDay, ending…), each with its type beside its value, composed into the same flat `Config`. Paths such as `config.goose.speed` must not change; tests override them.
- `shoutEarshot` (680) is `HeardFar` spelled out again.
- I found no dead values. `storm.firstStrikes` is empty in the game but tests use it.
- Misplaced comments: 1081 "20 by 14 px" belongs to `towel` (1087), and 1162 "Room 1 is the master bedroom" belongs to `roomPrices` (1179).

**8. rooms.ts guest rooms (~50 saved; low risk)**

The entries at 1029-1076 repeat five identical fields. Only key x, label, sleepers, mouse and reservation differ. Lines 973-1003 are similar. Add a `guestRoom(n, {...})` helper and keep the key order, because rules use `Object.keys(guestRooms)`. The file has no validation, only data and small builders.

**9. byRoom.ts (703 lines; ~25 saved beyond item 1; medium risk)**

- `miceInInn` (519) and the mice writer (427-439) redo what `withPlaces` (170) does.
- `noBins` and `emptyCans` (378-391) are one function, and state.ts:927-936 and check.ts:1018-1031 walk the same rooms.
- Splitting mud rows and guest rows into their own files is reasonable.
- It doesn't duplicate check.ts: it decodes, then check validates.
- Output bytes must stay the same, or `SAVE_VERSION` must rise.

## What a change touches today

**One optional Guest field:** two compulsory places, state.ts:343-688 and check.ts:536-651, plus the rule that sets it.
- If impossible combinations matter: check.ts:287-405.
- If every guest has it: opening.ts:47 area, arrivals.ts:28 area, visitor.ts:137 area, and usually byRoom.ts:94 or 151.
- If it costs stars (as `doorLeftOpen` does): config.ts:627 and 1197, check.ts:251, stays.ts:23, 43 and 62, words.ts:687 and 1414.
- Versions: save/format.ts:14, net/hello.ts, and version.test.ts.

**One new carried kind:** the commit that added cups (ba81dc3) touched 32 src files, though that included the whole coffee-request feature. The carrying part today:
- state.ts:804-825 and 937-940
- litter.ts:29-40, 136-170, 204-319, 540-581, 589-594, 636-640
- check.ts:1032-1035, 1089, 1140-1143, 1246-1255
- byRoom.ts:472-492 and 694-697; swap.ts:44-48
- tick.ts:116-133, 228-248, 261, 345-362, 381-382
- interaction.ts:58-74 and 183-238; housework.ts:137
- the `Pick` lists in item 1
- render/innScene.ts:826-965, render/goals.ts:237-239
- ui/hud.ts:641-712 and 835-875; ui/words.ts near 727, 778, 802, 1457, 1508, 1532

Items 1 and 2 should cut the sim and save part to about five places.

## Likely bugs (fix separately from the refactor)

- **A bag can vanish (from reading, not reproduced).** `takeOut` (litter.ts:453) names a bag by room and step, with no collision guard. `emptyCan` has one (509) and explains why. In one step, player A takes out the bag, player B throws something in, and Sally finishes `takeOut`. She uses `lastStep`, so the id is the same and hers overwrites A's. It needs two players and exact timing. Fix: add the same `Object.hasOwn(bags, id)` guard.
- **Weak checks.** `pileUp` accepts negative numbers (check.ts:1044 `isWhole`). `goose.since` and `helpedAt` aren't held to `<= step`, unlike most such fields. I didn't trace any harm.

## Looks bad, leave alone

- **`keyOf({ a: 0, b: 0 })` in check.ts:** it makes the compiler demand every member of a union. An array wouldn't.
- **Deriving the state types from the validators:** ranges depend on world and config, and you would lose the field docs in state.ts.
- **The four room layouts and their landings (rooms.ts:229-475, 566-673):** many front values are the back ones minus 6 tiles, but there are hand-tuned exceptions (for example 590 and 617).
- **The order of `tapTarget` (interaction.ts:170-252):** the order is the rule. Splitting it hides the priorities.
- **The washer and dryer table, keys.ts, press.ts, reach.ts, money.ts, shop.ts, report.ts, code.ts, storage.ts:** small and clear.
- **Mud and guest rows in byRoom:** odd, but they keep save codes short.

Suggested order: bag fix, 1, 2, 3, 4, then 5-9 in any order.
