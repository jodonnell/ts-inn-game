# The last inn: plan

The inn after the air went bad: run it, run out of something, go out and get it, come home to six unmade beds. It is made
from the user's voice notes of December 2026, and builds the **first four days**, to find out whether that is fun. Commits
are named `Last inn N: ...`.

## The idea

- **Outside** is fear and greed. "I found something good. One more room, or home?" Shooting is simple, short and scary.
- **The inn** is always a little under water. Holding E isn't the fun: choosing what to do next is. Chores are quick, and
  events wreck the plan.
- **Each sends one to the other.** Out for water, food, fuel, and a comb that somebody asked for. Home with that, and with
  people, who make the inn more than it was.

A day has three layers: **routine** (food, rooms, the desk), a **project** that one chooses to work on (the kitchen first), and
now and then an **incident** that comes before both (a fever).

## Rules

- **The story is in [story.md](story.md), and is not on this list.** Whoever builds an item that adds a place, a thing, a
  sound or words reads it first, leaves one clue at most, and writes that into its table. Nothing is built for its sake.
- It is built into `?event=town`, which has most of it already. **The usual game stays as it is** until the user says
  otherwise.
- What is the inn's stays in `src/sim`, what is outside in `src/outside`, and what joins them in `src/game`. See `areas.md`.
- Every number goes in the config of its area, and all words are in English and Spanish.
- Each rule holds for one player and for two. For now two go out together, as today.
- _Play_ marks where the user should try it. Nobody waits there: say so in the report, and go on.

## What there is already

| From the notes                           | Now                                                                        | So                      |
| ---------------------------------------- | -------------------------------------------------------------------------- | ----------------------- |
| One minute outdoors                      | Built, but for a whole night, and it stands still indoors                  | Give it for each trip   |
| Going out several times a day            | Once, from 20:00 to 2:00, while the inn stands still                       | **Change, stage 1**     |
| A generator that burns fuel              | Built, with cans and the dark when it is empty                             | Use it                  |
| Water for each day                       | Built. Guests mind a day without any                                       | Use it                  |
| Food for each day                        | Fills the soup pot, and nobody minds without                               | Change                  |
| Shooting, rolling, being hunted          | Built                                                                      | Use it                  |
| A backpack grid, a suitcase if one falls | Built                                                                      | Use both                |
| Somebody to rescue                       | Built: Basil the baker                                                     | He is the one of day 3  |
| Medicine for a guest                     | Built, without any hurry                                                   | Make it a fever         |
| The kitchen as a project                 | It is bought in the shop. The junk in the cellar is worked on by holding E | Build it from both      |
| Events                                   | 58, all of them off in the town                                            | Sort them, turn some on |
| The opening, storage, barter, air        | Nothing                                                                    | New                     |

## The clock

A day of 24 hours takes 15 real minutes, so **six seconds are ten minutes of the clock**, not one. From waking at 6:00 to
midnight it is 11 real minutes. That stays.

But a minute outside is then **an hour and a half at the inn**, and a trip that also goes into houses is more like three hours.
Two trips a day may be all that fits. So 1.1 has a number for how fast the inn's clock runs while everybody is out. It begins at
the usual speed, and is the first thing to change if a trip costs too much.

## What the four days are to be

| Day | What one learns          | Morning                                      | What sends one out                 | What is new by the evening      |
| --- | ------------------------ | -------------------------------------------- | ---------------------------------- | ------------------------------- |
| 0   | Light, fight, fuel       | It is night, and the power is out            | Fuel, from the car before the door | The sign lights up: the title   |
| 1   | Supplies, the first trip | Two days of food and water. One guest leaves | A tip by that guest                | Somebody waits at the door      |
| 2   | Choosing                 | Three guests, cold food                      | Water, and a comb                  | The kitchen has its worktop     |
| 3   | An incident              | A guest has a fever                          | Medicine, a little too far away    | Basil is home                   |
| 4   | How it all goes together | The first surge, told of beforehand          | Whatever one chooses               | The stove is lit: a real dinner |

## Items, test first

### 1 Out at any time

_The largest change, and all else depends on it. So it comes first, in the game as it is._

- [ ] 1.1 **The inn goes on while everybody is out.** Guests wait, ring, get cross and leave, and the generator burns. Today
      `stepOutside` leaves the inn as it is. The players count as away there meanwhile. A number says how fast its clock runs.
      _The riskiest item:_ no rule of the inn may need a player who is there, and a step has to stay well under 50 ms.
- [ ] 1.2 **The door is open all day.** One goes out whenever one likes, from getting up until 2:00. What was searched, and the pump,
      stay empty until the next morning, or one door would be a well without a bottom.
- [ ] 1.3 **The minute is for each trip,** and full again at home.
- [ ] 1.4 **Coming home by day** leads into the lobby, with the clock going on, not into bed. Food, water and fuel go to their
      places at once. Only after midnight is it bed.
- [ ] 1.5 **Falling by day.** One wakes up in bed three hours later, and the suitcase lies there on the next trip, not the next night.
- [ ] 1.6 **What went on meanwhile** is said in one line at the door: who waits, who left, what went out.
- [ ] 1.7 **By day it looks like day,** but murky, so that the cone still matters. How far one sees stays as it is.

_Play: is it exciting to leave the inn alone? Does a trip cost too much of the day?_

### 2 The opening

- [ ] 2.1 **One wakes in the dark.** Eyes open, close and open again. Nothing works. A lantern stands by the bed, and lights the way
      from then on wherever the power is out. The scene and its parts are as in `scene.ts`.
- [ ] 2.2 **The way to the generator** is shown by what is lit and heard, with a short line if somebody goes astray. In the lean-to
      are a scythe and the pistol, with an empty can.
- [ ] 2.3 **The scythe** takes the place of the knife for good: it reaches a little further and needs a little longer.
- [ ] 2.4 **One car and one enemy** before the door. No one else comes, and the minute doesn't run. One learns to shoot and to roll by
      having to: the enemy lunges first, and slowly. Whoever falls gets up again right there.
- [ ] 2.5 **Fuel out of a car.** Hold E with the can, which is quieter than the pump and gives less. Later on some cars have a
      little in them each day.
- [ ] 2.6 **The title.** The can is poured in, the lights come on room by room, and the picture goes out to the sign: it flickers, and
      says VACANCY. Then the name of the game, and it is morning.
- [ ] 2.7 **The first morning.** One is sent to the supply closet, which shows two days of food and two of water. The one
      guest checks out, pays, and mentions a place that nobody has emptied yet.
- [ ] 2.8 **It can be skipped,** and tests and later days begin without it.

_Play: does one know what to do without being told? How long is it until the title? Under four minutes is the aim._

### 3 Days at the inn

- [ ] 3.1 **Guests eat.** A box of food is a day for everybody, as water is. Without any they mind by noon. The pot no longer
      fills itself.
- [ ] 3.2 **One breakfast for all,** in the lobby: fetch it, set it out once, and clear it away. Nobody carries a ration to
      each door. Until there is a kitchen it is cold. One chooses thin or proper: thin makes a box last for two days, and moods sink.
- [ ] 3.3 **Work at the inn that fits.** Beds, laundry, cleaning and the desk stay. Gone at first are calls for coffee, towels
      and the like: they come back with 3.8, once the inn can afford to be asked.
- [ ] 3.4 **The storeroom.** A chest of 40 cells in the supply closet, packed by the rules of the backpack (`packing.ts`), for all that
      has no place of its own. More shelves are a later project.
- [ ] 3.5 **Small things to find:** a comb, soap, a book, a blanket, wine. Each lies mostly where one would look for it, for
      players to learn the places.
- [ ] 3.6 **Guests ask for them.** One at a time, with a day to do it in. Who gets it is happier and pays more, and who doesn't gets
      over it. If it is in the storeroom already, all the better.
- [ ] 3.7 **The kitchen is built, not bought.** Three stages: a worktop (wood), the stove (metal and a part that lies in one
      place), pots (found). One brings it there and holds E, some 20 seconds for each stage in all. It can be left and
      gone on with, and one sees how far it is.
- [ ] 3.8 **The first hot dinner.** With a kitchen, food becomes a meal that all come down for. Moods rise, and small luxuries are asked
      for again: "This coffee is cold."
- [ ] 3.9 **Barter at the desk.** Who asks for a room offers one of these: money, water or food, a day's work (they make up rooms), or
      a tip about a place. One says yes or no. There are more who ask than rooms.
- [ ] 3.10 **The fever.** The hurt guest of today, as an incident: it begins on day 3, one has until the next evening, and the
      medicine lies a little further than is comfortable. Too late, and they are taken away. Nobody dies at the inn for now.
- [ ] 3.11 **Events that fit** are turned on again, by the list below. An event says of itself whether it fits, for new ones to do so too.

_Play a day from morning to night: is there always one thing more than one has time for?_

### 4 The air

- [ ] 4.1 **The scrubber and the air.** It runs on the generator, with no fuel of its own. Without power the air gets worse, from good to
      nothing in half a day. With power it recovers in a quarter. It shows in the corner, but only once it isn't good.
- [ ] 4.2 **Bad air is felt** before it is dangerous: guests are dizzy, quarrel, and want to leave.
- [ ] 4.3 **No air at all** is a setback and not the end. The guests who are left drag everybody out until it has cleared. One wakes up a day
      later. They have left without paying, and some of the stores are gone. A can that is enough to start again is always there.
- [ ] 4.4 **A filter for the mask.** The first thing to make from scrap: two minutes outside, not one. Two more steps later on.
- [ ] 4.5 **A surge.** Told of 30 seconds before by a sound and the light. Then for 40 seconds all who hunt are faster to
      notice and come from further away. At home the scrubber needs twice the fuel. **None before the first filter is made,** as 30 seconds are
      half of a trip without one.
- [ ] 4.6 **What one carries is heard.** The fuller the backpack, the further one is heard. It shows beside it.
- [ ] 4.7 **Metal draws them.** Whoever carries some is found sooner. It is said on the thing itself.

_Play: is one afraid for the inn while out? Does one leave something behind on purpose?_

### 5 Four days in a row

- [ ] 5.1 **The days as in the table above,** by what guests bring and ask, not by locked doors.
- [ ] 5.2 **A bot plays the four days,** with one that is careful and one that is clumsy, for one player and for two. Neither gets
      stuck, and the clumsy one falls behind and gets back up. It counts trips a day, stores each evening and the time with
      nothing to do. The numbers are set by that.
- [ ] 5.3 **It is saved.** A game with a town can't be, and four days are an hour. No upgrade of older saves.
- [ ] 5.4 **The user plays all four days,** and what comes of it is written here.

## The numbers to start with

Guesses, for 5.2 and playing to change.

| What                               | To begin with                                        |
| ---------------------------------- | ---------------------------------------------------- |
| Outdoors for each trip             | 60 seconds, 120 with the first filter                |
| Speed of the inn while all are out | as usual                                             |
| Food and water at first            | two days of each                                     |
| Fuel after the opening             | two days                                             |
| A can from the pump, from a car    | three days, one day                                  |
| Rooms that can be used at first    | three                                                |
| Guests on days 1, 2, 3 and 4       | 1, 3, 3, 4                                           |
| Incidents                          | one in every two days                                |
| Events                             | none on day 1, one on day 2, one or two from then on |

## Which events fit

A first sorting by what each is about. 3.11 goes through them in the code.

- **As they are:** mouse, rubbish mouse, raccoon, bat, bees, skunk, dog, goose, hen, trevor, wont-leave, vanished, early guest,
  cold, double-booked, wrong-hook, locked-in, room-numbers, not-speaking, hiccups, stuck-bell, sleepwalker, toddler, broken-bed, thief, ring,
  shoe, box, bob, priscilla, edgar, night-cheese, geyser, hot-water, foam, smoke, roof-leaks, storm-in, clocks, seance, two-singers,
  other-lobby, alarms.
- **With other words, or with a reason to exist now:** fake-plumber, reviewer, inspector, valuer, choir, reservation, coffee-envy,
  walking-washer, snowball-fight, ostranders. An inspector who still comes, to the minute, is funnier than before.
- **Not for now,** as they need a world that works: train, tour-bus, wedding, surprise-party, nap-convention. The same goes for the
  mortgage and the bank, the garbage truck and the taxi.

## Chosen without asking

The user can overturn any of these.

- **One resource for light and air.** The notes thought of another one for the scrubber. With one, the opening
  already teaches what keeps everybody alive.
- **Guests help when the air is gone,** not an emergency crew: nobody is left who would come.
- **No mortgage** in these four days. Money buys what it buys today, and what else it is for is to be found out by playing.
- **No violence towards guests,** and no theft beyond the event that there is. The tone of that isn't decided.
- **Who loots** is of the same folk as everybody, and is drawn as those who hunt now.

## Later, if it is fun

- A weaponsmith who makes rounds from scrap, and others to rescue, with stories of their own over many days.
- Trust apart from satisfaction: thieves who are caught, and what one does with them. What kind of place the inn is known as.
- One goes out while the other minds the inn, for two players.
- More of the map, and the machine at its far end.
- More rooms and wings as projects, by what is there already (`growing-plan.md`).
- Whether this becomes the usual game.
