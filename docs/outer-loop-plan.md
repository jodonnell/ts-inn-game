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

Worked out by hand, and not played yet. A night costs 90 in Room 1 and 50 in the others, as now. Sally costs 30 a day.

|                                      | Sat | Sun | Mon | Tue | Wed |
| ------------------------------------ | --- | --- | --- | --- | --- |
| Mortgage                             | 100 | 125 | 150 | 175 | 200 |
| With Sally                           | 130 | 155 | 180 | 205 | 230 |
| Left a night with 3 full rooms (190) | 60  | 35  | 10  | -15 | -40 |
| Left a night with 5 full rooms (290) | 160 | 135 | 110 | 85  | 60  |

Guests pay as they check out, so the money really comes in lumps. With a good Friday and Saturday there is about 250 on
Saturday evening: enough for one room, or for some relief, but not for both.

| To buy                                    | Price            | Kind                        |
| ----------------------------------------- | ---------------- | --------------------------- |
| Repair the first room                     | 150              | growth                      |
| Repair the second room                    | 250              | growth                      |
| A coffee machine that holds 8 cups, not 4 | 80               | relief                      |
| A basket                                  | 120              | relief                      |
| Sally works full days                     | 50 more each day | relief that goes on costing |
| Sally may drink coffee                    | 20 more each day | relief that goes on costing |
| Running shoes, as now                     | 200              | relief                      |

## Items, test first

- [x] 0 **Bring in `main`.** It has new guests on every day and twice as many phone calls, both of which this needs.

### The money matters

- [x] 1.1 **Stars change what a guest pays.** 5 stars: 20% more. 4: the full price, as every stay starts there. 3: 80%.
      2: 50%. 1: 25%. The report shows what was lost or won by it.
- [x] 1.2 **The mortgage climbs** by 25 a day from Sunday on. The evening's bill also says what tomorrow's will be, so that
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
- [x] 3.2 **Sally works full days**, 7 AM to 7 PM, for 80 instead of 30. She is as slow as ever, and still smokes. It can be
      taken back on any evening, and she has something to say about that.
      _Measured with five dirty rooms and nobody else cleaning: 1 room on a short day, and 2 or 3 on a full one._
- [x] 3.2b **Sally may drink coffee**, for 20 more each day, agreed and taken back like her full days, and with or without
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
| A proper plunger       | 30    | the inn | blocked toilets and floods take half as long              |
| Labels in the fuse box | 30    | the inn | the power is back in half the time                        |
| Bigger trash cans      | 40    | the inn | each holds 5 things, not 3                                |
| A doormat              | 40    | the inn | who comes in from the rain leaves 2 patches of mud, not 4 |
| Spare linen            | 50    | the inn | 4 spare sheets and towels, not 2                          |
| A better mop           | 60    | you     | mud takes half as long                                    |

- [x] 3.6 **The weather comes back.** Found in 3.5: after Friday it never rains and the power never goes out, so that the
      doormat, the labels and the mop help nobody. Now it rains from noon to the evening on Sunday, and on Tuesday there is a
      thunderstorm in the afternoon that puts the power out once. No room is damaged. The evening before, the page with the
      bill says so ("Rain tomorrow."), so that one can buy something against it.
      _Measured with three full rooms: 9 patches of mud on Sunday and 8 on Tuesday, and half of that with the doormat._

### See whether it works

- [ ] 4.1 **Count it.** Let the rules run from Saturday to Wednesday in several games, with good and with bad service, and
      with three, four and five rooms. Put the money of each evening in this plan, and change the prices if one choice is
      always right or the money never runs short. Each thing that is bought should
      earn back its price in two to four days, in time or money. What nobody would buy gets cheaper or better, and what
      everybody would buy first gets dearer.
- [ ] 4.2 **A save code from Saturday morning**, so that nobody has to play the first day again to try this.

**Stop here and play it.** Five days are about 45 minutes.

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

- [ ] 4.3 **Things that earn**, and cost something else:

| To buy                    | Price | What it does                          | But                       |
| ------------------------- | ----- | ------------------------------------- | ------------------------- |
| A tip jar                 | 40    | who gives 5 stars leaves 5 more       | nothing from anybody else |
| Better beds, room by room | 70    | a night there costs 15 more           | who pays more minds more  |
| A vending machine         | 100   | sells a snack to most guests each day | wrappers on the floor     |

- [ ] 4.4 **Things that calm**, and are odd:

| To buy                   | Price    | What it does                               | But                                  |
| ------------------------ | -------- | ------------------------------------------ | ------------------------------------ |
| Earplugs by each bed     | 60       | noise at night bothers guests half as much | they miss the phone, and their alarm |
| A faster washer          | 90       | washes in half the time                    | it is louder                         |
| A cat                    | 90       | no more mice                               | sleeps on beds that are made         |
| Gum for Sally            | 10 a day | she smokes half as long                    | she complains about the gum          |
| Chocolates on the pillow | 15 a day | a room made up wins more                   | mice, unless there is a cat          |

### 5 Guests you choose

Until now there is much to buy, but little to decide. Who is short of money says yes to people they shouldn't.

- [ ] 5.1 **Somebody asks on the phone for a room for tomorrow**, and says what they are like and what they pay. Yes or no.
      Yes keeps an open, free room for them, for all players. No costs nothing. Nobody who answers: they ask elsewhere.
- [ ] 5.2 **The hen party.** Three women in one room for one night, for three times its price. They come home late and drunk,
      sing, keep their neighbors awake, and leave the room a ruin. Those neighbors pay less for it, by their stars.
- [ ] 5.3 **Two more who tempt**, each bad in another way, such as a man who pays double and minds everything, or a family
      with the children of the first morning. At most one asks on a day, and more often if the inn owes the bank.
- [ ] 5.4 **Count it**, as 4.1 does: always yes and always no must both be worse than choosing.

### 6 The kitchen

It earns money and ruins the morning. Breakfast only, at first.

- [ ] 6.1 **A kitchen behind the lobby**, shut with boards until it is bought in the shop. The dearest thing there.
- [ ] 6.2 **Guests order breakfast**, on the phone or as they go to bed: toast, eggs or both, by a time. It goes on their bill.
- [ ] 6.3 **Cook it.** Toast and eggs each take a while by themselves, and burn if nobody comes back for them.
- [ ] 6.4 **Carry it up on a tray**, which takes both hands. It gets cold on the way. Hot and in time wins stars, cold or
      burnt loses them.
- [ ] 6.5 **Wash up.** Trays and plates come back from the rooms, and without a clean plate there is no breakfast.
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
