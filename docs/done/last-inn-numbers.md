# The first days, in numbers

Item 5.1 of [last-inn-plan.md](last-inn-plan.md): what was set so that the first days are as in its table "What the four days
are to be", and what each number does, to turn after playing. Days have the numbers of that table here, so day 1 is
the one after the opening. The script itself calls that day 0.

## How it was counted

Bots play from the opening on and do all that a player does: breakfast, the desk, whom to give a room for what, favors, events,
the fever, selling, the chest, building, the armorer, and trips for what the inn lacks. Nothing is put into the state by hand, so
they fetch their own fuel. They are in `scripts/count/`:

- **The careful one** keeps two days of everything and goes out twice a day. With a hunter in its sights it hesitates a fifth of the
  time. It falls on a bit under half of its trips.
- **The clumsy one** keeps little more than one day, goes out once, forgets things, leaves the chores of the older events undone, and
  hesitates nearly half of the time. It falls on about two trips of three.
- Both go out more often if something can't wait, and take one person home as long as two rooms are left for guests. Two of them
  share the work, but never go out together.

To count again, for all kinds or for one (some four minutes for all, with four games at once):

```
npm run in-turn -- node scripts/count/run.mjs first 4 1-12 --at-once=4
npm run in-turn -- node scripts/count/run.mjs first 4 1-12 --at-once=4 --player=careful --players=1
npm run in-turn -- node scripts/count/run.mjs first 6 1-12 --at-once=4 --player=careful --players=1 --builds=east-wing
```

The last has them build the wing before all else. "STUCK" in the output means that a bot got nowhere for four minutes, with
where it stood. One game of each kind is played as a test, too: `test/game/sim/carefulDays.test.ts` and `clumsyDays.test.ts`.

**What it can't say.** Bots know the way, aim better than people, never talk about what to do, and don't enjoy anything. So the
differences between two counts mean more than any number in them. With 12 games each, about a third of a guest or half a
trip either way is chance.

## Before and after

By the same bots in the same game, with the new events and the stories, and only the numbers below changed. On average over 12
games each. "Taken in" and "gave up" are who got a room that day, and who left the desk without one, for whatever
reason. Stores are those of the evening, fuel in days. "Free" is the share of the time awake in which nothing was
pressing: idle, or at cobwebs and floorboards, which can wait.

**The careful one, alone**

| Day | Guests in the morning | Taken in  | Gave up   | Trips     | Falls     | Money     | Stages built |
| --- | --------------------- | --------- | --------- | --------- | --------- | --------- | ------------ |
| 1   | 1.0 → 1.0             | 2.1 → 2.9 | 2.5 → 1.3 | 2.4 → 2.4 | 1.6 → 1.4 | 74 → 83   | 0.3 → 0.3    |
| 2   | 2.1 → 2.9             | 1.5 → 0.9 | 1.6 → 1.0 | 2.1 → 1.8 | 0.8 → 0.9 | 104 → 86  | 0.4 → 0.7    |
| 3   | 2.7 → 2.4             | 1.8 → 1.3 | 2.0 → 1.3 | 1.8 → 2.2 | 1.1 → 0.9 | 220 → 180 | 0.1 → 0.5    |
| 4   | 2.3 → 2.3             | 1.3 → 0.8 | 1.8 → 1.2 | 2.4 → 2.4 | 0.8 → 0.9 | 289 → 239 | 0.5 → 0.3    |

| Day | Food      | Water     | Fuel      | Dark % | Bad air % | Free %  |
| --- | --------- | --------- | --------- | ------ | --------- | ------- |
| 1   | 8.7 → 9.3 | 8.8 → 9.4 | 1.6 → 2.6 | 0 → 0  | 0 → 0     | 13 → 13 |
| 2   | 8.9 → 8.4 | 7.4 → 7.1 | 1.7 → 2.2 | 0 → 6  | 0 → 4     | 9 → 6   |
| 3   | 8.3 → 7.9 | 5.6 → 6.0 | 1.0 → 1.9 | 0 → 1  | 0 → 0     | 3 → 4   |
| 4   | 7.2 → 6.5 | 6.2 → 6.3 | 1.6 → 2.1 | 1 → 0  | 0 → 0     | 4 → 6   |

Of 12 games by day 4: fever 7 → 11, a hot dinner 0 → 2, the armorer at home 8 → 8.

**Two careful ones**

| Day | Guests in the morning | Taken in  | Gave up   | Trips     | Falls     | Money     | Stages built |
| --- | --------------------- | --------- | --------- | --------- | --------- | --------- | ------------ |
| 1   | 1.0 → 1.0             | 2.7 → 3.0 | 1.2 → 0.3 | 4.3 → 4.1 | 2.6 → 2.1 | 95 → 104  | 1.1 → 1.2    |
| 2   | 2.7 → 3.0             | 0.8 → 1.0 | 0.8 → 0.4 | 4.3 → 4.1 | 2.6 → 1.7 | 127 → 124 | 0.7 → 1.4    |
| 3   | 2.1 → 2.7             | 1.3 → 1.0 | 1.5 → 1.3 | 4.0 → 3.9 | 2.1 → 1.8 | 262 → 229 | 1.2 → 1.4    |
| 4   | 1.8 → 2.0             | 1.1 → 0.8 | 1.4 → 0.8 | 3.8 → 4.3 | 2.0 → 2.0 | 420 → 281 | 1.3 → 2.0    |

| Day | Food      | Water     | Fuel      | Dark % | Bad air % | Free %  |
| --- | --------- | --------- | --------- | ------ | --------- | ------- |
| 1   | 9.0 → 9.7 | 7.8 → 8.9 | 2.1 → 2.7 | 0 → 0  | 0 → 0     | 23 → 23 |
| 2   | 9.2 → 9.7 | 7.8 → 8.1 | 1.8 → 2.3 | 6 → 0  | 4 → 0     | 18 → 20 |
| 3   | 9.2 → 7.8 | 7.5 → 9.0 | 2.2 → 2.5 | 1 → 0  | 0 → 0     | 13 → 10 |
| 4   | 7.7 → 7.1 | 7.5 → 8.2 | 2.0 → 2.5 | 0 → 0  | 0 → 0     | 15 → 12 |

Of 12 games by day 4: fever 3 → 10, a hot dinner 8 → 11, the armorer at home 12 → 11.

**The clumsy one, alone**

| Day | Guests in the morning | Taken in  | Gave up   | Trips     | Falls     | Money     | Stages built |
| --- | --------------------- | --------- | --------- | --------- | --------- | --------- | ------------ |
| 1   | 1.0 → 1.0             | 1.6 → 3.0 | 3.0 → 0.4 | 2.0 → 2.0 | 1.3 → 1.7 | 77 → 76   | 0.3 → 0.1    |
| 2   | 1.6 → 3.0             | 0.7 → 0.7 | 1.3 → 1.6 | 1.8 → 1.8 | 1.5 → 1.4 | 94 → 78   | 0.2 → 0.0    |
| 3   | 1.2 → 0.8             | 0.9 → 2.0 | 3.3 → 1.8 | 1.7 → 1.3 | 1.3 → 0.9 | 138 → 95  | 0.2 → 0.2    |
| 4   | 1.0 → 2.4             | 1.3 → 0.8 | 2.4 → 2.0 | 1.8 → 1.7 | 1.3 → 1.3 | 177 → 108 | 0.2 → 0.3    |

| Day | Food      | Water     | Fuel      | Dark %  | Bad air % | Free %  |
| --- | --------- | --------- | --------- | ------- | --------- | ------- |
| 1   | 8.3 → 9.7 | 8.7 → 9.7 | 1.2 → 0.8 | 0 → 0   | 0 → 0     | 13 → 12 |
| 2   | 7.4 → 6.3 | 7.3 → 5.7 | 1.4 → 2.3 | 40 → 44 | 29 → 31   | 20 → 7  |
| 3   | 6.6 → 6.3 | 6.1 → 5.8 | 1.1 → 1.4 | 16 → 9  | 6 → 5     | 7 → 1   |
| 4   | 6.1 → 4.8 | 5.3 → 4.3 | 1.3 → 1.4 | 24 → 25 | 16 → 16   | 6 → 4   |

Of 12 games by day 4: fever 1 → 8, a hot dinner 0 → 0, the armorer at home 2 → 1.

**Two clumsy ones**

| Day | Guests in the morning | Taken in  | Gave up   | Trips     | Falls     | Money     | Stages built |
| --- | --------------------- | --------- | --------- | --------- | --------- | --------- | ------------ |
| 1   | 1.0 → 1.0             | 2.5 → 3.0 | 1.9 → 0.0 | 3.3 → 3.7 | 2.6 → 2.3 | 86 → 90   | 0.3 → 0.8    |
| 2   | 2.5 → 3.0             | 0.9 → 1.0 | 1.2 → 0.4 | 3.1 → 2.4 | 2.6 → 1.7 | 121 → 94  | 0.3 → 0.5    |
| 3   | 1.7 → 2.7             | 1.2 → 0.5 | 2.8 → 1.6 | 3.3 → 3.5 | 2.8 → 2.4 | 200 → 155 | 0.2 → 0.8    |
| 4   | 1.5 → 2.1             | 0.9 → 1.0 | 2.3 → 1.0 | 3.6 → 3.2 | 2.9 → 1.8 | 233 → 212 | 0.4 → 0.4    |

| Day | Food      | Water     | Fuel      | Dark % | Bad air % | Free %  |
| --- | --------- | --------- | --------- | ------ | --------- | ------- |
| 1   | 8.0 → 9.3 | 9.0 → 9.2 | 1.0 → 1.2 | 0 → 0  | 0 → 0     | 27 → 23 |
| 2   | 6.2 → 7.0 | 5.8 → 5.8 | 1.8 → 2.0 | 31 → 5 | 20 → 3    | 27 → 31 |
| 3   | 4.3 → 5.1 | 4.2 → 4.2 | 1.1 → 1.5 | 5 → 4  | 0 → 2     | 9 → 13  |
| 4   | 3.7 → 5.3 | 3.2 → 3.8 | 1.3 → 1.1 | 26 → 2 | 18 → 2    | 21 → 19 |

Of 12 games by day 4: fever 5 → 10, a hot dinner 1 → 6, the armorer at home 2 → 6.

## What the days are now, next to the table

**The table is met by two careful ones, and only in part by one alone or by the clumsy.**

| Day | As planned                                                     | Not so, or only for some                                                                                                                                                               |
| --- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Night, no power, fuel from the car: all by rule                | -                                                                                                                                                                                      |
| 1   | One guest in the morning, and three take a room by the evening | -                                                                                                                                                                                      |
| 2   | Three guests in the morning, and more to do than time for it   | The worktop is there on day 2 in most games of two careful ones, and in few of one alone. The clumsy one alone has the power out for 44% of the day                                    |
| 3   | Somebody falls ill, mostly on this day                         | In some games a day later. By day 4 it was 11, 10, 8 and 10 of 12 games, in the order above. The armorer is home by day 4 in 8, 11, 1 and 6                                            |
| 4   | Two careful ones have had their hot dinner in 11 games of 12   | One alone in 2, the clumsy ones in 0 and 6. By day 7 it is 7 with one alone. There are about two guests in the morning, not four, as there are three rooms and one goes to the armorer |

- **Nothing pressing** takes at most 31% of a day. The aim was a third at most. Alone it is 13% at first and then 7% or less, which may be too little: see below.
- **Two have more time than one**, though more is asked of them. What it takes to close that gap is `forTwo`, below.
- **Nobody got stuck** in 48 games. Bots that did showed two bugs of the game, both mended: hunters inside a building ran up to
  whoever stood in a corner and never struck, and nothing could be done about a guest's blocked toilet while that guest was lost
  outside, ill or at work.
- **The clumsy one alone** falls behind most: its morning of day 3 is nearly empty after a dark day 2, and it has guests again on day 4.
- **Doing well shouldn't make one poorer:** it doesn't, as money grows every day for all four, and the careful have more of it than the
  clumsy. But it is less than before in these days, by a tenth to two fifths on day 4: more guests pay with something else, and they pay
  as they leave, which is later. Alone, by day 7, it is more than before: 686 → 801.

## The wing

The careful one alone, building the wing first, 12 games: its first room was ready by day 5 in 0 → 5 games, and by day 6 in 4 → 6.
So who goes out twice a day has it by then in about half of the games. What it costs is the kitchen, which then
waits, and more dark hours on days 5 and 6 (13 and 18%). Before, the light and the rooms took more, and there was less metal.

## The eight new events and the guests who come back

The careful one alone, 12 games of a week, without any event and with them: money on day 7 was 759 and 760, food 6.2 and 4.6, water
6.3 and 6.8, trips a day the same. So the events cost some food and no money. Beside the fever each came up in one or two of the 12
games, so what a single one of them does can't be told from this. Of those who come back only Silas had been there by day 7, in 4
games of 12. With the numbers from before it was 2.

## A better scrubber

The careful ones, 12 games of a week, before it was there and with it, on day 7 (the sixth of the script):

| Who                                 | Money     | Food      | Water     | Guests in the morning | Rooms open | Dark % |
| ----------------------------------- | --------- | --------- | --------- | --------------------- | ---------- | ------ |
| Alone                               | 801 → 830 | 4.8 → 5.7 | 7.1 → 5.8 | 2.0 → 2.2             | 3.2 → 3.3  | 1 → 0  |
| Alone, the scrubber before all else | 801 → 624 | 4.8 → 4.9 | 7.1 → 4.8 | 2.0 → 1.8             | 3.2 → 3.0  | 1 → 22 |
| Two                                 | 797 → 828 | 7.3 → 8.1 | 7.2 → 7.8 | 2.7 → 2.6             | 5.2 → 4.8  | 11 → 1 |
| Two, the scrubber before all else   | 797 → 894 | 7.3 → 7.7 | 7.2 → 8.5 | 2.7 → 2.1             | 5.2 → 3.5  | 11 → 0 |

Nobody got stuck. As the bots build it last, it changes next to nothing for them: what differs is chance. Who builds it before all else has
the bigger filter and then the battery within the first days in most games, but has nearly no kitchen and fewer rooms by then, and alone is poorer and
often in the dark. None of them had the seal within the week.

## What there is for dinner

Careful ones, 12 games of a week each, with the script's day 6 at the end: before there were three dinners, with them but nobody who
picks, and with bots that do. They pick soup if nothing would be left for the next day, and a feast if there is enough for two more.

|                         | Money on day 7 | Food, in days | Guests in the morning | A hot dinner by then |
| ----------------------- | -------------- | ------------- | --------------------- | -------------------- |
| One alone, before       | 801            | 4.8           | 2.0                   | 7 games              |
| One alone, nobody picks | 795            | 4.9           | 1.9                   | 7                    |
| One alone, picking      | 801            | 4.6           | 2.2                   | 9                    |
| Two, before             | 797            | 7.3           | 2.7                   | 12                   |
| Two, nobody picks       | 803            | 7.3           | 2.6                   | 12                   |
| Two, picking            | 828            | 7.9           | 2.2                   | 12                   |

So they are neither richer nor poorer for it by more than chance makes, and nobody got stuck in the 48 games with it. In this week one alone
hardly has anything to pick: the kitchen comes late, and of its dinners nearly all were the usual one. Two had some soup and a few
feasts. What a feast is worth later, with more guests, can't be told from this.

## What each number does

Those that were changed come first. Each stands in the code with a line that says what it is.

| Number                                                                      | Before → after                          | Where                                                       | What it does                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Patience at the desk, in minutes of the clock: easygoing, ordinary, hurried | 45, 30, 20 → 240, 150, 80               | `personalities` in `src/game/sim/config.ts`                 | How long who asks for a room waits. A trip of a minute takes 96 minutes of the clock, and a fall three hours, so before nearly all were gone when one came home. Up: more guests, fewer lost by going out. Down: going out costs guests |
| When they get impatient and angry                                           | in step with it                         | the same                                                    | Only what they say and show                                                                                                                                                                                                             |
| Nights that a guest stays                                                   | 1 or 2 → 2 or 3                         | `arrivals.nights`, the same file                            | Only for who pays with money. Who brings food, water or a tip stays one night, and who works two. Up: fuller mornings, more to feed, fewer rooms to give away, later pay. The fever needs somebody who stays                            |
| Guests who leave each day at least                                          | 1 → 0                                   | `arrivals.leaving.atLeast`, the same file                   | At 1, somebody is sent off after one night to have somebody pay                                                                                                                                                                         |
| What guests have for a room: money, food, water, a tip, work                | 52, 11, 11, 14, 12 → 40, 16, 16, 18, 10 | `BARTER.often` in `src/game/sim/barter.ts`                  | Of all that ask, how many offer what. More money: richer, and hungrier. More tips: more reasons to go out                                                                                                                               |
| Days that a can of fuel lasts, with three guests                            | 3 → 4                                   | `LASTS` in `src/game/sim/generator.ts`                      | How often one goes out for fuel only. Down: more dark hours, above all for the clumsy                                                                                                                                                   |
| How much wood lies out there, near to far                                   | 5, 5, 3, 1 → 9, 9, 5, 2                 | `lies` of `wood` in `src/outside/town/sim/gives.ts`         | How soon something gets built                                                                                                                                                                                                           |
| How much metal lies out there                                               | 2, 4, 4, 3 → 6, 9, 9, 6                 | `lies` of `metal`, the same file                            | The same, and what the armorer makes. It was what the stove and the light of the wing waited for                                                                                                                                        |
| What the wing takes: metal for its light, wood for a room                   | 2 → 1, 3 → 2                            | `east-wing` and `WING_ROOM` in `src/sim/config/projects.ts` | How soon it has its first room                                                                                                                                                                                                          |
| Pots where one would look for them, of a hundred things                     | 12 → 25                                 | `LOOKED_FOR.pots`, the same file                            | How soon there is a stove                                                                                                                                                                                                               |

These weren't changed, but turn the same days:

| Number                                         | Now                                   | Where                                        | What it does                                                           |
| ---------------------------------------------- | ------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------- |
| How many more ask than there are rooms         | 1 or 2                                | `arrivals.extra` in `src/game/sim/config.ts` | How much there is to choose from at the desk                           |
| Calls a day                                    | 1 or 2                                | `phone.callsPerDay`, the same file           | How often one is needed upstairs                                       |
| Days with an event, of a hundred               | 50, from day 2 on                     | `EVENTS` in `src/game/sim/events/numbers.ts` | How often something comes up                                           |
| What is harder for two: impatience, more calls | 33% faster, one more each 180 minutes | `forTwo` in `src/sim/config/players.ts`      | More asks for two than for one. Two still have more free time than one |

## What to try after playing

- **Too poor to buy anything:** more `money` in `BARTER.often`.
- **It is dark too often:** `LASTS.days` up. Too seldom to matter: down.
- **Alone, the kitchen comes too late:** more wood and metal at the first two distances, rather than cheaper stages.
- **Guests wait at the desk for ever, and going out costs nothing:** patience down, the ordinary one first.
- **The inn feels empty in the morning:** more `money` in `BARTER.often`, as only who pays stays for more than a night or two, or
  a third room sooner, by more wood. It has three rooms at first, one of which goes to the armorer.
- **Alone there is no time to breathe:** fewer calls (`phone.callsPerDay`), or fewer who ask (`arrivals.extra`).
- **Two have too little to do:** `forTwo` up, the calls first.

## Shelves and a rain barrel

**The barrel** holds 6 portions, and 90 minutes of the hardest rain there is fill one (`BARREL` in `src/game/sim/barrel.ts`). Over 1000 seeds
and the four weeks after the first, emptied each morning, it gives 8.1 portions a week: 29% of the 28 that an inn with four people drinks. In
one week of ten it is 4 or fewer, in one of ten 13 or more, the most was 22, and in one of 140 there was none. So it spares two boxes of water a
week and never makes one safe. The first week with it, from empty, gives
27%, and who empties it only every second day gets 22%, as it is full by then. Fewer minutes for a portion give more: 80 gives 33%, 100 gives 26%.

**The first seven days**, by the careful bots of above, on day 7:

|                                           | Games | Money     | Water      | Dark % | Stuck |
| ----------------------------------------- | ----- | --------- | ---------- | ------ | ----- |
| One alone, before → with both to be built | 24    | 649 → 654 | 5.3 → 5.4  | 3 → 5  | none  |
| Two, before → with both to be built       | 12    | 797 → 765 | 7.2 → 7.3  | 11 → 9 | none  |
| One alone that builds the barrel first    | 12    | 801 → 759 | 7.1 → 8.3  | 1 → 7  | none  |
| Two that build the barrel first           | 12    | 797 → 886 | 7.2 → 10.3 | 11 → 0 | none  |

So neither makes anybody richer or poorer by being there. Bots build in the order of the list, in which these two are last, so in a week
one alone never came to them and two of them hardly did. Built first, the barrel gives one alone some water and costs them the kitchen for days,
and is worth it for two. In another 12 games of one alone the money was 801 → 686, though neither was built in any of them: so much is chance.
