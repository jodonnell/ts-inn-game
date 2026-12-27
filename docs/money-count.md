# The money, counted

Item 4.1 of `docs/outer-loop-plan.md`: does money really run short from Saturday to Wednesday, and is what is
bought worth its price? A scripted player played the rules of 021e8939, through the same inputs as a person.

This is one count of two, and only its report is kept. The rules and prices were those before the basket, the shelves,
the weather and the new prices of 4.1. `scripts/count/run.mjs` counts now: see `docs/outer-loop-plan.md`. What is
said of `CONFIG` and of scripts below goes for the branch `claude/night-money-counter`.

## What was found

Measured, with 20 games for each number, by the scripted player only:

- **Money runs short on Sunday**, the first day on which the mortgage climbs: in 65% of the attentive games, 95% of the
  average ones and 85% of the careless ones. None of these 60 games with three rooms and nothing bought
  got through to Wednesday without owing anything on some evening.
- **Saturday evening has 72 to 82, not the 250 of the plan.** No game had 150 for the first repair. 35 to 45% had
  the 80 for the coffee machine. One attentive game in 20 could repair a room by Wednesday, and nobody bought shoes.
- **Stars are why.** Three rooms are worth 190 a day at full price, just as the plan says, but guests pay 143 to
  the attentive player, 79 to the average and 63 to the careless one. The bills from Sunday to Wednesday are 155
  to 230 a day with Sally, so even 190 would hardly be enough.
- **Cobwebs and broken floorboards cost the most stars.** 97% and 93% of the average player's guests tell of them,
  one star each. An inn without either is worth 274 more to the average player by Wednesday, more than anything on sale.
- **More rooms bring next to nothing to one player alone.** With five rooms rather than three the average player sells
  3.7 instead of 2.9 a night, but has 1.3 stars instead of 1.7, and is paid 77 a day instead of 79. They have 2
  seconds a day left with nothing to do.

| For sale              | Price    | Days until it is back                                                                           |
| --------------------- | -------- | ----------------------------------------------------------------------------------------------- |
| First repair          | 150      | attentive 11.5; the others never                                                                |
| Second repair         | 250      | never, and it costs the attentive and average player money; careless not told apart from chance |
| Running shoes         | 200      | 10 for the attentive player with five rooms; else not told from chance                          |
| Bigger coffee machine | 80       | not told apart from nothing at all, in money or in time                                         |
| Sally's full days     | 50 a day | never: 39 to 55 a day lost, so she brings in about nothing                                      |
| Sally's coffee        | 20 a day | never: 16 to 24 a day lost                                                                      |

- **Always right:** nothing. **Never right for money:** Sally's full days and her coffee, at every level and with three rooms or
  five. **Hardly noticed:** the coffee machine. Coffee is made 1.0 to 1.4 times a day with 4 cups, and about once with 8. That
  saves one job of 3 seconds at most.
- **In time**, shoes give the careless player 50 seconds a day more with nothing to do, the average one 14 and the attentive one 9,
  with three rooms. Sally's full days give the careless one 18, and the others nothing that can be told from chance.

## The chef

Counted later, on 2026-12-26, by `scripts/count/run.mjs chef` (see `chef.ts` there): one player alone plays the same day
with and without him, with every room taken and so many breakfasts ordered. What he brings in is what all guests would pay
more by the evening, for what they ate and by their stars. His wage isn't taken off. `±` is the standard error.

| Player    | Rooms | Days | Breakfasts ordered: what he brings in                      |
| --------- | ----- | ---- | ---------------------------------------------------------- |
| attentive | 5     | 16   | 3: $33, 4: $43, 5: $60, each ±10 or so                     |
| attentive | 10    | 4    | 4: $42 ±41, 5: $59 ±19, 6: $42 ±14, 7: $36 ±31, 8: $32 ±51 |
| attentive | 15    | 4    | 5: $75 ±13, 6: $73 ±32, 7: $70 ±28, 8: $48 ±25             |
| careless  | 5     | 6    | 2: $21, 3: $17, 4: $8, 5: $14, each ±12 or less            |

So at $40 a day he pays for himself from some four breakfasts on for an attentive player, and never for a careless one, who
doesn't get them carried up. More than five bring no more, as one player alone can't carry them, and there are three trays.
For the attentive about half of it is stars, not breakfasts. Two players who share the work weren't counted.

### With more on the menu, and behind the passage

Counted again on 2026-12-26, once the kitchen had its menu and stood behind the passage, by
`chef 3-5 1-8 --menu=juice+pancakes+fullBreakfast+trays+warmer` for one: 5 rooms, the decent player alone.

| On the menu                        | Before the passage: 3, 4, 5 ordered | Behind it: 3, 4, 5 ordered |
| ---------------------------------- | ----------------------------------- | -------------------------- |
| Toast and eggs                     | $41, $45, $59, each ±18             | $27, $24, $43, each ±18    |
| The same, and two more trays       | $41, $45, $69                       | not counted                |
| All breakfasts                     | $70, $90, $98                       | not counted                |
| All breakfasts, five trays, a lamp | $86, $126, $107, each ±22           | $86, $102, $76, each ±24   |

So two more trays by themselves are worth nothing to him: with one player to carry, it is the way up that holds him back.
The meals are what makes him worth it. With all breakfasts on the menu he brings in two or three times his $40, and with
toast and eggs only about that. With 10 rooms and all of it he brought in $109 and $127 (±40, before the passage).

The way through the passage hardly makes breakfasts cold: 4 of the 96 with toast and eggs only, and 5 before it. But more of them
come late: 36 in place of 30, and 31 are done well in place of 43. He puts them on their trays 4 minutes earlier since, which
gave 34 done well and 34 late, and with 6 minutes it was 38 and 31. All of that is within what chance does, so it isn't shown to
help. The row of toast and eggs behind the passage is with the 4 minutes, and the row of all breakfasts was counted without.

## The menu

Counted by `scripts/count/run.mjs kitchen`: one decent player alone, with nobody hired but Sally, from the 7th day on, three days
of each of 3 games (4 behind the passage). A day's mean. The spread between games is about as large as most differences, so only
the large ones say something.

| Rooms | Menu               | Ordered | Done well | Never came | Food | All taken | Stars | Seconds on food | Idle |
| ----- | ------------------ | ------- | --------- | ---------- | ---- | --------- | ----- | --------------- | ---- |
| 5     | toast and eggs     | 2.9     | 1.0       | 1.0        | $39  | $185      | 2.5   | 184             | 136  |
| 5     | and juice          | 3.0     | 1.0       | 1.1        | $47  | $179      | 2.5   | 125             | 154  |
| 5     | and pancakes       | 3.2     | 1.3       | 1.0        | $78  | $205      | 2.2   | 216             | 105  |
| 5     | and full breakfast | 3.3     | 0.7       | 1.8        | $57  | $195      | 2.3   | 230             | 84   |
| 5     | soup only besides  | 3.7     | 1.8       | 0.8        | $57  | $184      | 2.7   | 184             | 123  |
| 5     | and sandwiches     | 4.2     | 1.0       | 2.2        | $43  | $171      | 2.4   | 209             | 94   |
| 5     | all seven          | 3.8     | 1.4       | 1.7        | $72  | $187      | 2.4   | 318             | 73   |
| 10    | toast and eggs     | 3.4     | 1.0       | 1.6        | $46  | $248      | 2.6   | 173             | 78   |
| 10    | all breakfasts     | 3.9     | 0.6       | 2.4        | $63  | $232      | 2.3   | 230             | 88   |
| 10    | all seven          | 5.7     | 2.2       | 2.3        | $135 | $242      | 2.8   | 223             | 77   |
| 15    | toast and eggs     | 4.2     | 0.6       | 2.9        | $29  | $264      | 2.2   | 196             | 63   |
| 15    | all breakfasts     | 5.4     | 0.3       | 4.3        | $50  | $293      | 2.4   | 161             | 61   |
| 15    | all seven          | 6.3     | 2.1       | 4.0        | $86  | $300      | 2.3   | 252             | 74   |

Behind the passage, with 5 rooms: toast and eggs $31 of food and $186 in all, all breakfasts $76 and $225, all seven $109
and $260.

- **It earns more, but not in 3 to 5 days for this player.** All seven cost $910 and bring $33 to $89 more of food a day, so
  they are paid back in 10 to 28 days. If every order was served well each meal would pay for itself in 2.7 to 5.3
  days with four guests (`test/sim/menuWorth.test.ts`). The bot serves about a third of them so. It makes one order
  after another, and leaves the kitchen for whatever rings.
- **Its time runs out, not the orders.** With 15 rooms it lets over half of the orders go by. That is where the chef belongs.
- Not counted: two players, as the bots don't share work, and a kitchen without any player to attend to it.

## Recommended, not done

Nothing in `CONFIG` was changed. The first list was tried on a copy, **with 6 games of each kind only**, all at once: so
which of them does how much isn't known.

| Number                            | Now      | Tried    |
| --------------------------------- | -------- | -------- |
| Mortgage: a day, and each climb   | 100, 25  | 70, 20   |
| Stars for broken floorboards      | -1       | 0        |
| Repairs                           | 150, 250 | 100, 150 |
| Bigger coffee machine             | 80       | 30       |
| Running shoes                     | 200      | 100      |
| Sally's full days, and her coffee | 50, 20   | 25, 10   |

What there was each evening with three rooms and nothing bought, in the same 6 games:

| Player    |       | Saturday | Sunday | Monday | Tuesday | Wednesday |
| --------- | ----- | -------- | ------ | ------ | ------- | --------- |
| attentive | now   | 80       | -20    | 18     | -77     | -72       |
| attentive | tried | 175      | 115    | 238    | 198     | 231       |
| average   | now   | 74       | -53    | -102   | -234    | -392      |
| average   | tried | 159      | 83     | 125    | 77      | -8        |
| careless  | now   | 86       | -48    | -134   | -302    | -480      |
| careless  | tried | 170      | 72     | 96     | -23     | -125      |

- **Take the mortgage, the floorboards and the repairs.** Every game then has money for one thing on Saturday, but not for
  everything, and the average and careless player run short on Tuesday or Wednesday rather than Sunday. For the
  attentive one, who buys nothing, it never runs short: that is what a room to repair is for.
- **Prices don't make growth or Sally pay.** Even at the lower prices no repair clearly earned its price back but the first
  one for the careless player, in 6 days, and nobody was clearly better off for Sally. The shoes did for the attentive
  player with five rooms, in 2 days. Who has no time left can't use a room more.

Guessed, and not tried:

- Relief has to come before growth: have Sally do more for her pay (`maid.slowness` 2 instead of 3, or less smoking) rather than
  cost less. The basket and the small things of 3.3 and 3.5 may do more for growth than any price.
- Fewer calls: 8 to 10 a day is one a minute, and each is a walk to the desk and most a walk to a room.
- If floorboards are to go on costing a star, have fewer broken ones to begin with, or sell their repair room by room.
- Sell the coffee machine only once more guests or Sally drink from it, or have it keep coffee overnight.

## How far the player is from a person

No person was measured, so all of this is a guess. Only comparisons within one level mean much, and an amount in itself less.

- **All three** see the whole state: they know at once which room is dirty and what everybody wants. They read nothing, never
  get lost and never forget a guest at the desk. They have no plan, though: they do one thing after another, cross the inn for a
  single towel, and don't share the rooms out with Sally. A person knows less, but combines ways. So **what Sally and more rooms are
  worth may be too low here**, and that is the number to doubt first.
- **Attentive** acts within a quarter of a second, runs, answers every call, lets guests choose the master bedroom, and mends each
  room as it makes it up. That is somebody who knows the rules by heart. Nobody plays so on a first game.
- **Average** takes 1 to 4 seconds between two things, runs only for who waits, misses one call in ten, and mends only with nothing
  else to do. Perhaps somebody in their second game: the one to go by.
- **Careless** takes 3 to 10 seconds, never runs, misses four calls in ten, forgets doors, never mends or mops, leaves the beds of
  guests who are only out, and goes to bed at 8 PM. Somebody who isn't trying.
- On Friday they are clumsy with the mouse and the goose, and mostly lose the three who come at once. A person who gets
  one more of them a room starts Saturday some 50 richer, which is less than what is missing.

## What the numbers can't tell

- Whether it is fun, whether relief feels like rescue, and which chore one is sick of.
- Anything about two players, about buying on Friday, or after Wednesday. A room repaired on Saturday has four days to earn.
- Small differences. ± is twice the standard error, and with so many rows a few will look certain by chance.
- "Mended" also saves the time for mending, so not all of its gain is from stars.
- One kind of game played differently takes other random numbers from there on. That is part of the spread.

## How it is counted

Friday and Saturday are played once for each player and seed. From that Saturday evening the same game goes on 24 ways: with
things given for nothing, or bought with its own money. So each thing is compared within the same game. "Given" tells
what something earns, and "bought" whether anybody gets to have it. Where the plan left something open the simplest was taken:
players save up for the first thing on their list, buy nothing on Friday, and take back nothing of Sally's.

<!-- tables -->

### Money each evening

What there is once the bill is paid, less what is still owed: the mean, and in brackets the worst and the best game. Nothing is bought. More than three rooms are given for nothing on Saturday evening.

| Player    | Rooms | Games    | Friday        | Saturday       | Sunday            | Monday             | Tuesday             | Wednesday           |
| --------- | ----- | -------- | ------------- | -------------- | ----------------- | ------------------ | ------------------- | ------------------- |
| attentive | 3     | 20 games | 50 (-5 to 90) | 78 (24 to 131) | -37 (-131 to 104) | -5 (-184 to 150)   | -87 (-206 to 56)    | -118 (-339 to 79)   |
| attentive | 4     | 20 games | 50 (-5 to 90) | 78 (24 to 131) | -36 (-131 to 109) | 44 (-134 to 260)   | -50 (-223 to 187)   | -72 (-338 to 122)   |
| attentive | 5     | 20 games | 50 (-5 to 90) | 78 (24 to 131) | -37 (-131 to 104) | 5 (-159 to 102)    | -84 (-248 to 46)    | -115 (-378 to 136)  |
| average   | 3     | 20 games | 56 (15 to 90) | 72 (31 to 106) | -49 (-101 to 21)  | -108 (-181 to 45)  | -228 (-328 to -129) | -380 (-506 to -200) |
| average   | 4     | 20 games | 56 (15 to 90) | 72 (31 to 106) | -50 (-101 to 21)  | -104 (-181 to 70)  | -233 (-328 to -117) | -380 (-507 to -202) |
| average   | 5     | 20 games | 56 (15 to 90) | 72 (31 to 106) | -50 (-101 to 21)  | -114 (-180 to -29) | -259 (-372 to -131) | -391 (-470 to -245) |
| careless  | 3     | 20 games | 51 (-5 to 90) | 82 (24 to 131) | -51 (-131 to 46)  | -116 (-192 to 3)   | -284 (-383 to -177) | -435 (-568 to -292) |
| careless  | 4     | 20 games | 51 (-5 to 90) | 82 (24 to 131) | -53 (-131 to 24)  | -115 (-192 to -18) | -283 (-383 to -178) | -435 (-557 to -300) |
| careless  | 5     | 20 games | 51 (-5 to 90) | 82 (24 to 131) | -53 (-131 to 24)  | -115 (-178 to -30) | -264 (-347 to -186) | -424 (-506 to -324) |

### The first evening on which the bill can't be paid

In how many of the games it is that evening.

| Player    | Rooms | Games    | Friday | Saturday | Sunday | Monday | Tuesday | Wednesday | Never |
| --------- | ----- | -------- | ------ | -------- | ------ | ------ | ------- | --------- | ----- |
| attentive | 3     | 20 games | 5%     | 0%       | 65%    | 10%    | 15%     | 5%        | 0%    |
| attentive | 4     | 20 games | 5%     | 0%       | 65%    | 10%    | 10%     | 5%        | 5%    |
| attentive | 5     | 20 games | 5%     | 0%       | 65%    | 10%    | 5%      | 5%        | 10%   |
| average   | 3     | 20 games | 0%     | 0%       | 95%    | 5%     | 0%      | 0%        | 0%    |
| average   | 4     | 20 games | 0%     | 0%       | 95%    | 5%     | 0%      | 0%        | 0%    |
| average   | 5     | 20 games | 0%     | 0%       | 95%    | 5%     | 0%      | 0%        | 0%    |
| careless  | 3     | 20 games | 5%     | 0%       | 85%    | 10%    | 0%      | 0%        | 0%    |
| careless  | 4     | 20 games | 5%     | 0%       | 85%    | 10%    | 0%      | 0%        | 0%    |
| careless  | 5     | 20 games | 5%     | 0%       | 85%    | 10%    | 0%      | 0%        | 0%    |

### What a day brings

With 3 rooms and nothing bought, the mean of a day.

| Player    | Day       | Games    | Paid | At full price | Lost to stars | Stars | Rooms slept in | Turned away | Gave up | Rooms undone | Mud left | Seconds with nothing to do | Pots of coffee |
| --------- | --------- | -------- | ---- | ------------- | ------------- | ----- | -------------- | ----------- | ------- | ------------ | -------- | -------------------------- | -------------- |
| attentive | Friday    | 20 games | 150  | 190           | 21%           | 3.1   | 3.8            | 0.0         | 2.3     | 0.5          | 14.1     | 0                          | 1.0            |
| attentive | Saturday  | 20 games | 159  | 278           | 43%           | 2.1   | 2.9            | 0.0         | 0.0     | 0.0          | 0.3      | 0                          | 0.0            |
| attentive | Sunday    | 20 games | 40   | 47            | 15%           | 3.2   | 3.0            | 0.5         | 0.0     | 0.1          | 0.0      | 5                          | 1.4            |
| attentive | Monday    | 20 games | 212  | 384           | 45%           | 2.4   | 2.8            | 0.3         | 0.4     | 0.1          | 0.0      | 39                         | 1.1            |
| attentive | Tuesday   | 20 games | 122  | 137           | 11%           | 3.5   | 2.9            | 0.4         | 0.4     | 0.1          | 0.0      | 17                         | 1.1            |
| attentive | Wednesday | 20 games | 199  | 200           | 0%            | 3.9   | 2.9            | 0.3         | 0.3     | 0.1          | 0.0      | 28                         | 1.1            |
| average   | Friday    | 20 games | 156  | 190           | 18%           | 3.3   | 3.0            | 0.0         | 3.0     | 1.9          | 14.2     | 0                          | 1.0            |
| average   | Saturday  | 20 games | 146  | 240           | 39%           | 2.3   | 2.9            | 0.0         | 0.0     | 0.0          | 7.3      | 0                          | 0.0            |
| average   | Sunday    | 20 games | 33   | 88            | 62%           | 1.5   | 3.0            | 0.4         | 0.1     | 0.1          | 0.1      | 2                          | 1.2            |
| average   | Monday    | 20 games | 121  | 330           | 63%           | 1.6   | 2.8            | 0.1         | 0.4     | 0.1          | 0.0      | 17                         | 1.0            |
| average   | Tuesday   | 20 games | 85   | 183           | 53%           | 1.7   | 2.9            | 0.4         | 0.3     | 0.1          | 0.0      | 14                         | 1.3            |
| average   | Wednesday | 20 games | 78   | 159           | 51%           | 1.9   | 3.0            | 0.3         | 0.3     | 0.0          | 0.0      | 12                         | 1.1            |
| careless  | Friday    | 20 games | 151  | 190           | 20%           | 3.2   | 4.0            | 0.0         | 2.0     | 0.5          | 7.7      | 0                          | 1.0            |
| careless  | Saturday  | 20 games | 161  | 290           | 45%           | 2.0   | 2.9            | 0.0         | 0.0     | 0.0          | 9.4      | 0                          | 0.0            |
| careless  | Sunday    | 20 games | 22   | 61            | 64%           | 1.4   | 3.0            | 0.5         | 0.2     | 0.0          | 6.5      | 56                         | 1.1            |
| careless  | Monday    | 20 games | 115  | 373           | 69%           | 1.3   | 2.4            | 0.1         | 0.3     | 0.5          | 5.2      | 21                         | 1.1            |
| careless  | Tuesday   | 20 games | 37   | 117           | 68%           | 1.3   | 2.8            | 0.3         | 0.8     | 0.1          | 3.5      | 38                         | 1.0            |
| careless  | Wednesday | 20 games | 79   | 206           | 62%           | 1.5   | 2.8            | 0.1         | 0.6     | 0.1          | 2.5      | 28                         | 1.0            |

### What more rooms bring

The mean of a day from Sunday to Wednesday.

| Player    | Rooms               | Games    | Slept in | Paid a day | At full price | Stars | Gave up | Turned away | Rooms undone | Seconds with nothing to do |
| --------- | ------------------- | -------- | -------- | ---------- | ------------- | ----- | ------- | ----------- | ------------ | -------------------------- |
| attentive | 3 rooms             | 20 games | 2.9      | 143        | 192           | 3.2   | 0.3     | 0.4         | 0.1          | 22                         |
| attentive | 4 rooms             | 20 games | 3.8      | 155        | 228           | 2.8   | 0.5     | 0.1         | 0.1          | 4                          |
| attentive | 5 rooms             | 20 games | 4.4      | 144        | 258           | 2.3   | 1.1     | 0.0         | 0.4          | 1                          |
| attentive | 5 rooms, fullDays   | 20 games | 4.3      | 144        | 256           | 2.4   | 1.1     | 0.1         | 0.3          | 1                          |
| attentive | 5 rooms, everything | 20 games | 4.4      | 158        | 259           | 2.5   | 1.0     | 0.1         | 0.4          | 5                          |
| average   | 3 rooms             | 20 games | 2.9      | 79         | 190           | 1.7   | 0.3     | 0.3         | 0.0          | 11                         |
| average   | 4 rooms             | 20 games | 3.5      | 79         | 213           | 1.5   | 0.8     | 0.1         | 0.4          | 5                          |
| average   | 5 rooms             | 20 games | 3.7      | 77         | 235           | 1.3   | 1.7     | 0.0         | 1.2          | 2                          |
| average   | 5 rooms, fullDays   | 20 games | 3.9      | 77         | 232           | 1.3   | 1.4     | 0.0         | 0.9          | 1                          |
| average   | 5 rooms, everything | 20 games | 4.1      | 79         | 238           | 1.3   | 1.2     | 0.1         | 0.8          | 3                          |
| careless  | 3 rooms             | 20 games | 2.7      | 63         | 189           | 1.4   | 0.5     | 0.3         | 0.2          | 36                         |
| careless  | 4 rooms             | 20 games | 3.0      | 63         | 205           | 1.3   | 1.2     | 0.1         | 0.8          | 16                         |
| careless  | 5 rooms             | 20 games | 3.4      | 66         | 210           | 1.3   | 1.9     | 0.0         | 1.4          | 3                          |
| careless  | 5 rooms, fullDays   | 20 games | 3.6      | 74         | 218           | 1.3   | 1.7     | 0.0         | 1.2          | 9                          |
| careless  | 5 rooms, everything | 20 games | 3.8      | 78         | 229           | 1.3   | 1.4     | 0.1         | 1.1          | 20                         |

### Why guests pay less

How many of those who checked out from Sunday to Wednesday told of each, with 3 rooms and nothing bought.

| Reason         | Stars | attentive (135 stays) | average (145 stays) | careless (133 stays) |
| -------------- | ----- | --------------------- | ------------------- | -------------------- |
| sawCobwebs     | -1    | 56%                   | 97%                 | 100%                 |
| sawBrokenFloor | -1    | 29%                   | 93%                 | 100%                 |
| doorLeftOpen   | -1    | 5%                    | 28%                 | 38%                  |
| madeUp         | +1    | 33%                   | 22%                 | 14%                  |
| sawLitter      | -1    | 24%                   | 8%                  | 26%                  |
| notMadeUp      | -1    | 8%                    | 10%                 | 21%                  |
| lateWish       | -1    | 2%                    | 14%                 | 13%                  |
| longWait       | -1    | 4%                    | 7%                  | 11%                  |
| heardSinging   | -1    | 6%                    | 7%                  | 7%                   |
| couldChoose    | +1    | 19%                   | 0%                  | 0%                   |
| gooseBit       | -1    | 4%                    | 3%                  | 8%                   |
| sawMouse       | -1    | 6%                    | 6%                  | 1%                   |
| woken          | -2    | 1%                    | 2%                  | 2%                   |
| disturbed      | -1    | 3%                    | 1%                  | 0%                   |
| noCoffee       | -1    | 0%                    | 0%                  | 1%                   |
| hungover       | -1    | 1%                    | 0%                  | 0%                   |

### What each thing is worth

Each given for nothing on Saturday evening, against the same games without it. The bills for Sally's extras are in it. After ± is twice the standard error: with (?) it could be chance.

| Player    | Given                     | Rooms  | Games    | Price    | Cash by Wednesday | With nights still to be paid | A day | Seconds a day with nothing to do | Money better in | Days until it is back, or worth its pay |
| --------- | ------------------------- | ------ | -------- | -------- | ----------------- | ---------------------------- | ----- | -------------------------------- | --------------- | --------------------------------------- |
| attentive | repair 1                  | 3 to 4 | 20 games | 150      | +46 ±53 (?)       | +52 ±43                      | +13   | -18 ±5                           | 12 of 20        | 11.5                                    |
| attentive | repair 2                  | 4 to 5 | 20 games | 250      | -42 ±58 (?)       | -74 ±39                      | -19   | -3 ±2                            | 3 of 20         | never                                   |
| attentive | runningShoes              | 3      | 20 games | 200      | +42 ±47 (?)       | +14 ±35 (?)                  | +3    | +9 ±7                            | 13 of 20        | 58.4 (?)                                |
| attentive | bigCoffeeMachine          | 3      | 20 games | 80       | -12 ±26 (?)       | -11 ±32 (?)                  | -3    | +0 ±6 (?)                        | 4 of 20         | never                                   |
| attentive | fullDays                  | 3      | 20 games | 50 a day | -174 ±42          | -207 ±45                     | -52   | +2 ±7 (?)                        | 1 of 20         | no                                      |
| attentive | coffeeBreaks              | 3      | 20 games | 20 a day | -101 ±40          | -95 ±34                      | -24   | -2 ±9 (?)                        | 3 of 20         | no                                      |
| attentive | everything                | 3      | 20 games | -        | -270 ±47          | -269 ±45                     | -67   | +9 ±8                            | 0 of 20         | -                                       |
| attentive | mended                    | 3      | 20 games | -        | +92 ±51           | +87 ±39                      | +22   | +46 ±11                          | 18 of 20        | -                                       |
| attentive | runningShoes              | 5      | 20 games | 200      | +4 ±56 (?)        | +79 ±55                      | +20   | +2 ±3 (?)                        | 15 of 20        | 10.2                                    |
| attentive | bigCoffeeMachine          | 5      | 20 games | 80       | -7 ±54 (?)        | +13 ±46 (?)                  | +3    | 0 ±0 (?)                         | 7 of 20         | 24.6 (?)                                |
| attentive | fullDays                  | 5      | 20 games | 50 a day | -199 ±56          | -219 ±61                     | -55   | 0 ±1 (?)                         | 1 of 20         | no                                      |
| attentive | coffeeBreaks              | 5      | 20 games | 20 a day | -111 ±54          | -63 ±48                      | -16   | 0 ±1 (?)                         | 5 of 20         | no                                      |
| attentive | fullDays and coffeeBreaks | 5      | 20 games | -        | -296 ±49          | -286 ±54                     | -71   | 0 ±1 (?)                         | 1 of 20         | -                                       |
| attentive | everything                | 5      | 20 games | -        | -226 ±57          | -202 ±48                     | -51   | +4 ±3                            | 0 of 20         | -                                       |
| attentive | mended                    | 5      | 20 games | -        | +111 ±59          | +185 ±64                     | +46   | +8 ±4                            | 18 of 20        | -                                       |
| average   | repair 1                  | 3 to 4 | 20 games | 150      | 0 ±43 (?)         | -1 ±41 (?)                   | 0     | -6 ±6                            | 10 of 20        | never                                   |
| average   | repair 2                  | 4 to 5 | 20 games | 250      | -11 ±40 (?)       | -51 ±35                      | -13   | -3 ±4 (?)                        | 5 of 20         | never                                   |
| average   | runningShoes              | 3      | 20 games | 200      | +2 ±31 (?)        | +4 ±29 (?)                   | +1    | +14 ±7                           | 11 of 20        | over 100 (?)                            |
| average   | bigCoffeeMachine          | 3      | 20 games | 80       | +1 ±13 (?)        | +9 ±19 (?)                   | +2    | 0 ±1 (?)                         | 3 of 20         | 33.9 (?)                                |
| average   | fullDays                  | 3      | 20 games | 50 a day | -189 ±36          | -206 ±45                     | -51   | -2 ±6 (?)                        | 0 of 20         | no                                      |
| average   | coffeeBreaks              | 3      | 20 games | 20 a day | -88 ±25           | -86 ±25                      | -22   | +3 ±8 (?)                        | 1 of 20         | no                                      |
| average   | everything                | 3      | 20 games | -        | -267 ±37          | -242 ±44                     | -60   | +13 ±9                           | 1 of 20         | -                                       |
| average   | mended                    | 3      | 20 games | -        | +181 ±33          | +274 ±30                     | +68   | +17 ±10                          | 20 of 20        | -                                       |
| average   | runningShoes              | 5      | 20 games | 200      | -1 ±25 (?)        | +25 ±35 (?)                  | +6    | +3 ±3                            | 10 of 20        | 32.5 (?)                                |
| average   | bigCoffeeMachine          | 5      | 20 games | 80       | +2 ±13 (?)        | +9 ±16 (?)                   | +2    | +0 ±1 (?)                        | 4 of 20         | 35.8 (?)                                |
| average   | fullDays                  | 5      | 20 games | 50 a day | -200 ±27          | -174 ±37                     | -43   | -1 ±2 (?)                        | 0 of 20         | no                                      |
| average   | coffeeBreaks              | 5      | 20 games | 20 a day | -73 ±29           | -71 ±35                      | -18   | -1 ±2 (?)                        | 3 of 20         | no                                      |
| average   | fullDays and coffeeBreaks | 5      | 20 games | -        | -252 ±45          | -208 ±37                     | -52   | -1 ±2 (?)                        | 0 of 20         | -                                       |
| average   | everything                | 5      | 20 games | -        | -269 ±29          | -239 ±35                     | -60   | +1 ±2 (?)                        | 0 of 20         | -                                       |
| average   | mended                    | 5      | 20 games | -        | +240 ±22          | +345 ±35                     | +86   | +1 ±1 (?)                        | 20 of 20        | -                                       |
| careless  | repair 1                  | 3 to 4 | 20 games | 150      | 0 ±33 (?)         | -7 ±41 (?)                   | -2    | -20 ±11                          | 11 of 20        | never                                   |
| careless  | repair 2                  | 4 to 5 | 20 games | 250      | +11 ±28 (?)       | +34 ±37 (?)                  | +8    | -13 ±7                           | 15 of 20        | 29.5 (?)                                |
| careless  | runningShoes              | 3      | 20 games | 200      | -8 ±27 (?)        | -6 ±33 (?)                   | -2    | +50 ±14                          | 8 of 20         | never                                   |
| careless  | bigCoffeeMachine          | 3      | 20 games | 80       | -4 ±10 (?)        | -1 ±9 (?)                    | 0     | +2 ±4 (?)                        | 1 of 20         | never                                   |
| careless  | fullDays                  | 3      | 20 games | 50 a day | -186 ±30          | -181 ±29                     | -45   | +18 ±10                          | 0 of 20         | no                                      |
| careless  | coffeeBreaks              | 3      | 20 games | 20 a day | -81 ±28           | -88 ±26                      | -22   | +16 ±12                          | 1 of 20         | no                                      |
| careless  | everything                | 3      | 20 games | -        | -270 ±37          | -261 ±41                     | -65   | +55 ±18                          | 0 of 20         | -                                       |
| careless  | mended                    | 3      | 20 games | -        | +170 ±24          | +249 ±23                     | +62   | 0 ±1 (?)                         | 20 of 20        | -                                       |
| careless  | runningShoes              | 5      | 20 games | 200      | +18 ±35 (?)       | +2 ±39 (?)                   | +0    | +9 ±6                            | 10 of 20        | over 100 (?)                            |
| careless  | bigCoffeeMachine          | 5      | 20 games | 80       | 0 ±7 (?)          | -4 ±8 (?)                    | -1    | 0 ±0 (?)                         | 1 of 20         | never                                   |
| careless  | fullDays                  | 5      | 20 games | 50 a day | -170 ±35          | -157 ±45                     | -39   | +6 ±6 (?)                        | 2 of 20         | no                                      |
| careless  | coffeeBreaks              | 5      | 20 games | 20 a day | -72 ±28           | -84 ±40                      | -21   | 0 ±3 (?)                         | 4 of 20         | no                                      |
| careless  | fullDays and coffeeBreaks | 5      | 20 games | -        | -239 ±29          | -231 ±40                     | -58   | +7 ±5                            | 0 of 20         | -                                       |
| careless  | everything                | 5      | 20 games | -        | -232 ±33          | -235 ±42                     | -59   | +17 ±9                           | 0 of 20         | -                                       |
| careless  | mended                    | 5      | 20 games | -        | +202 ±20          | +296 ±32                     | +74   | +0 ±0 (?)                        | 20 of 20        | -                                       |

### Bought with the inn's own money

From Saturday evening on, one after the other, as soon as there is money for the next. With how many of the games had it by Wednesday, and the evening by which half of those had. The last column has nights still to be paid in it.

| Player    | Buys, in this order              | Games    | Bought by Wednesday                                  | Money on Wednesday  | Against buying nothing |
| --------- | -------------------------------- | -------- | ---------------------------------------------------- | ------------------- | ---------------------- |
| attentive | repair, repair                   | 20 games | repair 5%, Monday; repair 0%                         | -130 (-339 to 79)   | -2 ±3 (?)              |
| attentive | bigCoffeeMachine, repair, repair | 20 games | bigCoffeeMachine 35%, Saturday; repair 0%; repair 0% | -154 (-339 to 79)   | -16 ±22 (?)            |
| attentive | fullDays, repair, repair         | 20 games | fullDays 100%, Saturday; repair 0%; repair 0%        | -292 (-537 to -85)  | -207 ±45               |
| attentive | runningShoes, repair, repair     | 20 games | runningShoes 0%; repair 0%; repair 0%                | -118 (-339 to 79)   | 0 ±0 (?)               |
| average   | repair, repair                   | 20 games | repair 0%; repair 0%                                 | -380 (-506 to -200) | 0 ±0 (?)               |
| average   | bigCoffeeMachine, repair, repair | 20 games | bigCoffeeMachine 40%, Saturday; repair 0%; repair 0% | -408 (-518 to -280) | -19 ±19 (?)            |
| average   | fullDays, repair, repair         | 20 games | fullDays 100%, Saturday; repair 0%; repair 0%        | -569 (-672 to -414) | -206 ±45               |
| average   | runningShoes, repair, repair     | 20 games | runningShoes 0%; repair 0%; repair 0%                | -380 (-506 to -200) | 0 ±0 (?)               |
| careless  | repair, repair                   | 20 games | repair 0%; repair 0%                                 | -435 (-568 to -292) | 0 ±0 (?)               |
| careless  | bigCoffeeMachine, repair, repair | 20 games | bigCoffeeMachine 45%, Saturday; repair 0%; repair 0% | -470 (-568 to -362) | -34 ±18                |
| careless  | fullDays, repair, repair         | 20 games | fullDays 100%, Saturday; repair 0%; repair 0%        | -621 (-730 to -520) | -181 ±29               |
| careless  | runningShoes, repair, repair     | 20 games | runningShoes 0%; repair 0%; repair 0%                | -435 (-568 to -292) | 0 ±0 (?)               |

### The same with 250 on Saturday evening

As much as the plan reckons with. What was put there for it is taken off again in the last column.

| Player    | Buys, in this order              | Games    | Bought by Wednesday                                               | Money on Wednesday  | Against buying nothing |
| --------- | -------------------------------- | -------- | ----------------------------------------------------------------- | ------------------- | ---------------------- |
| attentive | repair, repair                   | 20 games | repair 100%, Saturday; repair 0%                                  | -51 (-289 to 166)   | -98 ±43                |
| attentive | bigCoffeeMachine, repair, repair | 20 games | bigCoffeeMachine 100%, Saturday; repair 100%, Saturday; repair 0% | -119 (-369 to 76)   | -166 ±35               |
| attentive | fullDays, repair, repair         | 20 games | fullDays 100%, Saturday; repair 100%, Saturday; repair 0%         | -286 (-406 to -54)  | -307 ±50               |
| attentive | runningShoes, repair, repair     | 20 games | runningShoes 100%, Saturday; repair 0%; repair 0%                 | -104 (-274 to 52)   | -186 ±35               |
| average   | repair, repair                   | 20 games | repair 100%, Saturday; repair 0%                                  | -352 (-488 to -208) | -151 ±41               |
| average   | bigCoffeeMachine, repair, repair | 20 games | bigCoffeeMachine 100%, Saturday; repair 100%, Saturday; repair 0% | -431 (-568 to -262) | -222 ±47               |
| average   | fullDays, repair, repair         | 20 games | fullDays 100%, Saturday; repair 100%, Saturday; repair 0%         | -553 (-673 to -456) | -359 ±38               |
| average   | runningShoes, repair, repair     | 20 games | runningShoes 100%, Saturday; repair 0%; repair 0%                 | -400 (-564 to -287) | -196 ±29               |
| careless  | repair, repair                   | 20 games | repair 100%, Saturday; repair 0%                                  | -417 (-501 to -319) | -157 ±41               |
| careless  | bigCoffeeMachine, repair, repair | 20 games | bigCoffeeMachine 100%, Saturday; repair 100%, Saturday; repair 0% | -500 (-579 to -399) | -235 ±43               |
| careless  | fullDays, repair, repair         | 20 games | fullDays 100%, Saturday; repair 100%, Saturday; repair 0%         | -588 (-664 to -493) | -297 ±34               |
| careless  | runningShoes, repair, repair     | 20 games | runningShoes 100%, Saturday; repair 0%; repair 0%                 | -475 (-537 to -403) | -206 ±33               |

<!-- end of tables -->
