# Always a little under water: plan

A rough version of the game from day to day, to find out whether it is fun. It covers Saturday to Wednesday, the five
days after the storm. Commits are named `Loop N: ...`.

## The idea

You are drowning, so you buy something that saves you. It does, for a day or two. But it left you broke, and what earns
more money also makes more work, so you are drowning again.

- **Relief** takes a chore away, and earns nothing.
- **Growth** earns money, and makes work.
- **The mortgage climbs**, so that staying small stops paying.

It gets harder because the player chose to grow, not because a day has a higher number. You can't lose yet: debt piles up,
and the bank gets nastier.

## Rules

- What the inn buys is the inn's, for all players at once. Only shoes and the basket are one player's own.
- The first day plays as it does now, but for the coffee: see 3.1a.
- Every new number goes in `CONFIG`, and all words are in English and Spanish.
- Items that change what is saved or sent raise `SAVE_VERSION` and `VERSION`, with no upgrade of old saves.

## The numbers to start with

Worked out by hand, and changed in 4.1 by what a bot made of them. Not played by a person yet. A night costs 90 in Room 1,
50 in Rooms 2 and 3, and 80 in Rooms 4 and 5. Sally costs 30 a day.

|                                      | Sat | Sun | Mon | Tue | Wed |
| ------------------------------------ | --- | --- | --- | --- | --- |
| Mortgage                             | 90  | 120 | 150 | 180 | 210 |
| With Sally                           | 120 | 150 | 180 | 210 | 240 |
| Left a night with 3 full rooms (190) | 70  | 40  | 10  | -20 | -50 |
| Left a night with 5 full rooms (350) | 230 | 200 | 170 | 140 | 110 |

That is with four stars from everybody. Guests pay as they check out, so the money really comes in lumps. There is about 245
on Saturday evening after good service and 195 after bad: enough for both rooms, or for one and some relief, but not for all
one wants.

| To buy                                    | Price            | Kind                        |
| ----------------------------------------- | ---------------- | --------------------------- |
| Repair the first room                     | 60               | growth                      |
| Repair the second room                    | 100              | growth                      |
| A coffee machine that holds 8 cups, not 4 | 30               | relief                      |
| A basket                                  | 60               | relief                      |
| Sally works full days                     | 30 more each day | relief that goes on costing |
| Sally may drink coffee                    | 10 more each day | relief that goes on costing |
| Running shoes                             | 100              | relief                      |

## Items, test first

- [x] 0 **Bring in `main`.** It has new guests on every day and twice as many phone calls, both of which this needs.

### The money matters

- [x] 1.1 **Stars change what a guest pays.** 5 stars: 20% more. 4: the full price, as every stay starts there. 3: 80%.
      2: 60%. 1: 40%. The report shows what was lost or won by it.
- [x] 1.2 **The mortgage climbs** by 30 a day from Sunday on. The evening's bill also says what tomorrow's will be, so that
      nobody is surprised by it.
- [x] 1.3 **The bank writes.** Who can't pay all of it gets a letter with the bill: polite at first, then less so, and
      by the third openly rude. Nothing else happens. Once all is paid it is polite again.

### Rooms to win back

- [x] 2.1 **A room can be closed.** Nobody is offered it, comes for it, or cleans it, and it isn't in the report. Its door has
      boards across it and doesn't open. Today some 20 rules go through all guest rooms, so this first gives them one place
      to ask which are open. _The riskiest item._
- [x] 2.2 **The storm closes Rooms 4 and 5**, across from each other at the far end of the hallway. It happens on Saturday,
      as the last guest of each checks out. Whoever sleeps there on Friday night stays only that one night. Three rooms are left.
      A room only closes once nobody is in it, its bathroom or its doorway, with its door shut and its key on the hook. No
      state with a player shut in is taken. What belongs to other rooms or to nobody (bags, towels, sheets, cups) goes back
      where it belongs, or an open room could never be clean again. A note tells players what happened.
- [x] 2.3 **Repair them in the shop**, one after the other. A room is open the next morning, but filthy, so it has to be made
      up before it earns anything.

### Things that save you

- [x] 3.1a **The coffee machine holds 4 cups.** Then somebody has to make more, as in the morning. On every day, the first
      one too. _The user's change; it was to be a machine that fills itself._
- [x] 3.1b **The shop sells things for the inn** besides those for one player, paid once even if two players buy at the same
      moment. **A bigger coffee machine** is the first: it holds 8 cups instead of 4. It can be made better again later.
- [x] 3.2 **Sally works full days**, 7 AM to 7 PM, for 60 instead of 30. She is as slow as ever, and still smokes. It can be
      taken back on any evening, and she has something to say about that.
      _Measured with five dirty rooms and nobody else cleaning: 1 room on a short day, and 2 or 3 on a full one._
- [x] 3.2b **Sally may drink coffee**, for 10 more each day, agreed and taken back like her full days, and with or without
      them. A cup makes her walk and work half as fast again for some three hours of the inn. She takes one from the
      machine as she comes in, and another when it wears off, so it empties sooner. With none left she is as slow as ever,
      and says so. She never makes any herself. _The user's idea._
      _Measured with five dirty rooms and nobody else cleaning: 20% more done on a short day with one cup, 16% on a full
      one with three, as she smokes as long as ever. With an empty machine it is nothing._
- [x] 3.3 **A basket**, to carry three things instead of one.
      _Measured for the sheets and towels of three rooms, by the shortest way: 194 tiles to walk instead of 291. Who strips
      all beds first and only then fetches clean ones saves next to nothing._

### A lot to buy, most of it cheap

_The user's wish._ The big things make one save up. The small ones are what the money for them goes on instead. Each does one
thing that can be felt the next morning, by a number that is in `CONFIG` already, and none does all of a chore.

- [x] 3.4 **The shop has shelves**, as no page holds all of this: for you, for the inn, Sally, and repairs. One sees on each
      whether there is something new that can be paid for. Everything is on offer from the start, to be saved up for.
- [x] 3.5 **Eight small things.** All of one kind: a price, and one number that changes.

| To buy                 | Price | For     | What it does                                              |
| ---------------------- | ----- | ------- | --------------------------------------------------------- |
| A good broom           | 20    | you     | cobwebs take half as long                                 |
| A long phone cord      | 20    | the inn | one gets 8 tiles away with the phone, not 3               |
| A proper plunger       | 10    | the inn | blocked toilets and floods take half as long              |
| Labels in the fuse box | 10    | the inn | the power is back in half the time                        |
| Bigger trash cans      | 10    | the inn | each holds 5 things, not 3                                |
| A doormat              | 20    | the inn | who comes in from the rain leaves 2 patches of mud, not 4 |
| Spare linen            | 30    | the inn | 4 spare sheets and towels, not 2                          |
| A better mop           | 20    | you     | mud takes half as long                                    |

- [x] 3.6 **The weather comes back.** Found in 3.5: after Friday it never rains and the power never goes out, so that the
      doormat, the labels and the mop help nobody. Now it rains from noon to the evening on Sunday, and on Tuesday there is a
      thunderstorm in the afternoon that puts the power out once. No room is damaged. The evening before, the page with the
      bill says so ("Rain tomorrow."), so that one can buy something against it.
      _Measured with three full rooms: 9 patches of mud on Sunday and 8 on Tuesday, and half of that with the doormat._

### See whether it works

- [x] 4.1 **Count it.** Let the rules run from Saturday to Wednesday in several games, with good and with bad service, and
      with three, four and five rooms. Put the money of each evening in this plan, and change the prices if one choice is
      always right or the money never runs short. Each thing that is bought should
      earn back its price in two to four days, in time or money. What nobody would buy gets cheaper or better, and what
      everybody would buy first gets dearer.
      _Growing now beats hoarding, and money runs short. But relief isn't paid back in money: that waits for what a person
      makes of it. See below._
- [x] 4.2 **A save code from Saturday morning**, so that nobody has to play the first day again to try this.

#### What the count says

`scripts/count/run.mjs` has a bot play eight games for each row, Friday included, by walking and pressing E alone. How it
plays and what it can't do is in the notes on 4.1 in `docs/open-questions.md`. Each figure is an average, and ± is how far off
it may be by chance (a standard error).

**Money after the bill**, or with a minus what is still owed. It leaves out the nights that guests have slept but pay for as
they check out.

Before, with the prices as they were, measured with the same bot. One room could hardly ever be paid for:

|                            | Sat     | Sun      | Mon       | Tue       | Wed       | Thu       | 2nd Sun    |
| -------------------------- | ------- | -------- | --------- | --------- | --------- | --------- | ---------- |
| Good service, buys nothing | 114 ± 6 | 17 ± 14  | 25 ± 35   | -46 ± 32  | -95 ± 27  | -213 ± 31 | -649 ± 51  |
| Good service, one room     | 114 ± 6 | 17 ± 14  | 25 ± 35   | -65 ± 31  | -115 ± 25 | -234 ± 37 | -706 ± 59  |
| Good service, only things  | 57 ± 4  | -73 ± 15 | -61 ± 25  | -144 ± 50 | -234 ± 20 | -321 ± 46 | -757 ± 38  |
| Bad service, buys nothing  | 67 ± 7  | -78 ± 9  | -139 ± 15 | -313 ± 11 | -491 ± 15 | -690 ± 18 | -1464 ± 22 |
| Bad service, one room      | 67 ± 7  | -78 ± 9  | -139 ± 15 | -313 ± 11 | -491 ± 15 | -690 ± 18 | -1464 ± 22 |
| Bad service, only things   | 39 ± 2  | -133 ± 6 | -195 ± 8  | -360 ± 9  | -524 ± 15 | -722 ± 18 | -1497 ± 20 |

After:

|                                            | Sat     | Sun      | Mon      | Tue       | Wed       | Thu       | 2nd Sun    |
| ------------------------------------------ | ------- | -------- | -------- | --------- | --------- | --------- | ---------- |
| Good service, buys nothing                 | 245 ± 7 | 155 ± 15 | 197 ± 30 | 123 ± 25  | 68 ± 21   | -58 ± 24  | -564 ± 44  |
| Good service, one room                     | 245 ± 7 | 100 ± 15 | 200 ± 22 | 133 ± 34  | 88 ± 26   | -14 ± 36  | -464 ± 36  |
| Good service, both rooms                   | 245 ± 7 | 0 ± 15   | 108 ± 23 | 14 ± 24   | 5 ± 28    | -100 ± 18 | -443 ± 20  |
| Good service, a room, broom, mop, linen    | 245 ± 7 | 30 ± 15  | 99 ± 20  | 27 ± 27   | -31 ± 13  | -110 ± 36 | -499 ± 40  |
| Good service, only things                  | 130 ± 4 | -38 ± 25 | 28 ± 38  | -106 ± 32 | -105 ± 32 | -248 ± 34 | -699 ± 23  |
| Good service, a room, and Sally for longer | 245 ± 7 | 70 ± 15  | 155 ± 27 | 28 ± 38   | 0 ± 44    | -119 ± 36 | -605 ± 39  |
| Bad service, buys nothing                  | 193 ± 8 | 57 ± 10  | 48 ± 18  | -115 ± 13 | -275 ± 17 | -464 ± 18 | -1251 ± 21 |
| Bad service, one room                      | 193 ± 8 | -3 ± 10  | 6 ± 20   | -145 ± 15 | -307 ± 15 | -492 ± 19 | -1219 ± 16 |
| Bad service, a room, broom, mop, linen     | 193 ± 8 | -73 ± 10 | -61 ± 15 | -201 ± 23 | -323 ± 20 | -525 ± 19 | -1234 ± 26 |
| Bad service, only things                   | 103 ± 3 | -99 ± 9  | -117 ± 8 | -274 ± 17 | -414 ± 13 | -637 ± 13 | -1417 ± 12 |

"Only things" buys the small things for sale, the cheap ones first, as far as the money goes, and never a room.

**All that is theirs, after:** the money once the shop is shut, less what they owe, and with the nights slept but not paid.
This is what tells whether a purchase was worth it.

|                                            | Sat      | Sun      | Mon      | Tue      | Wed      | Thu       | 2nd Sun   |
| ------------------------------------------ | -------- | -------- | -------- | -------- | -------- | --------- | --------- |
| Good service, buys nothing                 | 302 ± 14 | 284 ± 15 | 227 ± 24 | 178 ± 23 | 97 ± 19  | -15 ± 26  | -489 ± 31 |
| Good service, one room                     | 242 ± 14 | 228 ± 17 | 219 ± 24 | 194 ± 27 | 118 ± 26 | 23 ± 38   | -433 ± 32 |
| Good service, both rooms                   | 142 ± 14 | 108 ± 18 | 127 ± 24 | 78 ± 24  | 30 ± 24  | -48 ± 19  | -414 ± 28 |
| Good service, a room, broom, mop, linen    | 172 ± 14 | 149 ± 16 | 126 ± 22 | 92 ± 15  | 23 ± 22  | -55 ± 26  | -470 ± 37 |
| Good service, only things                  | 87 ± 11  | 105 ± 21 | 34 ± 27  | -7 ± 26  | -78 ± 24 | -176 ± 19 | -655 ± 19 |
| Good service, a room, and Sally for longer | 242 ± 14 | 194 ± 16 | 164 ± 27 | 106 ± 36 | 50 ± 38  | -55 ± 40  | -559 ± 40 |

What the count was to reach, for good service:

- _Buying nothing goes under water:_ met, on Thursday. With the nights that are still to be paid, it has less each day.
- _A room repaired on Saturday gets ahead of buying nothing:_ met. It is level with it on Monday, 38 ± 27 ahead after four nights,
  on Thursday, and 56 ± 19 on the second Sunday. A room repaired on Saturday has only three nights to be paid by Wednesday,
  so one can't tell much by then. The second room isn't paid back by Wednesday: both are 28 ± 27 ahead of buying nothing on
  the second Friday, and no better than one room by the second Sunday (19 ± 44 more).
- _A room with some relief beats either alone:_ **not met.** It beats things alone by far (185 ± 46), but isn't better than the
  room alone (-37 ± 47, and behind it on every evening). See below.
- _On no evening can one afford all there is:_ met. The most that anybody had was 338, and all that is paid once costs 490.

**Relief doesn't pay in money.** The broom, the mop and the linen cost 70, and earned some 33 ± 47 in eight days next to a room. Who
buys only things ends 166 ± 34 behind who buys nothing. They save seconds, and the bot does more chores or waits in
them; guests hardly give more stars for it. That can't be mended by the price of a room, the mortgage or the repairs. It
would take things that are cheaper still, or that do more.

**Bad service is behind, but not at once lost.** It has 193 on Saturday, enough for both rooms, where it had 67. By Wednesday who
buys nothing owes 275 instead of 491, and that grew by 111 a day since Sunday instead of 138. But it does grow, from Tuesday
at the latest, whatever they buy, and then they can't buy anything more. A mortgage that good service can't carry with three
rooms is too much for bad service with any.

**In the second week everybody sinks.** The mortgage climbs by 30 a day without end, and there are only five rooms. For five
days that is as it should be. For longer, it would need an end to the climb, or more to earn: both are new rules.

A good player spends 57% of the day on what must be done with three rooms, 73% with four and 78% with five. The stars fall
from 3.1 to 2.6 and 2.5, which costs most of what a room brings in. That depends on the order in which the bot
works: it sweeps the cobwebs in the rooms last, and those are what guests mind most.

**Stop here and play it.** Five days are about 45 minutes. To start on Saturday at 6 AM, after a decent Friday, with $128 and
nothing bought:

1. This plays Friday and copies the code, in some 10 seconds:
   `npm run in-turn -- node scripts/count/run.mjs saturday 3 | tail -1 | pbcopy`. Without `| tail -1 | pbcopy` it also says what
   the inn is like that morning.
2. `npm run dev`, and open the address that it prints.
3. "Bring in a game from another computer", paste the code, "Bring it in", and then "Continue". If a game alone is saved in that
   browser already, it asks first, as this one takes its place.

The code is for one player. It gets old whenever `SAVE_VERSION` rises: then make it again.

## What to look for as you play

- Did you say "fuuuuck" out loud, and on which day?
- Was there an evening on which you wanted two things and could pay for one?
- Did what you bought feel like rescue the next morning? For how long?
- Which chore were you sick of by Tuesday? That is the first person to hire.
- If you fell behind with the bank, did you care?

## Once it has been played

The user picked these three, in this order, to be built after the stop above. What playing shows may change them, and
their numbers are first guesses.

### More to buy

First of all, as they are small. They need a rule of their own each, so the price is right only once the eight above are.

- [x] 4.3 **Things that earn**, and cost something else:

| To buy                    | Price | What it does                          | But                       |
| ------------------------- | ----- | ------------------------------------- | ------------------------- |
| A tip jar                 | 40    | who gives 5 stars leaves 5 more       | nothing from anybody else |
| Better beds, room by room | 70    | a night there costs 15 more           | who pays more minds more  |
| A vending machine         | 100   | sells a snack to most guests each day | wrappers on the floor     |

- [ ] 4.4 **Things that calm**, and are odd. All but the chocolates are there:

| To buy                   | Price    | What it does                               | But                                  |
| ------------------------ | -------- | ------------------------------------------ | ------------------------------------ |
| Earplugs by each bed     | 60       | noise at night bothers guests half as much | they miss the phone, and their alarm |
| A faster washer          | 90       | washes in half the time                    | it is louder                         |
| A cat                    | 90       | no more mice                               | sleeps on beds that are made         |
| Gum for Sally            | 10 a day | she smokes half as long                    | she complains about the gum          |
| Chocolates on the pillow | 15 a day | a room made up wins more                   | mice, unless there is a cat          |

### 5 Guests you choose

Until now there is much to buy, but little to decide. Who is short of money says yes to people they shouldn't.

- [x] 5.1 **Somebody asks on the phone for a room for tomorrow**, and says what they are like and what they pay. Yes or no.
      Yes keeps an open, free room for them, for all players. No costs nothing. Nobody who answers: they ask elsewhere.
- [x] 5.2 **The hen party.** Three women in one room for one night, for three times its price. They come home late and drunk,
      sing, keep their neighbors awake, and leave the room a ruin. Those neighbors pay less for it, by their stars.
- [x] 5.3 **Two more who tempt**, each bad in another way, such as a man who pays double and minds everything, or a family
      with the children of the first morning. At most one asks on a day, and more often if the inn owes the bank.
- [ ] 5.4 **Count it**, as 4.1 does: always yes and always no must both be worse than choosing.

### 6 The kitchen

It earns money and ruins the morning. Breakfast only, at first. 6.1 to 6.5 are a prototype, not yet played: what was
decided for it is in `docs/open-questions.md`, under The kitchen.

- [x] 6.1 **A kitchen behind the lobby**, shut with boards until it is bought in the shop. The dearest thing there.
- [x] 6.2 **Guests order breakfast**, on the phone or as they go to bed: toast, eggs or both, by a time. It goes on their bill.
- [x] 6.3 **Cook it.** Toast and eggs each take a while by themselves, and burn if nobody comes back for them.
- [x] 6.4 **Carry it up on a tray**, which takes both hands. It gets cold on the way. Hot and in time wins stars, cold or
      burnt loses them.
- [x] 6.5 **Wash up.** Trays and plates come back from the rooms, and without a clean plate there is no breakfast.
- [ ] 6.6 **Count it**, with three, four and five rooms.

### 7 Somebody else to hire

- [ ] 7.1 **A second employee**, by the day in the shop as with Sally's extras: quick, dear and unreliable. On some mornings
      they are late, or don't come at all, and are paid anyway. Who it is, and which chore they do, goes by the one that
      the user was sick of by Tuesday.
- [ ] 7.2 **Sally can't stand them.** They have words when they meet, and don't work in the same room. She says so when
      they are hired, and is unbearable when they are let go.

## Not in this version

- **More staff than that:** a porter, somebody at the desk, a cook.
- **Losing the inn,** and rooms for guests beyond the five there are.
- **A reviewer** among the guests, and **somebody from the bank** who comes to look. Ideas, not picked yet.

## To decide

None of it holds up the work.

- **Can you lose the inn?** Default: no. Play first.
- **Can Sally's full days be taken back?** Default: yes, or one bad evening ruins the rest of the game.
- **Do Rooms 4 and 5 stay shut until they are paid for, however long that takes?** Default: yes.
- **What happens after Wednesday?** Default: the mortgage goes on climbing, and nothing new comes.
