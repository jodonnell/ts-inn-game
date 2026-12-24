# Saves and tests that survive a new floor plan

The inn will get many more rooms, and Claude lays them out, so the floor plan will change often. Today each
change costs more than it should: in `docs/done/one-map-plan.md`, items 3 and 4 broke 84 and about 150 tests, and
games saved before a change need an upgrade written by hand.

## What was measured

On 2026-12-20, every room was moved one tile right and one down (`at` in `src/sim/rooms.ts`), which changes no
rule. 63 of 3,035 unit tests failed:

- 53 in `test/save/version1-3.test.ts`, and they are right to. Saves keep everyone's place in the inn, and the
  upgrades write out where each room was (`CORNERS` in `src/save/format.ts`). Once a room moves, a game saved
  before has people where the room used to be: in a wall, or another room.
- 2 are the game's fingerprint (`test/net/version.test.ts`, `test/save/version.test.ts`), which should fail.
- 8 pin places in the inn as numbers: 3 in `test/sim/walking.test.ts`, 3 in `test/render/room.test.ts`, 1 in
  `test/render/walls.test.ts`, 1 in `test/sim/story.test.ts`.

`test/render/innScene.test.ts` takes 35 s, the slowest file, as 34 of its tests build the whole inn again.

## Items

- [x] 1 **A save keeps places by room.** Players, guests and mud are written with their room and their place in
      it, and read back into the inn as it is then. A game saved before a room moved opens with everybody in
      the same spot of the same room. Raise `SAVE_VERSION` with an upgrade; old saves still open.
      *Done:* saves are version 5, with `place: { room, x, y }` from the room's top left corner, and mud in the
      room its middle is in (`src/save/byRoom.ts`). Saves of version 4 and before are read by the floor plan of
      their time, written out in `src/save/format.ts`. With every room moved a tile, 1 of 258 save tests fails,
      the fingerprint, against 53 before.
- [x] 2 **Nobody opens a save stuck.** Someone whose place, once read, is in a wall or furniture (as that
      room was changed) is put on the nearest floor of their room they can stand on, and mud on nothing is
      dropped. A test changes a room's furniture under a saved game.
      *Done:* as a save is read into the inn (`placedInInn` in `src/save/byRoom.ts`), whoever can't stand where
      they were, with the doors as saved, goes to the nearest spot of their room where they can. The doorway of an
      open door is no wall (`isStuckIn` in `src/sim/walking.ts`). Mud whose middle isn't in its room any more, or
      is under furniture or a fixture, is dropped. Tests in `test/save/stuck.test.ts`.
- [x] 3 **The inn may move.** A test plays the story in the inn moved by a few tiles, and expects the same
      endings. The 8 tests above find their places from the world instead of numbers.
      *Done:* `test/sim/movedInn.test.ts` plays the stories of `test/save/stories.ts` (the guest moved from room
      2 to room 1, alone and with a friend) and one where the guest is turned away, in the inn moved 4 tiles
      right, 2 down, and both, and expects the same end, everybody in the same spot of the same room. The story
      helpers (`test/sim/play.ts`) take the world, and find their way on a grid from the inn's corner, not from
      0, 0, or a move by a part of a step changed the ways they found (the 1 story test above). 2 more tests in
      `test/render/innScene.test.ts` pinned places. Two sight tests (heads in `test/render/room.test.ts`, keys
      in `innScene.test.ts`) checked spots right on the edge of furniture or scenery, which rounding hid or
      not as the inn moved: a spot counts as seen if it or one a hundredth of a tile beside it is
      (`nearlyInSight` in `test/render/looking.ts`). Tried with every room moved by (1,1), (7,2), (9,7), (3,2),
      (5,0), (0,4), (2,7), (7,3), (11,5), (4,9), (13,1) and (6,11) on the whole suite, where only the
      fingerprints fail but at (13,1), before the last fix; and by (1,0), (0,1), (2,3), (3,5), (5,9), (6,1),
      (8,4), (10,2), (12,6), (13,1), (14,3), (1,10), (9,7), (7,2), (15,15) and (3,13) on the files that failed
      once, where all pass.
- [x] 4 **The inn is built once per file.** Tests in `test/render/innScene.test.ts` that only look share one
      built inn; those that change it build their own. The file takes under 15 s alone, with no test lost.
      *Done:* the file takes 4.5 to 4.6 s alone, against 21.3 to 21.5 s before, with the same 118 tests. One
      inn is built, and one with a room's name, when first asked for (`builtOnce`). Each time a test asks, it
      is shown first with only someone else in it, long after any step of a test, so that nobody is left of
      the test before and doors, keys and people go on from nothing. Without that, 6 to 9 tests fail in a
      shuffled order; with it, none in 10 seeds. Those that change the quality, show everything, free the
      inn, count what is made in it, or build another floor plan, build their own (14 inns).

