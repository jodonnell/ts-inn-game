# Five guest rooms

Asked for on 2026-12-21: five guest rooms, not two. Along the hallway from the lobby, the left side is the
supply closet, then a room, then another; the right side is three rooms.

**Renumbered on 2026-12-21.** The rooms are now numbered from the lobby on: 1, 3 and 5 on the north side, 2 and 4
on the south. This plan, and every other one from before then, uses the old numbers. Old to new: 1 is 3, 2 (the
master bedroom) is 1, 3 is 5, 4 is 2, and 5 is 4.

## Decided

- **"Left" and "right" are as you walk in from the lobby,** going west. The right side is north of the hallway,
  where Room 2 and Room 1 already are. The left side is south, where the supply closet is.
- **Room 3 is north,** west of Room 1, built like it, with its bathroom on its left. Rooms 4 and 5 are south,
  west of the supply closet: Room 4 next to the closet, Room 5 past it. Room numbers follow the order the rooms
  were added, so Rooms 1 and 2 keep their names, keys and prices.
- **The hallway gets longer,** to the west, to reach Room 3. Its window stays at its west end. The whole inn
  moves east, so that no corner ends up at a negative x. Every room is still placed so its door meets the one it
  leads to.
- **The south rooms face the north ones.** Their door is in their back wall, which is the hallway's front
  wall, as the supply closet's is. Their bathrooms are on their left, as the north rooms' are. Their wardrobe, bed and
  nightstands still stand along their back wall, the wall the camera sees, with the door at its left end as in
  the north rooms.
- **Windows only where they would look outside.** A south bedroom has none: its back wall is the hallway, and
  its front wall faces away from the camera, where nothing is drawn. Pictures hang there instead. A bathroom
  gets a window only if its left wall is an outside wall (Room 3's and Room 5's). Room 1's bathroom loses its
  window, as Room 3 is behind it now.
- **Rooms 3, 4 and 5 cost 50, as Room 1 does, and start made up.** They are like Room 1, not like the master
  bedroom. The desk talk stays as it is: Room 1 or the master bedroom is offered, and any key can be handed
  over.
- **Five keys hang on the rack** behind the desk, in the order of their numbers, all within reach from behind
  the counter.
- Each item raises `VERSION` and `SAVE_VERSION`, with no upgrade: old saves are refused.

## The floor plan

Not to scale. x goes right and y goes down; the camera looks from the bottom right.

    ######.........######.........######.........######
    #bath#..ROOM 3.#bath#..ROOM 1.#bath#..ROOM 2.#MANAGER#  street
    ########DD###########DD#############DD##########DD####FF##
    #................................................#...........#
    W.................HALLWAY........................D...LOBBY...#
    #................................................D...........#
    ######DD##############DD##############DD#########...........#
         #bath#..ROOM 5.#bath#..ROOM 4.#CLOSET#      #...........#
         ######.........######.........#######       #############

## Items

Each is a PR, test first. The story tests for one and two players (`test/sim/story.test.ts`) pass after each.

- [x] 1 **Room 3, north of the hallway.** The hallway is 17 tiles longer, to the west, with Room 3's door in
      its back wall, a cabinet to the right of the door, and more lamps and pictures along the new length. The
      whole inn moves 17 tiles east. Room 3 is built like Room 1, with a window in its bathroom; Room 1's bathroom
      loses its window. Key 3 hangs on the rack, Room 3 costs 50, and it starts made up. Guests given its key go
      there and settle, and it is drawn, lit and framed by the camera as the other rooms are.
      Done so: the hooks hang 0.6 tiles apart, so five fit before the end of the desk, and a press under a
      hook whose key is gone takes the next one in reach. A guest offered another room at the same price is no
      longer told "You get 0 back".
- [x] 2 **Rooms 4 and 5, south of the hallway.** West of the supply closet: Room 4 next to it, Room 5 past it.
      Each has its door in its back wall, the hallway's front wall, and its bathroom on its left. Only Room 5's
      bathroom has a window. The bedrooms have no windows, and pictures on their back walls instead. Keys 4 and
      5 hang on the rack, both cost 50, and both start made up. Guests given their keys go there and settle,
      and they are drawn, lit and framed by the camera as the other rooms are.
      Done so: their hallway door is a tile further left than the north rooms' (x 7 to 9), so the wardrobe hides
      none of it, with the wall lamp left of it. A picture hangs over the bed where the north rooms' window is.
      Key 5 is pink, with a 5 of its own. The online test's wanderer gets 180 seconds, not 120, to reach 15
      rooms.
- [x] 3 **The south doors, seen from the hallway.** A door in the hallway's front wall is only a low stub, as
      that wall is cut for the camera, so nothing over it shows: Rooms 4 and 5 have no number from the hallway,
      and their "Do not disturb" card never shows, so a player walks in on a settled guest unwarned and loses a
      star. Each door in the hallway's front wall that leads to a guest room gets its number, with the key's
      colour, where it is seen from the hallway, and the card hangs there too while the guest wants quiet, as on
      the north doors.
      Done so: the number and a smaller card are on the face of the low leaf the camera sees, so they turn
      away with the door when it opens. The supply closet's door gets neither. Only looks change, so the
      versions stay.
