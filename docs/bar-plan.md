# The bar: plan

A bar is the inn's next big thing to buy after the kitchen. It gives players something to do between 5 and 11 PM, when little
goes on now, and it brings in cash for who works at it.

**Status:** all five stages are built. What the bots earned with it is under "What it brings in".

## Rules

- **It adds and never punishes.** No bar, no barkeeper or nobody awake costs no stars. Guests look in and go up again.
- **Seen and heard, not told.** What a guest wants is a picture over them. That they wait too long is how they drum.
- **Made by hand.** Each drink is a small thing of its own to do. Glasses are used, stand about and are washed.
- **Whom to serve another is the player's choice.** Drink pays, and is what makes the night loud.
- **Nothing new where the game has it.** Singing on the way home, hangovers with their coffee, curves and naps are used as they are.
- **It costs nothing while it isn't there.** No time per step while it isn't bought or is empty.

## The passage

The lobby's front door leads to a passage, and the kitchen and the bar are off that. All in tiles of the map:

| Room    | Corner   | Size    | Doors                                                    |
| ------- | -------- | ------- | -------------------------------------------------------- |
| Passage | (59, 23) | 19 by 7 | lobby at x 61, kitchen at x 61, bar at x 73              |
| Kitchen | (56, 29) | 12 by 6 | as it was, but 6 tiles further to the front              |
| Bar     | (72, 29) | 14 by 9 | in its back wall, which is the front wall of the passage |

- The front door opens on a short landing. The kitchen is straight ahead, and the passage goes off to the right to the bar.
- **A third door** fits at x 69, between the two, with a room up to 4 wide behind it, or at the passage's right end.
- **Why not closer:** the cellar is to the left, and the stairwell and Room 7 to the right. A tall back wall hides some 2.5
  tiles behind it and to its left, so rooms side by side in front of the passage need a gap between them.
- **The way to the kitchen is 6 tiles longer**, each way: 1.6 seconds walking and 1 running, or 2.6 and 1.6 minutes of the inn's
  time. Breakfast stays hot for 45.

What isn't bought is boarded up: the lobby's door while neither is, and then the door of the one that isn't.

## The bar

$480 in the evening's shop, open from the next day. From 5 PM until 11 PM guests come down one after another.

| Drink    | What one does                                                 | Price |
| -------- | ------------------------------------------------------------- | ----- |
| Whiskey  | Take the bottle and pour: hold E, the quickest                | $8    |
| Beer     | Hold E at the tap and let go when it is full: early is half a | $8    |
|          | glass, late runs over and has to be mopped                    |       |
| Cocktail | Hold E and shake for a while                                  | $13   |

- **Glasses:** 6. One is taken from the rack as a drink is made, stands before the guest, and is washed up at the bar's sink.
- **Pay:** in cash as the drink is handed over, with a tip that is best for a quick and well poured one.
- **Aim:** some $60 to $100 in an evening for who works at it. A room brings $50 to $90 a night. To be counted.
- **Drinks a guest has:** two to five. From the second on they are loud and tip more, and after that they sway, sing on the way
  home, and wake up hung over.
- **"Last one"** is a tap at a guest who waits for another. They grumble a little and go up when that is empty.

## Stages

1. **The passage,** with the kitchen off it. Saves of before go on, with all that was in the kitchen in it.
2. **The bar to buy,** and its look.
3. **Guests, drinks, glasses and pay.**
4. **What drink does,** and "last one".
5. **Fitting in:** events, power cut, fire, sounds, Spanish, `?event=bar`, counting, pictures.

## What it brings in

Counted with the decent bot, alone, which tends the bar beside all else, in 4 games from Friday to Wednesday, with the bar
given on Friday: `npm run count -- evenings nothing,bar 1-4 --player=decent --tends-bar --set=innShop.bar.price=0`.

|                     | Sat  | Sun  | Mon  | Tue  | Wed  |
| ------------------- | ---- | ---- | ---- | ---- | ---- |
| Taken at the bar    | $27  | $31  | $51  | $39  | $38  |
| Mortgage of the day | $131 | $150 | $180 | $223 | $253 |

Nights and breakfasts brought about $130 to 250 a day in the same games. So the bar has paid for itself after some two weeks,
helps with the mortgage and doesn't carry it. Four games are few: what else differs between them is chance. With a full house
and nothing else to do, an evening brought the same bot $59 to 138 (three evenings, at $1 to 2 less a drink).

### With people from the town

Since then people come in from the street too. Counted in 3 games each (seeds 1 to 3) from Friday to the Sunday of the week after,
with the bar given on Friday. The two-player crews are those of the branch `claude/playtest-numbers`. Taken at the bar,
from guests and townspeople together, in dollars on average, with the odd tip for something else in it:

|                              | Sat | Sun | Mon | Tue | Wed | Thu | Fri | Sat | Sun | Together |
| ---------------------------- | --- | --- | --- | --- | --- | --- | --- | --- | --- | -------- |
| Two, decent                  | 85  | 103 | 119 | 110 | 59  | 44  | 119 | 119 | 64  | 822      |
| Two, careful                 | 41  | 22  | 29  | 54  | 32  | 32  | 74  | 97  | 78  | 459      |
| One, decent                  | 74  | 0   | 20  | 24  | 39  | 42  | 15  | 64  | 0   | 278      |
| Two, decent, nobody tends it | 0   | 0   | 0   | 0   | 0   | 0   | 13  | 13  | 0   | 26       |
| One, decent, nobody tends it | 0   | 0   | 0   | 0   | 0   | 0   | 0   | 13  | 0   | 13       |

What guests paid for all else on the same nine days, with and without a bar to tend: two decent ones $1965 and $1746, two careful ones
$1655 and $1517, one decent one $1503 and $1503. So nothing shows that the rest of the work loses by it. But three games are few:
single evenings go from $0 to $164, and such differences are chance as well.

## Chosen without asking

These are in `open-questions.md` as well, under "The bar".
