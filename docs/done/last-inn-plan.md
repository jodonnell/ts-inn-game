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

- **The story is in [story.md](../story.md), and is not on this list.** Whoever builds an item that adds a place, a thing, a
  sound or words reads it first, leaves one clue at most, and writes that into its table. Nothing is built for its sake.
- **It is built on what is left.** Most of the old inn is being cut on the branch `combat-remove`: see `removal-plan.md`. What is on
  its list isn't used, mended or brought back. Merge that branch in often, then run `npm ci` and `npm run typecheck`.
- It is built into `?event=town`. A new game begins with its opening (5.4).
- What is the inn's stays in `src/sim`, what is outside in `src/outside`, and what joins them in `src/game`. See `areas.md`.
- Every number goes in the config of its area, and all words are in English and Spanish.
- Each rule holds for one player and for two. Either goes out alone, or both together. Only the first trip takes both.
- _Play_ marks where the user should try it. Nobody waits there: say so in the report, and go on.

## What there is already

| From the notes                           | Now                                                                           | So                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------- |
| One minute outdoors                      | Built, but for a whole night, and it stands still indoors                     | Give it for each trip                       |
| Going out several times a day            | Once, from 20:00 to 2:00, while the inn stands still                          | **Change, stage 1**                         |
| A generator that burns fuel              | Built, with cans and the dark when it is empty                                | Use it                                      |
| Water for each day                       | Built. Guests mind a day without any                                          | Use it                                      |
| Food for each day                        | Fills the soup pot, and nobody minds without                                  | Change                                      |
| Shooting, rolling, being hunted          | Built                                                                         | Use it                                      |
| A backpack grid, a suitcase if one falls | Built                                                                         | Use both                                    |
| Somebody to rescue                       | Built: Basil the baker                                                        | He comes later: the armorer is first (3.15) |
| Medicine for a guest                     | Built, without any hurry                                                      | Make it a fever                             |
| The kitchen as a project                 | It is bought in the shop, and stays                                           | Have it built instead                       |
| Events                                   | Six stay: cold, storm-in, roof-leaks, mouse, dog, thief. The other 52 are cut | Turn those on, and write new ones           |
| Sally, Lyle, the chef, the cleaners      | They are hired in the shop                                                    | Later they are found outside                |
| Rooms 4 and 5                            | Boarded up                                                                    | A project, for wood and metal               |
| The opening, storage, barter, air        | Nothing. The old opening scene is cut                                         | New                                         |

## The clock

A day of 24 hours takes 15 real minutes, so **six seconds are ten minutes of the clock**, not one. From waking at 6:00 to
midnight it is 11 real minutes. That stays.

But a minute outside is then **an hour and a half at the inn**, and a trip that also goes into houses is more like three hours.
Two trips a day may be all that fits. If a trip costs too much, the day gets longer: the inn can't go slower while one is out, as
the other may be at the desk.

## What the four days are to be

| Day | What one learns          | Morning                                      | What sends one out                 | What is new by the evening      |
| --- | ------------------------ | -------------------------------------------- | ---------------------------------- | ------------------------------- |
| 0   | Light, fight, fuel       | It is night, and the power is out            | Fuel, from the car before the door | The sign lights up: the title   |
| 1   | Supplies, the first trip | Two days of food and water. One guest leaves | A tip by that guest                | Somebody waits at the door      |
| 2   | Choosing                 | Three guests, cold food                      | Water, and a comb                  | The kitchen has its worktop     |
| 3   | An incident              | A guest has a fever                          | Medicine, a little too far away    | The armorer is home             |
| 4   | How it all goes together | The first surge, if there is a filter        | Whatever one chooses               | The stove is lit: a real dinner |

## What waits for the cutting

The cutting stays out of `src/outside`, and touches `src/game` only where it must. So what is built there can begin now, and
what changes much in `src/sim`, `src/render`, `src/ui`, `src/save` or `src/session` waits. The steps are those of `removal-plan.md`.

| Here          | Can begin                                                    |
| ------------- | ------------------------------------------------------------ |
| Stage 1       | **Now.** Nearly all of it is in `src/game` and `src/outside` |
| 1.14 to 1.16  | **Now**                                                      |
| 1.8 to 1.13   | **Now**                                                      |
| 2.3, 2.4, 2.5 | **Now.** They are outside                                    |
| 4.4, 4.6, 4.7 | **Now.** They are outside                                    |
| The rest of 2 | **Now**                                                      |
| 3.15 to 3.20  | **Now**                                                      |
| The rest of 3 | **Now**                                                      |
| 3.11 and 3.12 | **Now**. The user has said yes to all six new events         |
| The rest of 4 | **Now**                                                      |
| 5.3 and 5.4   | **Now**                                                      |

**Steps 8 to 13 of `removal-plan.md` are what is built afterwards, and are done here,** so that nobody builds them twice:

| There                              | Here                                                         |
| ---------------------------------- | ------------------------------------------------------------ |
| 8 Wood and metal repair Rooms 4, 5 | 3.13                                                         |
| 9 The new first day                | Stage 2, by the user's notes rather than the draft there     |
| 10 Gas, food and water run out     | Gas and water are built. Food is 3.1                         |
| 11 The usual game, and saved       | 5.3 and 5.4                                                  |
| 12 The staff are found outside     | 5.5                                                          |
| 13 The shop is open by day         | 3.14. The bar stays in the evening, as one can go out by day |

## Items, test first

### 1 Out at any time

_The largest change, and all else depends on it. So it comes first, in the game as it is._

- [x] 1.1 **The inn goes on while everybody is out.** Guests wait, ring, get cross and leave, and the generator burns. Today
      `stepOutside` leaves the inn as it is. The players count as away there meanwhile.
      _The riskiest item:_ no rule of the inn may need a player who is there, and a step has to stay well under 50 ms.
- [x] 1.2 **The door is open all day.** One goes out whenever one likes, from getting up until 2:00. What was searched, and the pump,
      stay empty until the next morning, or one door would be a well without a bottom.
- [x] 1.3 **The minute is for each trip,** and full again at home.
- [x] 1.4 **Coming home by day** leads into the lobby, with the clock going on, not into bed. Food, water and fuel go to their
      places at once. Only after midnight is it bed.
- [x] 1.5 **Falling by day.** One wakes up in bed three hours later, and the suitcase lies there on the next trip, not the next night.
- [x] 1.6 **What went on meanwhile** is said in one line at the door: who waits, who left, what went out.
- [x] 1.7 **By day it looks like day,** but murky, so that the cone still matters. How far one sees stays as it is.

**One out, one in.** For two players: one goes out while the other minds the inn. It comes next, once the branches that are under way
are merged, before more is built on that both go together.

- [x] 1.8 **One clock.** The inn always goes at its usual speed, whoever is out: slower, it would be so for who is at the desk
      too. `INN_ALONE` goes, with `ahead`. If trips cost too much of a day, the day gets longer, or trips give more.
- [x] 1.9 **Each is at the inn or in the street,** on their own. First each player gets one record of what is true of them on both sides: where
      they are, their hearts, and what they have to fight with. Today that is in three places (`players`, `yard.fighters` and
      `town.kept`). What only one side needs stays there. The rules of the inn have only those as away who are out, and the
      street has only those in it who are there. The inn can be played with a fight going on elsewhere, and the other way round.
- [x] 1.10 **Either goes out and comes home alone.** The door waits for nobody. Who goes after a friend who is out joins them on the
      same trip, with a minute of their own. What one brings is of use at the inn at once.
- [x] 1.11 **Each window shows where its own player is,** with the picture, sounds, keys and words of that place. Going through the
      door changes only one's own.
- [x] 1.12 **Falling alone.** With a friend out there one lies and can be helped up, as today. With none, one wakes in bed three hours
      later, and the other goes on. Hours go by at once only if nobody is up, at the inn or outside.
- [x] 1.13 **Each knows of the other.** Who is out sees in a word that somebody waits at the desk or the power is out, and who is in
      sees how much of the minute the other has left. It is tested with two linked windows, one out and one in.

_Play, for two: is it fun on both sides, and does who stays in have enough to do?_

- [x] 1.14 **One weather for all.** What it does belongs neither to the inn nor to the outside. It is a part of the state of its own in
      `src/shared`: whether it rains or storms, how hard, and since when, by the clock. The rules of both only read it, and so do
      their pictures and sounds. If it pours at the windows, it pours in the street, and a storm that begins while one is out is
      there on the way home. Today there are two: the inn has the spells planned in `config.weather`, and the outside has rain by how
      many days one has been out (`RAINS` in `sky.ts`).
- [x] 1.15 **One daylight for all.** The hours at which it gets light and dark are said once too, for the windows of the inn and the street.
      Today a window can be dark at 15:57 while it is light outside.
      Dry days are sunny, inside and out, and the sun goes behind clouds as it rains (`clouds.ts`).
- [x] 1.16 **The inn is dark from outside while its power is out:** its sign, windows and lamps. Today they burn on with an empty generator. The word
      that leads home stays, and so do the lamps of the street.

_Play: is it exciting to leave the inn alone? Does a trip cost too much of the day?_

### 2 The opening

- [x] 2.1 **One wakes in the dark.** Eyes open, close and open again. Nothing works. A lantern stands by the bed, and lights the way
      from then on wherever the power is out. It is a new scene, as the old one is cut with all that it has.
- [x] 2.2 **The way to the generator** is shown by what is lit and heard, with a short line if somebody goes astray. In the lean-to
      are a siphon and the pistol, with an empty can.
- [x] 2.3 **The siphon** is a hose with a hand pump. Whoever has picked it up has it for good. It takes no place in the backpack and is no
      weapon: the knife stays as it is. It works, and is seen and heard.
- [x] 2.4 **One car and one enemy** before the door. No one else comes, the minute doesn't run, and the inn stands still.
      Two players both go, and neither can stay in: it is the one trip that takes both. One learns to shoot and to roll by
      having to: the enemy lunges first, and slowly. Whoever falls gets up again right there.
- [x] 2.5 **Fuel out of a car,** with the siphon. Hold E with the can, which is quieter than the pump and gives less. Later on some cars have a
      little in them each day.
- [x] 2.6 **The title.** The can is poured in, and the lights come on room by room. Then one switches the sign on oneself: it flickers, buzzes,
      and says VACANCY. The picture goes out to it, the name of the game appears, and it is morning. From now on people come.
- [x] 2.7 **The first morning.** One is sent to the supply closet, which shows two days of food and two of water. The one
      guest checks out, pays, and mentions a place that nobody has emptied yet.
- [x] 2.8 **It can be skipped,** and tests and later days begin without it.
      All of stage 2 is at `?event=opening`. A new game begins with it.

_Play: does one know what to do without being told? How long is it until the title? Under four minutes is the aim._

### 3 Days at the inn

- [x] 3.1 **Guests eat.** A box of food is a day for everybody, as water is. Without any they mind by noon. The pot no longer
      fills itself.
- [x] 3.2 **One breakfast for all,** in the lobby: fetch it, set it out once, and clear it away. Nobody carries a ration to
      each door. Until there is a kitchen it is cold. One chooses thin or proper: thin makes a box last for two days, and moods sink.
- [x] 3.3 **Work at the inn that fits.** Beds, laundry, cleaning and the desk stay. Gone at first are calls for coffee, towels
      and the like: they come back with 3.8, once the inn can afford to be asked.
- [x] 3.4 **The storeroom.** A chest of 40 cells in the supply closet, packed by the rules of the backpack (`packing.ts`), for all that
      has no place of its own. More shelves are a later project.
- [x] 3.5 **Small things to find:** a comb, soap, a book, a blanket, wine. Each lies mostly where one would look for it, for
      players to learn the places.
- [x] 3.6 **Guests ask for them.** One at a time, with a day to do it in. Who gets it is happier and pays more, and who doesn't gets
      over it. If it is in the storeroom already, all the better.
- [x] 3.7 **The kitchen is built, not bought.** Three stages: a worktop (wood), the stove (metal and a part that lies in one
      place), pots (found). One brings it there and holds E, some 20 seconds for each stage in all. It can be left and
      gone on with, and one sees how far it is. It leaves the shop. The junk in the cellar worked like that, but is cut.
- [x] 3.8 **The first hot dinner.** With a kitchen, food becomes a meal that all come down for. Moods rise, and small luxuries are asked
      for again: "This coffee is cold."
- [x] 3.9 **Barter at the desk.** Who asks for a room offers one of these: money, water or food, a day's work (they make up rooms), or
      a tip about a place. One says yes or no. There are more who ask than rooms.
- [x] 3.10 **The fever.** From day 3 a guest falls ill, one at a time, and one has until 19:00 the next day. The
      medicine lies in an ambulance beyond the diner. Too late, and they are taken away. Nobody dies at the inn for now.
- [x] 3.11 **The six old events** come into this game: a cold night, a storm that gets in, a leaking roof, the mouse, the dog and the thief.
- [x] 3.12 **Six new events,** made for this world, each a commit of its own: see the list below. The notes count on events to keep the
      days fresh, and with six there would be the same ones again within a week.
- [x] 3.13 **Rooms 4 and 5 are won back** with wood and metal from outside, by the work of 3.7.
- [x] 3.14 **The shop is open by day,** as one is out at any time.

- [x] 3.15 First, **one list of residents:** who they are, whether they are out there or home, their room, and when they last ate. Basil is one
      thing in the street and another at home today. Those who are hired come into it with 5.5. Then **the armorer is the first to be saved,** not Basil. He is shut in somewhere nearer to the inn than the diner, and a
      guest tells of him by day 3. He comes along, and lives at the inn, by the rules that there are for Basil, which then hold for
      anybody. Nobody tells of Basil until the armorer is home.
- [x] 3.16 **Who is saved gets a room, and lives there for good.** They wait in the lobby until one brings them the key of a room, rather than at the desk, where a guest
      gets one. From then on the room is theirs: they sleep there, pay nothing, never check out, and no guest can have it. They do
      for the inn what they can only once they have it. If all rooms are taken, they wait until one is free. It holds for the armorer,
      for Basil, who has only a seat in the lobby today, and for whoever comes after them (5.5).
- [x] 3.17 **One has to provide for them.** They eat, drink, and need light and air as guests do. So a box of food or water is no longer a day
      for everybody, however many there are, but has a portion for each of four, guests or not. Whoever goes without says so, and does no
      work until they have had some: no bread, and no blue heart is mended. They don't leave, and nobody dies of it.
- [x] 3.18 **The blue heart.** His thanks is a plate to wear under the coat: one heart more, in blue. It is the first to go, and nothing out
      there or at home brings it back, neither a bandage, a friend, a night's sleep nor the next trip. Only he mends it, for $10. For two
      players each has their own. It shows beside the red ones, whole or broken, and he says so if it is broken.
- [x] 3.19 **He has more later on,** for money and scrap metal: a second blue heart first. It is a list in the config, for more to be added.
- [x] 3.20 **What one brings home is put away or sold by hand.** Nothing goes into the chest or turns into money by itself any more: it all stays in
      the backpack. At the chest one puts it away, and F does so with all of it at once: food, water, fuel and medicine go to their own places. Or one
      sells it to a guest who is up and near, with E: the backpack and the chest are both open then, side by side, so that something old
      can be sold out of the chest to make room for what is new. Tins, silver and paintings are no
      longer sold at the door without a buyer. Only money that was found is money at once. With nobody around who buys, a thing can be thrown away for nothing instead, from the backpack or the
      chest, and it is gone for good. What is still in the backpack goes out again, and takes up room there.

_Play a day from morning to night: is there always one thing more than one has time for?_

_Play with two or three who live there: are enough rooms left to earn with? If not, make more rooms cheap to get (3.13)._

### 4 The air

- [x] 4.1 **The scrubber and the air.** It runs on the generator, with no fuel of its own. Without power the air gets worse, from good to
      nothing in half a day. With power it recovers in a quarter. It shows in the corner, but only once it isn't good.
- [x] 4.2 **Bad air is felt** before it is dangerous: guests are dizzy, quarrel, and want to leave.
- [x] 4.3 **No air at all** is a setback and not the end. The guests who are left drag everybody out until it has cleared. One wakes up a day
      later. They have left without paying, and some of the stores are gone. A can that is enough to start again is always there.
- [x] 4.4 **A filter for the mask.** The first thing to make from scrap: two minutes outside, not one. Two more steps later on.
- [x] 4.5 **A surge.** Told of 30 seconds before by a sound and the light. Then for 40 seconds all who hunt are faster to
      notice and come from further away. At home the scrubber needs twice the fuel. **None before the first filter is made,** as 30 seconds are
      half of a trip without one.
- [x] 4.6 **What one carries is heard.** The fuller the backpack, the further one is heard. It shows beside it.
- [x] 4.7 **Metal draws them.** Whoever carries some is found sooner. It is said on the thing itself.

_Play: is one afraid for the inn while out? Does one leave something behind on purpose?_

### 5 Four days in a row

- [ ] 5.1 (Set by the bots' games, see `last-inn-numbers.md`. Left: two careful players meet the table, but one alone has the hot dinner around day 7, not day 4. To be judged by 5.6.) **The days as in the table above,** by what guests bring and ask, not by locked doors.
- [x] 5.2 **A bot plays the four days,** with one that is careful and one that is clumsy, for one player and for two. Neither gets
      stuck, and the clumsy one falls behind and gets back up. It counts trips a day, stores each evening and the time with
      nothing to do. The numbers are set by that.
- [x] 5.3 **It is saved,** as it is, whatever is added to the state. No upgrade of older saves.
- [ ] 5.4 (Built. Left: the old beginning, `?event=classic`, goes once the inn's tests don't begin in it.) **It is the usual game.** Who starts the game gets this one, and what only the old beginning needed goes.
- [x] 5.5 **The staff are found outside:** Sally, Lyle, Auguste and Ramona, in that order. Each takes a room for good too, by 3.16 and 3.17. Nobody is hired or paid in the town. Mortimer is left out. With all six,
      two rooms for guests are left only with a wing (6.3).
- [ ] 5.6 **The user plays all four days,** and what comes of it is written here.

### 6 More to do, and more to become

Chosen from the user's notes on 2026-12-28, to be built while they sleep. They can overturn any of it.

- [x] 6.1 **Eight more events,** made for this world as those of 3.12 are, each to upset a plan rather than to add a chore: Mr Halloway, the only one, the receipt, not a diner, air of their own, the vote,
      collected at the pumps, and one too many. They are in `town-plan.md`. None comes again before twelve others have.
- [x] 6.2 **Rounds and better guns from scrap.** Ambrose has a panel with all that he makes: rounds for metal, three steps for each gun and one for the knife. What each step
      does for a trip is in `raid.md`.
- [x] 6.3 **More rooms, cheaply.** The east wing is won back by hand: the way in, the light in its hallway, then each of its five rooms, for wood and metal. Whoever lives at the inn takes one as it was found, and puts it
      in order. A careful bot alone that builds it before all else has the first by day 6 in half of its games.
- [x] 6.4 **Guests who come back.** Silas, Kevin, Judith, Hugo and Stanley, three visits each, who remember what one did. See `town-plan.md`, "Guests who come back".
- [x] 6.5 **What the residents want.** Ambrose and Basil have three wishes each, and a shelf in the lobby keeps what stays of them. See `town-plan.md`, "What they want".

_Not chosen, as it is the user's to say: what one does with a thief who is caught, violence towards guests, and the machine at the end of the map._

### 7 Small things to choose

From the user's notes too, and agreed with them on 2026-12-28. Each gives one more thing to choose at the inn, or a reason to go out.

- [x] 7.1 **What there is for dinner.** One picks it each day at the stove: a thin soup that saves food, the usual, or a feast that takes something good and that all are glad of. If nobody picks, it is the usual. With a kitchen each portion of a day is shared between breakfast and dinner, so soup takes less and a feast more: see `town-plan.md`, "Dinner".
- [x] 7.2 **A better scrubber,** by hand in three steps: a bigger filter, a battery that keeps it running without power, and a seal against surges, the last two with a part from outside. The seal saves little fuel so far, as surges are short: to be judged by playing. See `town-plan.md`, "The air".
- [x] 7.3 **More shelves in the storeroom,** from wood, in two steps of 16 cells: 40, 56 and then 72.
- [x] 7.4 **Water of one's own.** A barrel with a filter beside the front door, with its tap in the manager's room. It fills as it rains, and gives some 29% of what four people drink. The rain stays as often as it is.

_Kept for after playing, as they change more: a resident who comes along outside, and what the inn is known for. Still the user's to say: thieves who are caught, and the machine._

## The numbers to start with

Guesses from before anything was played. What 5.2 has changed since is in `last-inn-numbers.md`: a can lasts four days, for one.

| What                            | To begin with                                             |
| ------------------------------- | --------------------------------------------------------- |
| Outdoors for each trip          | 60 seconds, 120 with the first filter                     |
| How long a day is               | 15 real minutes, or 20 if trips cost too much of it       |
| Food and water at first         | two days of each                                          |
| Fuel after the opening          | two days                                                  |
| A can from the pump, from a car | three days, one day                                       |
| Rooms that can be used at first | three, with 4 and 5 boarded up                            |
| Guests on days 1, 2, 3 and 4    | 1, 3, 3, 4                                                |
| Incidents                       | one in every two days                                     |
| A box of food, one of water     | four portions, one a day for each guest and resident      |
| Mending a blue heart            | $10                                                       |
| Events                          | none on day 1, one at most on any other, and on some none |

## Which events fit

Six old ones stay (3.11). For 3.12 the user has said yes to these, each to upset a plan rather than to add a chore:

1. **No mask.** Somebody stands outside the door without one, and has no money. Let them in, and they are odd until the evening.
2. **The hose.** A guest siphons fuel out of the generator by night. One hears it, or finds less in the morning.
3. **He went out.** A guest hasn't come back from "a short walk". They are out there, with their minute running.
4. **The filter is full.** The scrubber coughs, and somebody has to clean it by hand, now. Only once there is one (4.1).
5. **Something in the pantry.** What came home in a box of food wasn't only food. It eats a whole box a night until there are portions (3.17), and one portion from then on.
6. **Two of the same bed.** Two groups arrive in bad air, there is one room, and each has something that one needs.

## Chosen without asking

The user can overturn any of these.

- **One resource for light and air.** The notes thought of another one for the scrubber. With one, the opening
  already teaches what keeps everybody alive.
- **Guests help when the air is gone,** not an emergency crew: nobody is left who would come.
- **What money is for** without a mortgage: the shop, for now. Whether that is enough is to be found out by playing.
- **No violence towards guests,** and no theft beyond the event that there is. The tone of that isn't decided.
- **Who loots** is of the same folk as everybody, and is drawn as those who hunt now.

## Later, if it is fun

- The armorer makes rounds from scrap too, or a weaponsmith does, and there are others to rescue, with stories of their own over many days.
- Trust apart from satisfaction: thieves who are caught, and what one does with them. What kind of place the inn is known as.
- More of the map, and the machine at its far end.
- More rooms and wings as projects, by what is there already (`growing-plan.md`).
