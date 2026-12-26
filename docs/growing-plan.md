# The inn keeps growing: plan

The user's wish: "the inn can keep expanding. You can do renovations, add a new wing, add floors. It just keeps getting
bigger until there are 1000 rooms." Money may go on getting tighter each day, as there is always more to build.

What runs short is not rooms but the hands of the players: see `docs/money-count.md`. So each step that adds rooms also
adds somebody to look after them, and what players do changes as the inn grows.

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

## Later, only an outline

- **More wings**: one more entry in the list. Each needs a place on the map, and a wall for its keys.
- **Floors.** Stairs in the lobby lead to a hallway above. A manager for each floor deals with its cleaners and its small
  complaints, and calls players for what is bad.
- **Far floors as sums.** From about 30 rooms on, only the floors near players are played out. Of the others the game
  keeps how many rooms are full, how clean they are and how good their staff is, and works out money, stars and
  disasters from that once a day. A player who goes there meets guests that are drawn from those numbers. Without it
  each step takes longer for each room, and a save code gets longer with each guest.
