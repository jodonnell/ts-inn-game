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

| | Sat | Sun | Mon | Tue | Wed |
|---|---|---|---|---|---|
| Mortgage | 100 | 125 | 150 | 175 | 200 |
| With Sally | 130 | 155 | 180 | 205 | 230 |
| Left a night with 3 full rooms (190) | 60 | 35 | 10 | -15 | -40 |
| Left a night with 5 full rooms (290) | 160 | 135 | 110 | 85 | 60 |

Guests pay as they check out, so the money really comes in lumps. With a good Friday and Saturday there is about 250 on
Saturday evening: enough for one room, or for some relief, but not for both.

| To buy | Price | Kind |
|---|---|---|
| Repair the first room | 150 | growth |
| Repair the second room | 250 | growth |
| A coffee machine that holds 8 cups, not 4 | 80 | relief |
| A basket | 120 | relief |
| Sally works full days | 50 more each day | relief that goes on costing |
| Sally may drink coffee | 20 more each day | relief that goes on costing |
| Running shoes, as now | 200 | relief |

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
      to ask which are open. *The riskiest item.*
- [x] 2.2 **The storm closes Rooms 4 and 5**, across from each other at the far end of the hallway. It happens on Saturday,
      as the last guest of each checks out. Whoever sleeps there on Friday night stays only that one night. Three rooms are left.
      A room only closes once nobody is in it, its bathroom or its doorway, with its door shut and its key on the hook. No
      state with a player shut in is taken. What belongs to other rooms or to nobody (bags, towels, sheets, cups) goes back
      where it belongs, or an open room could never be clean again. A note tells players what happened.
- [x] 2.3 **Repair them in the shop**, one after the other. A room is open the next morning, but filthy, so it has to be made
      up before it earns anything.

### Things that save you

- [x] 3.1a **The coffee machine holds 4 cups.** Then somebody has to make more, as in the morning. On every day, the first
      one too. *The user's change; it was to be a machine that fills itself.*
- [x] 3.1b **The shop sells things for the inn** besides those for one player, paid once even if two players buy at the same
      moment. **A bigger coffee machine** is the first: it holds 8 cups instead of 4. It can be made better again later.
- [x] 3.2 **Sally works full days**, 7 AM to 7 PM, for 80 instead of 30. She is as slow as ever, and still smokes. It can be
      taken back on any evening, and she has something to say about that.
      *Measured with five dirty rooms and nobody else cleaning: 1 room on a short day, and 2 or 3 on a full one.*
- [ ] 3.2b **Sally may drink coffee**, for 20 more each day, agreed and taken back like her full days, and with or without
      them. A cup makes her walk and work half as fast again for some three hours of the inn. She takes one from the
      machine as she comes in, and another when it wears off, so it empties sooner. With none left she is as slow as ever,
      and says so. She never makes any herself. *The user's idea.*
- [ ] 3.3 **A basket**, to carry three things instead of one.

### See whether it works

- [ ] 4.1 **Count it.** Let the rules run from Saturday to Wednesday in several games, with good and with bad service, and
      with three, four and five rooms. Put the money of each evening in this plan, and change the prices if one choice is
      always right or the money never runs short.
- [ ] 4.2 **A save code from Saturday morning**, so that nobody has to play the first day again to try this.

**Stop here and play it.** Five days are about 45 minutes.

## What to look for as you play

- Did you say "fuuuuck" out loud, and on which day?
- Was there an evening on which you wanted two things and could pay for one?
- Did what you bought feel like rescue the next morning? For how long?
- Which chore were you sick of by Tuesday? That is the first person to hire.
- If you fell behind with the bank, did you care?

## Not in this version

- **The kitchen,** with orders by phone and trays to carry up. It is the first big thing to buy after this, if this works.
- **More staff:** a porter, somebody at the desk, a cook. Sally's full days show first whether a daily wage is a good trap.
- **Losing the inn,** and rooms beyond the five there are.

## To decide

None of it holds up the work.

- **Can you lose the inn?** Default: no. Play first.
- **Can Sally's full days be taken back?** Default: yes, or one bad evening ruins the rest of the game.
- **Do Rooms 4 and 5 stay shut until they are paid for, however long that takes?** Default: yes.
- **What happens after Wednesday?** Default: the mortgage goes on climbing, and nothing new comes.
