# The first days, in numbers

Item 5.1 of [last-inn-plan.md](last-inn-plan.md): what was set so that the first days are as in its table "What the four days
are to be", and what each number does, to turn after playing. Days have the numbers of that table here, so day 1 is
the one after the opening. The script itself calls that day 0.

## How it was counted

Bots play from the opening on and do all that a player does: breakfast, the desk, whom to give a room for what, favors, events,
the fever, selling, the chest, building, the armorer, and trips for what the inn lacks. Nothing is put into the state by hand, so
they fetch their own fuel. They are in `scripts/count/`:

- **The careful one** keeps two days of everything, goes out twice a day, and misses a fifth of its shots.
- **The clumsy one** keeps little more than one day, goes out once, forgets things, and misses nearly half.
- Both go out more often if something can't wait, take one person home as long as two rooms are left for guests, and fall on
  about half of their trips.

To count again, for all kinds or for one (some three minutes for all, with four games at once):

```
npm run in-turn -- node scripts/count/run.mjs first 4 1-8 --at-once=4
npm run in-turn -- node scripts/count/run.mjs first 4 1-8 --at-once=4 --player=careful --players=1
```

Two of these games are played as a test, too: `test/game/sim/fourDays.test.ts`.

**What it can't say.** Bots know the way, aim better than people, never talk about what to do, and don't enjoy anything. So the
differences between two counts mean more than any number in them. With 8 games each, about a third of a guest or half a
trip either way is chance.

## Before and after

By the same bots, on average over 8 games each. "Given up" are guests who left the desk without a room. "Free" is the share of the
time awake in which nothing was pressing: idle, or at cobwebs and floorboards, which can wait. "Dark" is the share of the day
without power.

**The careful one, alone**

| Day | Guests in the morning | Given up | Trips | Falls | Money | Food | Water | Dark % | Free % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.0 → 1.0 | 2.3 → 1.1 | 2.4 → 2.3 | 1.6 → 1.0 | 75 → 83 | 9.0 → 9.0 | 8.8 → 9.3 | 0 → 0 | 13 → 13 |
| 2 | 2.1 → 2.9 | 1.6 → 0.9 | 2.6 → 1.5 | 1.1 → 0.5 | 115 → 96 | 7.9 → 7.1 | 7.4 → 8.4 | 0 → 0 | 8 → 10 |
| 3 | 2.5 → 2.9 | 2.5 → 2.1 | 1.8 → 2.5 | 0.9 → 1.5 | 248 → 191 | 5.9 → 5.5 | 5.8 → 6.6 | 0 → 4 | 4 → 4 |
| 4 | 1.8 → 1.8 | 2.3 → 1.8 | 2.3 → 2.4 | 1.3 → 1.1 | 294 → 233 | 5.6 → 5.9 | 5.6 → 5.4 | 12 → 5 | 3 → 3 |

Fever by day 4: 2 → 8 of 8 games. A hot dinner by day 4: 1 → 0 of 8.

**Two careful ones**

| Day | Guests in the morning | Given up | Trips | Falls | Money | Food | Water | Dark % | Free % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.0 → 1.0 | 1.0 → 0.0 | 4.4 → 4.1 | 2.8 → 2.3 | 115 → 92 | 8.5 → 9.5 | 8.0 → 9.3 | 0 → 0 | 21 → 22 |
| 2 | 2.6 → 3.0 | 0.9 → 0.3 | 4.4 → 4.1 | 2.8 → 1.8 | 209 → 102 | 9.1 → 9.9 | 8.1 → 9.1 | 10 → 0 | 17 → 21 |
| 3 | 1.9 → 2.6 | 0.9 → 0.6 | 3.9 → 3.8 | 1.6 → 1.9 | 419 → 262 | 8.9 → 9.3 | 7.8 → 8.1 | 1 → 0 | 10 → 11 |
| 4 | 1.9 → 2.0 | 1.3 → 0.6 | 4.0 → 4.4 | 2.0 → 1.5 | 505 → 308 | 8.8 → 8.3 | 8.4 → 7.6 | 0 → 0 | 13 → 18 |

Fever by day 4: 4 → 7 of 8 games. A hot dinner by day 4: 6 → 8 of 8.

**The clumsy one, alone**

| Day | Guests in the morning | Given up | Trips | Falls | Money | Food | Water | Dark % | Free % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.0 → 1.0 | 3.3 → 0.4 | 2.0 → 2.0 | 1.1 → 1.8 | 79 → 81 | 8.0 → 9.0 | 9.0 → 10.0 | 0 → 0 | 13 → 11 |
| 2 | 1.3 → 3.0 | 2.3 → 1.8 | 1.6 → 1.9 | 0.9 → 1.4 | 108 → 84 | 7.3 → 6.6 | 8.8 → 5.5 | 26 → 37 | 21 → 9 |
| 3 | 1.1 → 1.3 | 3.1 → 1.9 | 1.1 → 1.1 | 0.3 → 0.4 | 145 → 120 | 6.8 → 5.8 | 8.4 → 7.0 | 5 → 8 | 8 → 2 |
| 4 | 1.5 → 2.4 | 2.8 → 1.8 | 1.5 → 1.8 | 0.9 → 1.3 | 178 → 143 | 4.3 → 5.3 | 5.9 → 6.0 | 16 → 17 | 11 → 1 |

Fever by day 4: 1 → 5 of 8 games. A hot dinner by day 4: 1 → 0 of 8.

**Two clumsy ones**

| Day | Guests in the morning | Given up | Trips | Falls | Money | Food | Water | Dark % | Free % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.0 → 1.0 | 1.4 → 0.0 | 3.4 → 3.9 | 2.4 → 2.5 | 88 → 114 | 8.0 → 9.5 | 9.0 → 9.3 | 0 → 0 | 25 → 23 |
| 2 | 2.8 → 3.0 | 1.9 → 0.6 | 3.1 → 3.1 | 2.0 → 2.5 | 140 → 119 | 5.3 → 6.0 | 5.8 → 6.3 | 22 → 29 | 21 → 27 |
| 3 | 1.3 → 1.5 | 2.5 → 1.1 | 2.6 → 2.9 | 2.1 → 1.6 | 229 → 174 | 5.5 → 5.6 | 4.5 → 5.6 | 10 → 6 | 12 → 13 |
| 4 | 1.4 → 2.1 | 1.8 → 1.4 | 3.6 → 3.9 | 2.5 → 2.6 | 263 → 230 | 3.4 → 4.9 | 5.4 → 4.1 | 4 → 12 | 14 → 9 |

Fever by day 4: 0 → 8 of 8 games. A hot dinner by day 4: 0 → 0 of 8.

## What the days are now, next to the table

| Day | As planned | Not so, or only for some |
| --- | --- | --- |
| 0 | Night, no power, fuel from the car: all by rule | - |
| 1 | One guest in the morning, and some three take a room by the evening | - |
| 2 | Three guests in the morning, and more to do than time for it | The armorer is home already in 6 games of 8 with the careful one, a day early. The clumsy ones have the power out for a third of the day |
| 3 | Somebody falls ill in 18 games of 32, with the medicine to be fetched | In 10 more it is a day later. In 4 nobody does by day 4, 3 of them with the clumsy one alone. That one alone brings the armorer home in only 1 game of 8 |
| 4 | Two careful ones have had their hot dinner in all games | Nobody else has: the kitchen isn't done by then. There are about two guests in the morning, not four |

- **Nothing pressing** takes at most 27% of a day, and mostly well under 20%. The aim was a third at most.
- **Nobody got stuck** in 32 games. A bot that did showed a bug of the game: hunters inside a building ran up to whoever stood in
  a corner and never struck, for good. That is mended.
- **The clumsy ones** fall behind most on day 2, with the power out for a third of it, and have it back on the day after.
- **Money** is lower than before, as more guests pay with something else, and pay when they leave, which is later. It grows
  every day all the same.

## What each number does

Those that were changed come first. Each stands in the code with a line that says what it is.

| Number | Before → after | Where | What it does |
| --- | --- | --- | --- |
| Patience at the desk, in minutes of the clock: easygoing, ordinary, hurried | 45, 30, 20 → 240, 150, 80 | `personalities` in `src/game/sim/config.ts` | How long who asks for a room waits. A trip of a minute takes 96 minutes of the clock, and a fall three hours, so before nearly all were gone when one came home. Up: more guests, fewer lost by going out. Down: going out costs guests |
| When they get impatient and angry | in step with it | the same | Only what they say and show |
| Nights that a guest stays | 1 or 2 → 2 or 3 | `arrivals.nights`, the same file | Up: fuller mornings, more to feed, fewer rooms to make up and to give away, later pay. The fever needs somebody who stays |
| Guests who leave each day at least | 1 → 0 | `arrivals.leaving.atLeast`, the same file | At 1, somebody is sent off after one night to have somebody pay |
| What guests have for a room: money, food, water, a tip, work | 52, 11, 11, 14, 12 → 40, 16, 16, 18, 10 | `BARTER.often` in `src/game/sim/barter.ts` | Of all that ask, how many offer what. More money: richer, and hungrier. More tips: more reasons to go out |
| Days that a can of fuel lasts, with three guests | 3 → 4 | `LASTS` in `src/game/sim/generator.ts` | How often one goes out for fuel only. Down: more dark hours, above all for the clumsy |
| How much wood lies out there, near to far | 5, 5, 3, 1 → 9, 9, 5, 2 | `lies` of `wood` in `src/outside/town/sim/gives.ts` | How soon something gets built |
| How much metal lies out there | 2, 4, 4, 3 → 3, 6, 6, 4 | `lies` of `metal`, the same file | The same, and what the armorer makes |
| Pots where one would look for them, of a hundred things | 12 → 25 | `LOOKED_FOR.pots`, the same file | How soon there is a stove |

These weren't changed, but turn the same days:

| Number | Now | Where | What it does |
| --- | --- | --- | --- |
| How many more ask than there are rooms | 1 or 2 | `arrivals.extra` in `src/game/sim/config.ts` | How much there is to choose from at the desk |
| Calls a day | 1 or 2 | `phone.callsPerDay`, the same file | How often one is needed upstairs |
| Days with an event, of a hundred | 50, from day 1 on | `EVENTS` in `src/game/sim/events/numbers.ts` | How often something comes up |
| What is harder for two: impatience, more calls | 33% faster, one more each 180 minutes | `forTwo` in `src/sim/config/players.ts` | More asks for two than for one. It was enough, so nothing was added |

## What to try after playing

- **Too poor to buy anything:** more `money` in `BARTER.often`.
- **It is dark too often:** `LASTS.days` up. Too seldom to matter: down.
- **Alone, the kitchen comes too late:** more wood and metal at the first two distances, rather than cheaper stages.
- **Guests wait at the desk for ever, and going out costs nothing:** patience down, the ordinary one first.
- **The inn feels empty in the morning:** nights up. It has three rooms at first, one of which goes to the armorer.
