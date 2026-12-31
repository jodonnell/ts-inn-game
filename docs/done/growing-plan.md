# The inn keeps growing: plan

The user's wish: "the inn can keep expanding. You can do renovations, add a new wing, add floors. It just keeps getting
bigger until there are 1000 rooms." Money may go on getting tighter each day, as there is always more to build.

What runs short is not rooms but the hands of the players: see `docs/done/money-count.md`. So each step that adds rooms also
adds somebody to look after them, and what players do changes as the inn grows.

In a game with a town nothing of this is bought. The wing is built by hand there, and the floors are left out for now: see "What is built
by hand" in `docs/done/town-plan.md`. All below is the classic game.

## Step 1: the east wing

- [x] 1.1 **A wing is data.** `WINGS` in `rooms.ts` lists each wing: where it joins the inn, its hallway, and its rooms,
      with those that are boarded up as it opens. The inn before that has none of its rooms: once a wing is open, the
      world itself is a bigger one (`worldOf` in `wings.ts`), so no other rule needs to know about wings.
- [x] 1.2 **It is bought in the shop**, on the shelf for repairs. Building takes two days. Its door off the lobby is
      boarded up until then, with a sheet over it and a note of the day on which it opens while they build.
- [x] 1.3 **Five rooms, 6 to 10.** Rooms 6, 7 and 8 open filthy, and are made up as any. Rooms 9 and 10 are boarded up, and
      repaired one after the other, as Rooms 4 and 5 are. _The user's numbers: 3 open, 2 boarded up._
- [x] 1.4 **Ten keys.** The wing has a rack of its own, on the wall to the left behind the desk.
- [x] 1.5 **A cleaner for the wing**, hired by the day as Lyle is: Ramona. She makes up whole rooms, but only those of the
      wing.

## Step 2: floors, and the first one above

- [x] 2.1 **A floor is data, as a wing is.** It is one more entry in `WINGS`, with its hallway, rooms, keys and cleaner. In
      place of the room whose wall it joins it says which hallway it is `over`. So the state, the shop, the days of
      building, the repairs and hiring go on as with a wing, and the next floor is again one more entry.
- [x] 2.2 **Each floor has a stretch of the map of its own**, 96 tiles further down than the one below. So no rule needs a third
      number for a place, and whatever goes by how near two places are finds nothing of another floor near.
- [x] 2.3 **A stairwell for each floor**, off the left end of its hallway, across from its first room, by an arch: a door without
      a leaf that nobody can shut. All stairwells have the same plan. In the back of it the stairs go up to the floor
      above, and in the front down to the one below. Each of them is there once that floor is.
- [x] 2.4 **The staircase is on the map twice**: in the stairwell that it goes up from, and in the one that it comes up in. Both
      are the same flight of steps, so many tiles apart. Whoever gets past the middle of the one goes on at the same spot of
      the other. So a floor is never further from the next than its stairs are long, however many there are.
- [x] 2.5 **They are seen from both ends.** Who sees a stairwell sees who is on either half of its stairs, drawn on the copy that
      they see, and as high as the steps are there.
- [x] 2.6 **The staircase goes on** once there is a floor above: the stairwell gets a flight up, where the sheet and the note of
      the builders hang until then. For the first floor above they hang in the hallway of the east wing, by the lobby.
- [x] 2.7 **The first floor above** is over the east wing, and is sold once that is open. Rooms 201 to 203 open filthy, and 204 and
      205 are boarded up. Their keys hang on the lobby's left wall, where a window was.

What the rules need that know of the lobby, a hallway or of how far something is:

- **Ways** (`doors.ts`, `strolling.ts`) lead over stairs as through a door without a leaf. So guests, staff and all marks
  that point somewhere find the way by themselves.
- **How long a way takes** (`minutesToWalk` in `ways.ts`) went by the map alone. Between floors it goes by way of the stairs.
- **Noise** goes by how near two places are, so none gets to another floor, but for what is heard all over the inn.
- **Animals** run over stairs as people do (`scurrying.ts`), as one upstairs would else have no way out to the street. What
  only the hallway off the lobby has, such as the walking washer, stays there.
- **Who follows a player** over the stairs has them far off on the map in the middle of them. So the
  spare bed goes by `farApart` and `seenFrom` in `stairs.ts`.
- **The hallway** that many rules know is the one off the lobby, and stays that: see `wingEvents.test.ts`.

## Decided

- Nothing of a wing counts before it is open: nobody is offered its rooms, comes for them, or gets their linen.
- More guests come with more open rooms, by the rule there is: one for each free room, and up to two besides.
- The mortgage and the stars are left as they are. The user decides about those.

## Measured with ten rooms open against five

- **Save codes.** Over five days they are 1,330 to 1,570 characters long on average, against 1,070 to 1,190. About one
  in 27 is over 2,000, by 153 at most. The names of the wing's rooms aren't among the words that codes shorten: adding
  them makes another way to write codes.
- **Time for each step.** The slowest steps, of 40 ms and more, are those of the night: with all players in bed one step
  plays 100 (`nightSteps` in the config). With ten rooms they take 15 ms on average since some rules look things up only
  once, against 28 before, and the slowest twentieth 19 to 29 ms. They only get under 5 ms with fewer steps in one, so a
  longer night. By day the slowest twentieth starts at 0.6 to 0.7 ms, against 1.7 to 2.5 before. That is by the rules
  alone: a step has 50 ms.
- **Drawing.** Each room is drawn alone, so it stays at 60 pictures a second. That was with nobody in the rooms.
- **Money.** One bot can't tell: it can't pay its bills with five rooms either, and guests of the wing give up on it.
  Full, rooms 6 to 8 bring $180 a night, against $400 for the wing and $40 a day for Ramona.

## Measured with a floor

- **Time for each step**, with a guest in every room for two days, on a cloud VM: 0.10 ms with 5 rooms, 0.17 with 10 and 0.29
  with 15, and the slowest hundredth 0.31, 0.44 and 0.67 ms. The inn with only a wing took the same before. It grows with
  the guests, some 0.02 ms for each: a profile of 15 rooms shows nothing that goes through all rooms. The walls that somebody can walk into are looked
  up by squares of the map (`walking.ts`).

## Later, only an outline

- **More wings**: one more entry in the list. Each needs a place on the map, and a wall for its keys.
- **More floors**: one more entry in the list, over the last one. A manager for each floor deals with its cleaners and its
  small complaints, and calls players for what is bad.
- **Far floors as sums.** From about 30 rooms on, only the floors near players are played out. Of the others the game
  keeps how many rooms are full, how clean they are and how good their staff is, and works out money, stars and
  disasters from that once a day. A player who goes there meets guests that are drawn from those numbers. Without it
  each step takes longer for each room, and a save code gets longer with each guest.
