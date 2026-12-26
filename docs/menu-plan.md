# The menu: plan

More meals for the kitchen, bought one after another on a small tree in the evening's shop. More meals are more orders,
and more money.

**Status:** built. `?event=menu`, `menu-supper` and `menu-shop` begin a game with it.

## Rules

- **One table.** All meals are in `src/sim/config/recipes.ts`: what each is made on, by which steps, how long, what it
  costs. Everything asks that table, the chef too.
- **Every meal is its own thing to do with the hands**, in few steps. What goes wrong is seen and heard, never read.
- **Nobody is worse off for buying one.** An order that never comes costs what it does now, once a stay, and not more.
- **Spread, not piled up.** Breakfast goes on for longer with more on the menu, and the second branch is another time of day.
- **Nothing for what isn't bought:** no time per step, no order, and a bare counter where it will stand.

## The tree

It is the page "The menu", there as soon as the inn has bought the kitchen. What is bought is on the menu the next day.

```
kitchen ─┬─ juice $80 ──── pancakes $140 ── full breakfast $190
         ├─ more trays $90 ── heat lamp $120
         └─ soup $120 ──── sandwiches $170
```

| Bought         | How it is made                                                                        | Goes wrong                             | Guest pays |
| -------------- | ------------------------------------------------------------------------------------- | -------------------------------------- | ---------- |
| Juice          | Hold E at the press until the glass is full                                           | Nothing. It is cold anyway             | $10        |
| Pancakes       | Pour, and turn them once bubbles stand on them, then wait for the other side          | Either side burns: smoke, brown, black | $40        |
| Full breakfast | Bacon goes into the pan beside eggs that are on already. It is quicker than they are  | It curls up and burns before the eggs  | $25 more   |
| Soup           | Put the pot on and stir it now and then until it is done. It is four bowls, and keeps | It catches, and smokes                 | $18        |
| Sandwiches     | On a tray, of what the slip shows: two or three of ham, cheese and tomato             | It isn't what they wanted: tip it out  | $22        |
| More trays     | Five in place of three                                                                |                                        |            |
| Heat lamp      | A tray that is put under it stays as hot as it was. There is room for three           |                                        |            |

## Orders

- **Breakfast** is ordered at bedtime as now. 80 of 100 guests want one, and 5 more for each of its three meals. The last
  time for it is 9:30, and half an hour later with pancakes and with the full breakfast each.
- Juice comes beside half of all breakfasts. The full breakfast is toast, eggs and bacon on one tray. Pancakes and the full
  breakfast are ordered twice as often as anything that was there before, for them to be worth their price.
- **Supper** is ordered in the afternoon by who is in their room, for between 5:15 and 8:30 PM. Soup alone has 45 of 100
  want it, and with sandwiches it is 70, some of whom want both.
- **Tastes:** early birds love pancakes, who is in a hurry juice, party animals the full breakfast, night owls soup, and the
  easygoing sandwiches. They want theirs far more often than anything else.

## The kitchen

It gets one tile deeper, to the front. All that is new stands along the front there, where nobody can be in a save of before:
trash can, juice press, hot plate, the pass with the lamp over it, soup pot, three bowls for sandwiches, cabinet.

## Chosen without asking

These are in `open-questions.md` as well, under "The menu".
