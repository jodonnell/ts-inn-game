# One inn, not five rooms

Asked for on 2026-12-20: the inn is one place, not rooms you jump between. A closed door hides what is behind
it, and an open one shows it. Opening a door is heard and seen. Approved the same day.

This replaces 6.1 of `graphics-upgrade-plan.md` (doors that open, with a fade between rooms): there is no
cut between rooms left to fade.

## Decided

- **Doors are opened and closed with E,** and stay as they were left. One can't be closed on someone standing in
  it. A guest opens a closed door and shuts it behind them, and walks through an open one and leaves it open, so a
  guest leaves every door as they found it.
- **What you see** is the room you are in, and every room that an open door joins to it, whole. A room behind a
  closed door isn't drawn, as no room but your own is now.
- **Walls are cut as now,** for the floor of the room you are in only. A room in front of you shows over its low
  wall. One behind your back or left wall shows through its doorway and over the top of the wall, as the camera
  looks down on it.
- **The camera** frames the room you are in, as now, and glides to the next one as you walk into it, rather than
  cutting.
- **The front door** stays as it is: guests come in by it, and nobody goes out. The doorway of a bathroom has no
  door, and is part of its room.
  (Later, `docs/done/trash-plan.md` item 4 opened the front door onto a street, for bags of rubbish.)
- **The inn is one map, with one coordinate system.** Walking, reach, distance, finding the way and drawing then
  work the same across a doorway as in the middle of a room, with no seams between rooms to convert across.
  Keeping each room's own coordinates would have changed less now, but every rule that looks across an open door
  would have had to convert.
- **Rooms are still written one at a time** in `rooms.ts`, each in its own tiles, with where it is in the inn.
  Building the world moves everything into the one map.
- **Which room someone is in** comes from the floor they stand on, so the rules about rooms ("the guest is in
  Room 2") and which rooms are drawn keep working.
- **Tests place things in a room,** with a helper like `inRoom("room-2", 9, 11)`, rather than in the inn's
  coordinates, so they stay readable and don't change when a room moves.
- **Saves are converted once,** by an upgrade that moves every saved place into the inn's coordinates. Nothing
  else knows the old maps.
- Highlighting what E would act on is a separate plan, for later.

## The floor plan

x goes right, y goes down, and the camera looks from the bottom right, as now. `D` is a door, `F` the front door,
and `=` the front desk. One character is a tile.

                                                street
         #############    ###################### v
    ######...........######...........#........#
    #....#...........#....#...........#........#
    #....#...........#....#...........#.MANAGER#
    #.bath...........#bath............#........#
    #....#...ROOM 1..#....#...ROOM 2..#........#
    ######...........######...........##DD#######FF###
         #...........#    #...........#..............#
         #...........#    #...........#..............#
    ########DD###############DD########..............#
    #.................................#=======.......#
    #.................................#...desk.......#
    #.............HALLWAY.............D.....LOBBY....#
    #.................................D..............#
    ###################################..............#
                                      #..............#
                                      #..............#
                                      ################

- **The lobby, the manager's room and the guest rooms keep their sizes and furniture.** The lobby's doors stay
  where they are. Each room is placed so that its door meets the one it leads to.
- **The guest rooms are north of the hallway,** so their doors move from their back walls to their front walls.
  Their beds, wardrobes and windows stay on their back walls. Room 2 is built like Room 1, and its bathroom's
  window goes, as it would look into Room 1.
- **The manager's room is north of the lobby,** behind the desk, so its door moves from its back wall to its front
  wall, at its left end. Its window on the left goes, as it would look into Room 2, and the players' starting
  spots move off the new way to the door.
- **The hallway is twice as long,** 33 tiles, to reach both rooms. Its windows on its back wall go, as Room 1 and
  Room 2 are behind it now. It gets a window at the west end, as now, and more on its walls to fill the length.
- **The lobby's window on its left wall at the top goes,** as Room 2 is behind it.
- The space between the bathrooms and the hallway is wall, as it is now outside every room.

## Items

Each is a PR, test first. The story tests for one and two players (`test/sim/story.test.ts`) pass after
each.

- [x] 1 **Doors in a front wall.** One can be in the wall at the front of a room, facing north, and is drawn in
      that low wall, cut like a door in a right wall. No room has one yet: a test world shows it.
- [x] 2 **One map.** The five rooms are moved into one map, apart from each other as they are now, so nothing
      touches yet. A place has no map of its own anymore, and the room it is in comes from its floor. Tests use
      `inRoom`. Doors still take you to the other side at once, and only your own room is drawn, so the game plays
      exactly as now. `VERSION` and `SAVE_VERSION` go up, with an upgrade that moves every saved place.
- [x] 3 **The floor plan.** The rooms are placed and changed as above. Building the world checks that no
      room stands on the floor of another, though two may share a wall. A test of the inn checks that each door
      meets the one it leads to in one wall, as test worlds still have rooms far apart. Doors still take you
      across at once. Saved games upgrade: anyone standing in something now moves to the nearest free spot.
      The manager's daybed moved up a tile, so the starts are clear of the new door.
- [x] 4 **Doors that open and close.** Every door is open or closed, in the state, and starts closed. E opens or
      closes the nearest one, and the hint says "Open the door" or "Close the door", in English and Spanish. A
      closed door blocks the way like a wall, and an open one is walked through into the room beyond: nobody
      jumps anymore. Guests open and close doors as decided above, and wait if someone stands in one they would
      close. `VERSION` and `SAVE_VERSION` go up, with an upgrade that closes every door. The picture shows a door
      open or closed, still with only your own room. Someone who now stands in a front doorway keeps a key
      they carry in sight: the key test in `test/render/innScene.test.ts` stops leaving doors out, and the
      doorway posts get lower or thinner if they hide it.
      Done so: a door with no doorway, in made-up test worlds whose rooms are apart, is still crossed at once
      by guests. Each door's leaf turns on its hinge, ready for item 6, and the doorway posts are lower.
- [x] 5 **Seeing through open doors.** Your room is shown, and every room an open door joins to it, lit as
      usual. The camera glides into the room you walk into. A room comes into view as its door opens, and goes as
      it closes. `scripts/perf-inn.mjs` is no slower than before with every door open, or the view lowers its
      quality for it as it does now.
      Done so: shadows fall only in the room one is in. With every door open the hallway takes about twice as
      long to draw (13–14 ms a frame against 5–6, on an M-series Mac); the quality steps down where that is too
      slow. Left odd: dark ground shows in the gap between the bathrooms and the hallway, a neighbour's tall wall
      can hide a corner of one's floor, and the outer side of a low front wall takes the colour of one's room.
- [x] 6 **The door swings, and is heard.** It swings open or shut in about half a second, and creaks open and
      latches shut. Both sounds are made by a new `scripts/make-door.mjs`, as the others are. Both players hear a
      door they are near, or one in a room they see. Reduced motion: it opens at once, with the sound.
      Done so: "near" is within 4 tiles, through walls. The latch sound starts as the door does, with a soft
      breath of air, and clicks as the swing ends. While a door swings shut, the doorway behind it is dark, as
      the room beyond goes from view at once. Which rooms one sees moved to `src/sim/doors.ts`, for the ears too.
- [x] 7 **The docs.** `ARCHITECTURE.md` says the inn is one place, and 6.1 of `graphics-upgrade-plan.md` is
      ticked as replaced.

## Still to decide

- Whether the hallway gets anything new to fill its length, or only more of what it has: a bench, pictures, a
  window at the east end over the lobby door.
- Whether the gap between the bathrooms and the hallway becomes a linen cupboard later, or stays wall.
