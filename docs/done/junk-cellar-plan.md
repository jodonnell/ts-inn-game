# The junk cellar: plan

Something to do when there is nothing left to do, which pays for the big things. Under the inn is a cellar that every
owner before has filled with junk. Players break it up for wood and metal, and dig their way to the next room behind it.

**Status:** the cellar itself was built and is cut again since 2026-12-27 (`removal-plan.md`, step 5). Wood and metal are to come
from outside instead (step 8), for which the numbers and ideas here are kept.

## Why

- `outer-loop-plan.md` counted that relief doesn't pay in money: a broom saves seconds, and there is nothing to spend them
  on. Here saved seconds become wood, and wood becomes rooms.
- In the same count a good player spent 57% of the day on what must be done with three rooms, and 78% with five. So there is
  time to dig early on, and less of it as the inn grows.
- What was turned down: a tree outside that never runs out, which felt odd.

## Rules

- **Junk is finite.** What is broken up is gone for good, and makes way for what is behind it.
- **Digging can always be left.** A piece keeps the work that it has had, unlike other jobs, which lose it again. Two players at
  one piece are twice as fast.
- **Nothing is carried.** Wood and metal are the inn's as a piece breaks, counted for all players together.
- **Selling is poor pay,** always worse than looking after a guest.
- **Nobody can get stuck.** The shop only takes what the repairs still to be paid for don't need.
- **Only growth needs wood and metal.** Brooms, mops and other relief cost money alone, as they buy the time to dig.
- **Only players go down there.** No guest, no Sally, no Lyle, and no event.

## The first version

One room of junk, with a door behind it that can be seen and doesn't open yet.

**Where:** behind the front wall of the supply closet, between Room 2 and the kitchen, where the map is empty. The door is in that
wall, and the cellar goes on towards the front from there. The inn is one flat map, so the cellar is beside the closet by the
rules, but it lies two tiles deeper: behind the door is a landing, from which stairs go down along the back wall (`descent` in
`rooms.ts`). They are part of the cellar, which is no floor of its own.

**When:** the door is stuck on the first day, which stays as it is. It opens on Saturday morning, and a note says so. The storm closes
Rooms 4 and 5 on the same day, so the need and the means come together.

### Numbers to start with

First guesses, worked out by hand. All go in `CONFIG`. A step of work is 1/20 of a second.

| Junk     | How many | Seconds each | Wood each | Metal each |
| -------- | -------- | ------------ | --------- | ---------- |
| Chair    | 12       | 6            | 1         | 0          |
| Wardrobe | 8        | 20           | 4         | 0          |
| Bedframe | 8        | 16           | 2         | 2          |
| **All**  | **28**   | **360**      | **60**    | **16**     |

| Repair     | Now  | Then                     | Digging for it, about |
| ---------- | ---- | ------------------------ | --------------------- |
| The first  | $60  | $40, 12 wood and 2 metal | 76 seconds            |
| The second | $100 | $70, 24 wood and 6 metal | 148 seconds           |

Both together need 36 wood and 8 metal, so 24 wood and 8 metal are left to sell. The shop pays $1 for 2 wood, and $1 for 1 metal.
That is some $13 for 100 seconds of digging, where the mortgage climbs by $30 a day.

## Items, test first

### 1 A place to go

- [x] 1.1 **The cellar is a room** of the world, with a door from the supply closet that is shut for good. Many rules go through all
      rooms of the inn (litter, cobwebs, broken boards, mice, bats), so check each of them, and leave the cellar out where it
      doesn't belong. `isClosed` in `openRooms.ts` is the place to ask, as for the kitchen.
- [x] 1.2 **The door opens on Saturday morning,** for all players, with a note. It is shut before that in every kind of game.
- [x] 1.3 **It looks like a cellar:** stone walls, one bare bulb, and stairs down from the door.

### 2 Junk

- [x] 2.1 **Junk stands in the way.** Nobody walks through it, and once it is gone they do. _The riskiest item:_ the world never
      changes, and `walking.ts` keeps what is solid by which doors are open. It now has to go by what is broken up too, at no
      cost to the other rooms. Taking junk away only makes room, so nobody is ever shut in.
- [x] 2.2 **Break it up** by holding E, as with other jobs, and it keeps its work. Every piece can be reached once those before it
      are gone, whatever the order: a test goes through that.
- [x] 2.3 **Wood and metal are counted,** and saved. The state keeps which pieces are gone and the work on others, and what there is
      to spend follows from that, less what was spent. This raises `SAVE_VERSION`, with no upgrade of old saves.
- [x] 2.4 **It feels good.** Pieces show the damage in stages, shake as they are hit, and fall apart with a crash and dust. The digging
      is only as good as this. Sounds of splitting wood and of metal, made as the others are.

### 3 What it is for

- [x] 3.1 **Repairs cost wood and metal** besides money, and the shop says which of them is missing. Two players who buy at the same moment
      pay once.
- [x] 3.2 **Sell what is left over** in the shop, on the shelf of the inn: all that no repair needs, at one press.
- [x] 3.3 **How much there is** shows on a sign under the plaque and in the shop. In the cellar it always does, and elsewhere once
      there has been some, until all is used up and no repair takes any more. In English and Spanish.

### 4 The door behind it

- [x] 4.1 **Another door** in the wall across from the first, which comes into view with about half of the junk gone. Once it can be reached
      it is stuck, and somebody says so.
- [x] 4.2 **Count it** with `scripts/count/`: a bot that digs whenever it has nothing else to do, next to one that never does. The one
      that digs should repair both rooms sooner. One that only digs and looks after nobody must end up worst.

**Stop here and play it,** from Saturday to Tuesday.

## What the count says

A bot played six games each until Wednesday, as a careful and as a sloppy player, alone. All of them buy the two repairs as soon as they
can. `npm run in-turn -- node scripts/count/run.mjs evenings rooms 1-6 --digs=first`, or `last`, or `only`. "All" is the
money after Wednesday's shop, less what is owed, and with what guests who stay would pay. It is off by some 40 to 60 either way.

| Player  | Digs                                | Pieces gone by Wednesday   | Rooms that can be given on Sunday, Monday, Wednesday | All on Wednesday |
| ------- | ----------------------------------- | -------------------------- | ---------------------------------------------------- | ---------------- |
| Careful | before sweeping where nobody sleeps | 25.5 of 28                 | 3.0, 4.7, 4.8                                        | $124             |
| Careful | never                               | 0                          | 3.0, 3.0, 3.0                                        | $71              |
| Careful | only, and looks after nobody        | 28, nearly all on Saturday | 5.0, 5.0, 5.0                                        | -$543            |
| Careful | (repairs for money alone)           | 0                          | 5.0, 5.0, 5.0                                        | $211             |
| Sloppy  | before sweeping where nobody sleeps | 21.2                       | 3.2, 3.8, 4.2                                        | -$90             |
| Sloppy  | never                               | 0                          | 3.0, 3.0, 3.0                                        | -$121            |
| Sloppy  | only, and looks after nobody        | 28                         | 5.0, 5.0, 5.0                                        | -$566            |
| Sloppy  | (repairs for money alone)           | 0                          | 5.0, 5.0, 5.0                                        | -$69             |

- **Who digs gets both rooms, and who never digs gets none,** as there is no other way to repair them. By Sunday
  evening the careful one had paid for ten of the twelve repairs in six games. With money alone, everybody paid for both on Saturday evening, so the cellar puts
  the rooms off by about a day for the careful, and by one to never for the sloppy.
- **Who only digs ends up worst by far.** Nearly all of the cellar is empty by Saturday night, both rooms are open on Sunday, and nobody
  is there to give them to guests.
- **Digging doesn't cost money, nor bring much by Wednesday.** What the diggers have more is within what chance does.
- **There is never nothing else to do.** A bot that digs last of all, after every cobweb and board, broke up nothing at all. So whoever
  digs lets something else lie: that is the choice there is.
- **No number was changed,** as none of this asks for it.

## What to look for as you play

- Is breaking things fun after the tenth wardrobe?
- Did you go down because you wanted to, or because every idle second felt wasted? The second is the real risk of all this.
- Did you ever stay for one more piece while the bell rang?
- Did the broom or the mop feel worth more than before?
- Did you want to know what is behind that door?

## Later, if it is fun

Each room belongs to an owner before the last, leads to the next, and becomes something for the inn once it is empty.

| Room                    | Junk                            | Gives           | Once it is empty                                     |
| ----------------------- | ------------------------------- | --------------- | ---------------------------------------------------- |
| 1. The last owner's     | Chairs, wardrobes, bedframes    | Mostly wood     | The way to the next                                  |
| 2. The old boiler room  | Radiators, pipes, a dead boiler | Mostly metal    | A boiler to mend, for something that lasts           |
| 3. The speakeasy        | A bar, barrels, a ruined piano  | Both, and finds | A bar for guests, which earns money and makes drunks |
| 4. Something bricked up | Not known                       | Not known       | Not known                                            |

- **The speakeasy is no longer the only bar:** there is one upstairs now, off the passage in front of the lobby, with a counter,
  three drinks and guests who get drunk (`docs/done/bar-plan.md`). So what is behind the cellar's other door should be something else:
  a card table in the back room, where guests play for money and one of them cheats; the still, for bottles of the inn's own that
  earn more at the bar upstairs; or the ruined piano, mended with wood from the cellar and carried up for the evenings there.
  The second goes best with both: digging then feeds the bar.
- **Finds:** money in a drawer, a keepsake, a family of mice.
- **Tools:** a crowbar and a sledgehammer in the shop, for the tougher junk further in.
- **The kitchen** for wood and metal too, about $300 and 60 wood. There isn't enough in the first room for that.
- **The stove** in the lobby burns wood that has been dug up. It matters on the cold evening.
- **Noise:** breaking things at night wakes guests who sleep near.

## To decide

None of it holds up the work.

- **Is the bell quieter down there?** The desk bell is heard all over the inn today. Default: it stays so, and what it costs
  to be down there is the way back. A bell that one can miss is more of a gamble, but may feel unfair.
- **Is there anything to do once all is dug up and sold?** Default: no, until the next room is built.
- **Can one dig after 8 PM?** Default: yes, until midnight, when whoever is up falls asleep where they are.
