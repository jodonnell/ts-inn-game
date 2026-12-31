# The town: a first slice

In the user's words:

> We don't want the cellar. We want a whole town around it. Think Escape from Duckov.

> Outside feeds the inn with rescued travelers, supplies, recipes, even odd trophies that become decorations. Then the
> inn feeds back through paying guests, meals or buffs, crafted gear, and rumors that point to specific risks. And make
> the links personal: rescue a baker, and now there's a breakfast option and a new regular. Bring back medicine, and an
> injured guest recovers over a few days. That way, combat isn't just resource farming, it changes the faces and
> routines back home. So the core loop is: host, learn what people need, venture out, bring back people and materials,
> then watch the inn grow. That growth makes the next trip feel motivated. You need money from the inn. You need
> resources, new characters, new unlocks from outside.

## What feeds what

| From outside                    | At the inn                                                                                | Which sends one out again             |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------- |
| The armorer, freed first        | Lives in a room for good. Gives a blue heart, mends it, and makes a second one            | Tells of the baker, metal             |
| The baker, freed after him      | Lives in a room for good, bakes, sits in the lobby. Bread is ordered and paid for         | Tells of a house further on, flour    |
| The staff, one after another    | Each has a room for good, and does their work by day: Sally, Lyle, Auguste, Ramona        | Each tells of the next, further out   |
| Medicine                        | A guest with a fever gets better day by day, then pays and thanks                         | Tells where something lies            |
| Flour                           | More loaves the next morning                                                              |                                       |
| A box of food                   | Four portions. Everybody who lives there has about one a day, by what is for dinner       | The slip says so as soon as one is up |
| A box of water                  | Four portions, one a day for each. Whoever has none minds by noon                         | The slip says so as soon as one is up |
| A trophy                        | Stands in the lobby, and is remarked on                                                   |                                       |
| Money, wood, metal              | Money at once. Wood and metal are kept for what is made                                   | What is built lacks some              |
| Tins, silver, paintings         | Sold to guests, by hand                                                                   |                                       |
| Peaches in tins, wine, coffee   | One of them goes into a feast                                                             | The stove says which it would be      |
| A burner, and pots              | The kitchen is built with them                                                            | The stove says where one would look   |
| A battery, and a rubber seal    | The scrubber is made better with them                                                     | The scrubber says where, as the stove |
| Comb, soap, book, blanket, wine | Kept in the chest. One guest a day at most asks for one of them, pays more and is happier |                                       |

| From the inn      | Outside                                      |
| ----------------- | -------------------------------------------- |
| Soup              | One more heart for the night                 |
| Pancakes          | Quicker feet for the night                   |
| Money from guests | More rounds in the pistol, a larger backpack |
| Scrap metal       | A filter for the mask: longer outdoors       |
| What guests tell  | Where to go, and what for                    |
| A bed             | Where something lies, by who has no money    |

Whoever comes in to ask for a room says what they have for it: money, a box of food or water, a day of making up rooms, or
a tip about where something lies, which is on the slip until somebody has fetched it. One or two more ask in a day than there
are rooms, and stays for two or three nights if they pay. They wait for a while: an ordinary guest for about as long as a trip of a minute and a half
takes. A no costs nothing. While one is out, what is told of at the desk lies out there at once, and is off the slip as
soon as somebody has it. See `barter.ts`.

## This slice

One time round the loop: `?event=town`, in every build, alone or for two. It goes on for as many days as one likes, and is
never saved, as nothing is that has an `?event=`. It begins on an afternoon with a few guests and without a kitchen (with one by `&kitchen`), and one can be outside within five minutes. The
usual game is the same from its opening on: it is what begins with nothing in the address, and is saved.

### By day

- On the third day somebody who stays at the inn falls ill (`src/game/sim/events/fever.ts`), and lies in bed until the evening
  after that. With medicine they get better. A glass of water, which is one portion, buys some hours, once. Too late, a car comes
  for them, and they pay nothing. Later it may come again, but seldom. Medicine lies out there only for as long as somebody needs
  it and there is none at the inn or in a backpack: `whenNeeded` of a spot. `?event=town-fever` begins just before it, and
  `?event=town-fever-late` a few hours before the car comes.
- A guest in the lobby tells of somebody who hammers in the workshop at night. In a new game whoever checks out after the first
  guest tells of that. What was heard is on a slip at the lower right, with what is on the shelf and where a suitcase lies.
- Few calls, no evening bill: `src/game/sim/config.ts`.
- On about every second day something goes wrong, but never on the first: one thing at most, and none of the last twelve
  again. What there is stands in `src/game/sim/events/list.ts`: all that the inn has by itself, and what needs a town. Each can be
  tried out at an address of its own, such as `?event=town-cold`.
- Only a game with a town has these. Each can be left alone, at a price:

| Event                   | Address                    | What happens                                                                                                                                                                                                                                         | Left alone                                                                                         |
| ----------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| No mask                 | `?event=town-no-mask`      | Somebody knocks. Let in, they drink a box of water and are odd until evening                                                                                                                                                                         | They are gone by evening, and so is what they would have left                                      |
| The hose                | `?event=town-hose`         | A guest gets fuel out of the generator by night, and pays or puts it back                                                                                                                                                                            | Up to half a day's fuel is gone, and wet drops lead to a door                                      |
| He went out             | `?event=town-went-out`     | A guest sits near the inn. Hold E beside them, and they come along home                                                                                                                                                                              | They are back in the night, stand at the wall, and check out                                       |
| Something in the pantry | `?event=town-pantry`       | It runs about in the supply closet by night. After a few dashes it curls up                                                                                                                                                                          | It eats a portion of food each night                                                               |
| Two of the same bed     | `?event=town-two-groups`   | Two want a room, but not with the other here. Each has something for the inn                                                                                                                                                                         | Both go                                                                                            |
| The filter is full      | `?event=town-filter`       | The scrubber coughs. Hold E at it for 10 seconds. It can be left in between                                                                                                                                                                          | It stands still after an hour, or two with a bigger filter                                         |
| Mr Halloway             | `?event=town-mr-halloway`  | A guest has a friend in an armchair whom nobody else sees, and who wants a glass of water. He keeps the seat until evening, and leaves money                                                                                                         | He goes after three hours, and his friend minds                                                    |
| The only one            | `?event=town-only-one`     | Somebody pays $160 at 22:00 if nobody else, resident or guest, has got a room by then. If somebody has, they pay nothing, and mind                                                                                                                   | They go after three hours                                                                          |
| The receipt             | `?event=town-receipt`      | Somebody who stayed here once wants $45 back. While one hears them out they tell nobody else                                                                                                                                                         | They tell another guest in the lobby why every 40 minutes, for four hours, and each of those minds |
| Not a diner             | `?event=town-no-diner`     | Three take the inn for a diner. Served, they eat 3 portions and leave a tip: where something lies                                                                                                                                                    | They sit down to what is set out for guests, which is thin then. They go at 9:10                   |
| Air of their own        | `?event=town-own-air`      | A guest's machine has the generator burn 3 times as much. It is heard at the door of their room. They pay $70, or one walks off and pulls the plug: they mind, and leave the next day                                                                | It runs until 20:00                                                                                |
| The vote                | `?event=town-vote`         | The guests want somebody to stay in until 17:00, and then pay $20 each for a promise that was kept. If all who play are out before that, they pay nothing, and all of them mind                                                                      | One stands near the front door until 17:00, and only that one minds if all go out                  |
| Collected at the pumps  | `?event=town-walk-along`   | A guest comes along with whoever goes out next, follows like somebody who was found, and stays at the pumps. Back at 19:00, they pay $60. Left behind on the way, or scared off, they pay nothing and mind                                           | They go alone at 17:00, or at once if told no, and drink 2 portions of water once they are back    |
| One too many            | `?event=town-one-too-many` | By night a guest counts the others, and knocks at each door. Who counts along beside them has nobody woken, which takes a while, and half as long for two, and gets $40 if no door was knocked at. Who sends them to bed has them leave the next day | Whoever is in their room is woken, and minds                                                       |

They go on at the inn while one is out. A guest who goes for a walk then sits down out there on the same trip, where nobody sees them come, and
comes home with whoever found them, also if the other stays out. They don't come back by themselves from beside somebody.

- Who has nothing to do lies down on their bed: the time runs 40 times as fast until 19:30. With two, both have to.
- Soup and pancakes are eaten from the tray in hand with E, for the next trip. A larger magazine and a larger backpack
  hang beside the front door, inside. Each costs money and something that was brought home. A filter for the mask is
  a step further in, and takes only scrap metal (`WARES.filter`).

### What is built by hand

- The kitchen, Rooms 4 and 5, the east wing and a better scrubber are built with what was brought home, not bought. Each is a project: a row of stages, each with
  what it takes, for how long one holds E, and where. They are data in `src/sim/config/projects.ts`, and one more goes there.
- Over the thing itself is what its next stage takes, by picture, and how much of that the inn has. Once all of it is there E
  is held: 20 seconds for each stage, and half as long for two. All that the stage takes is used up as work on it
  begins, and the work stays done if one leaves.
- `src/sim/projects.ts` has the work, and knows nothing of the town. `src/game/sim/projects.ts` tells it by `ready` whether all is at
  hand, and takes what was used out of the storeroom. Without `projects` in the state all is bought, as in the classic game.
- One goes into the kitchen while it is being built. Until it is done nothing is cooked there, and the baker sits in the lobby. It
  opens with soup and pancakes. A room is worked on at its door in the hallway, and is open and filthy as soon as it is done.
- The burner is always in one spot of a map (`always`) until somebody has brought it home. If it is
  lost again before it is built in, it lies there once more. The battery and the seal of the scrubber (`PARTS` in `gives.ts`) lie
  where one would look for them, for as long as the scrubber lacks them and there is none at the inn or in a backpack.
  One that somebody has seen and left stays there until the next morning.
- **The east wing** has always stood there, and is won back in stages: the way in is cleared off the lobby, for two pieces of wood,
  and then wires for the lamps of its hallway take one of metal. Until then one works by lantern there. After that each of its five
  rooms is a project of its own, in any order. One takes two pieces of wood and one of metal, which fit into the first backpack, so
  it is about one good trip. The way in, the light and the first room together take less than Room 4 or 5 does.
- The way in is a part of the inn's world only once it is clear: `withWingsBuilt` in `src/sim/wings.ts`. Its rooms are boarded up until each is
  built, and filthy then. From the street the wing is seen from the first, dark until its hallway has light. The scrubber and the
  generator serve it without using more. The dark and bad air hold there too.
- Nobody sells a wing, a floor or a repair in a game with a town. The floors above aren't in it for now.
- **Its rooms are for who lives here first** (`src/game/sim/wingRooms.ts`). One can be given to them just as it was found, while guests
  are given only one that is made up. Whoever has its key in hand sees a line round who has no room yet, or round the door
  towards them. Who lives in one puts it in order by themselves by day, one thing after another. Who is needed at work elsewhere in the inn, as in the
  kitchen, does that first. Towels that were taken off the rail are hung up again once the inn has clean ones. Who has a room
  elsewhere stays there.
- To try it: `?event=town-wing` begins at the way in, half cleared, with enough for the light and a room. `?event=town-wing-open`
  begins in the hallway once that is lit, with a room made up, one as it was found, and Ambrose without a room.
- **Shelves for the chest** (`shelves`) are put up at the old rack on the left wall of the supply closet, in two stages: two pieces of wood,
  and then two more and one of metal for brackets. Each adds 16 cells to the chest: see there. To try them:
  `?event=town-shelves` begins at the rack, with a full chest and all that both take.
- **The rain barrel** (`barrel`) stands under the gutter beside the front door, and its tap is at the old cask in the manager's room, on
  the other side of that wall, where both of its stages are built: two pieces of wood and one of metal for the cask and the pipe, then one
  of metal and pots for the filter. From then on it fills while it rains, by how hard, and holds 6 portions of water (`BARREL` in
  `src/game/sim/barrel.ts`). E takes all whole ones, which go to the water of the inn. What is in it is worked out from the weather since
  it was last emptied (`Town.barrel`), so nothing is stepped. One sees it in a tube of glass at the tap and in the barrel out there, and hears it drip
  in at the tap and through one door. Over a week it gives some 29% of what four people drink, if it is emptied each day, and it varies a lot: see
  `docs/done/last-inn-numbers.md`. To try it: `?event=town-barrel` has all that it takes, `?event=town-barrel-full` has it built, full, in the rain.

### Dinner

- Once there is a kitchen there is a hot dinner at 18:30, by itself. Food that comes home later still makes a dinner until 20:30.
- **There are three, to pick at the stove** with E, by either player, from getting up until it is served. It can be changed until then.
  If nobody picks, it is the usual one. A pick holds for that day only.

  | Dinner    | Portions for so many heads | With 6 | What it does                                                            |
  | --------- | -------------------------- | ------ | ----------------------------------------------------------------------- |
  | Thin soup | A quarter, rounded down    | 1      | No star, and some say so                                                |
  | The usual | Half, rounded down         | 3      | A star, for a day                                                       |
  | A feast   | One each, and a good thing | 6      | Two stars, for two days, and each guest who is there pays $15 (`FEAST`) |

- **Breakfast takes less once there is a kitchen:** half a portion each, rounded up, and a thin one half of that. So a proper breakfast
  and the usual dinner take one each a day together, as before. With soup it is three quarters, and with a feast one and a half. For a single head
  soup saves nothing, as the usual one takes nothing either.
  On the day on which the kitchen gets done breakfast took it all, so the usual dinner takes nothing more. If nobody had breakfast,
  a dinner takes at least one portion. Days without a kitchen are as they were.
- **The good thing** is the first there is in the chest of tinned peaches, wine and coffee, by what one would miss least.
- **Too little for what was picked:** it is the best that there is enough for, and the slip says so, before and after. Soup can always
  be made of what breakfast left. With no food and no breakfast there is no dinner. While a breakfast is still to come, the stove keeps its food apart.
- Who meant to go out goes after it, and who ordered supper to their room comes down instead. The first of all waits
  until 20:00 for a player who is home and up. For that one the bell rings three times, and candles stand along the desk.
  From then on guests ring for coffee, towels and the like again. See `luxuries.ts`.
- While one is out, who is in builds, has dinner and opens the shop as ever. The first dinner doesn't wait for who is out, unless both are.
- A bell rings, and all guests who are up and in come down to the lobby for 90 minutes, sit there or stand if no seat is left, and are happier by a
  star for a day, or by what the table above says. Who is asleep or out isn't fetched, and who is ill or can't sleep has theirs brought up.
- There is a steaming pot between candles, a hot cup in every hand, warmer light, and they talk. Soup is pale and has no candles on its
  table, and at a feast there is a roast.
- `src/sim/dinner.ts` has what a dinner is, and knows nothing of the town. `src/game/sim/dinner.ts` says whether there is one,
  `tonight.ts` what it takes and which it will be, and `stove.ts` who picks.
- To try it: `?event=town-dinner` begins at the stove in the afternoon, with enough for any of the three. `?event=town-feast` begins in the
  lobby shortly before one is served.

### The shop

- It is open at any hour: E behind the desk, in the middle, when nobody there wants anything. Time goes on meanwhile. It
  closes with its button, with Escape, or by walking off with W or S. The arrows still move the mark, and left and right turn the pages.
- It has nobody to hire, and nobody is paid: see "Who is saved". The rules around it are in `src/game/sim/shopByDay.ts`.

### The chest

- It stands in the supply closet beside the larder, has 40 cells (8 by 5, `CHEST` in `numbers.ts`) and is packed by the rules
  of the backpack. All players share it. The rules are in `src/outside/town/sim/chest.ts`, and those of the inn around it in
  `src/game/sim/storeroom.ts`.
- Each of the two shelves that can be built for it adds two whole rows below the others (`SHELVES`, `Town.shelves`), so it has 56 and then 72
  cells, and all in it stays where it lay. The rack in the closet has a board for each of those rows, and on it more or less by how full that
  row is. The cells in the window get smaller where the screen is too low for all rows.
- Whoever comes home still has all of it in their backpack. Only money is the inn's at once. What nobody puts away goes out
  again, and takes up room there. What food and water there is can be put down at the larder too, with E. The first trip of a
  game puts its fuel down by itself, for either player to pour it, and who leaves the game for good has all put away but weapons.
  Nothing in a backpack is the inn's: neither the baker nor what is made for the night takes from there. Only what is handed
  over by whoever carries it comes out of there too, before the inn's own: a can for the generator, medicine for the guest who
  is ill, and the small thing that a guest asks for (`handedOver`).
- The slip says so the first time that one comes home with something, until it is put away or taken out again
  (`Town.unpacks`). What is to be built says so as well to who has some of what it lacks in their backpack.
- E opens it, with the backpack beside it. The keys, the mouse and the gamepad are those of a search outside, but things in
  the chest can be moved, turned and shoved as well, and F puts all away but weapons. It closes with Q, or by walking off.
- Food, water, fuel and medicine go from there to the places that the inn uses them from, and take no room in the chest.
- **Selling.** E at a guest opens the same two sides wherever that is, once E has nothing else to do there, with the price
  on each thing: what `FOUND` says that it is worth. Any guest buys anything, weapons too, but for who lives there, sleeps, is in
  bed or upset, and who only does what the town has them do (`isBuyer` in `src/game/sim/selling.ts`). The player also says the kind
  word that E would have said. Nothing goes from one side to the other there. It closes when either walks off. What is on the
  shelves, such as food, isn't sold any more.
- **Throwing away.** X, or the left trigger, held for 0.6 seconds (`THROWS_AFTER`) throws away what is marked, at the chest and
  beside a guest. It gives nothing and is for good, so the choice names the thing, as selling does. What there is only one of
  and is still to be built in lies out there again (`isLostAndNeeded`).
- Two can have it open at once. What one does goes by the cell that a thing lies in, and one after the other. Whoever is
  too late for something gets nothing.
- A weapon in the chest is anybody's. Whoever takes it out has it on them the next time they go out. Rounds stay with their player.
- The baker takes flour and coffee out of it, also what comes in later on a day that began without, and what is made for the
  night its wood and metal. `innHas` says how many the
  inn has of something, wherever that is, and `takenOut` takes one of them.

### Out, and home again

- From 6:00 until 2:00 one goes out by the front door, as often as one likes. Each of two goes on their own, and
  nobody waits at the door. What each has on both sides is in `town.people` (`src/game/sim/people.ts`): whether they are at the inn
  or in the street, their hearts, and what they fight with.
- Whoever goes out while the other is out joins them on the same trip, at the door, with a minute of their own. What is searched, the
  pump, the cars and who hunts are one for both. The trip is over as the last of them is in. Who only takes a bag to the big bin in the
  street doesn't go out by that. Whoever is still inside at 2:00 falls asleep, not at midnight as in
  the classic game.
- What was searched, taken and dropped stays so until the next morning, over all trips of a day, and so do the pump and the fuel in cars
  (`town.today`, `sim/trips.ts`). A baker who was scared off hides until then too. Who hunts is new each time.
- The inn goes on by its own rules while somebody is out, with only them as away: who stays minds it as ever, and has what the
  other had in hand. If nobody does, guests wait, ring, get cross and leave. It is as fast as ever, and both go by the same clock, which
  is `step`. No hours go by at once, in a night or as one rests, while anybody is out.
- Each window shows, plays and asks for only the place where its own player is (`src/game/session/apart.ts`), and foresees only that.
  The town is built bit by bit while one is still at the inn, also while a friend is out in it.
- Who is out sees at the edge, under their hearts, one thing that is to be seen to at the inn while a friend minds it: the phone rings, or
  else the power is out, or else somebody waits at the desk (`calledFor` in `src/game/ui/fromInn.ts`). Who is in sees that the friend
  is out, what is left of their minute, and whether they are down.
- At 3:50 it dawns, and all are brought in. From 2:55 one is told.
- The door leads each home who was away from it and stands in it. It takes longer if that leaves somebody behind whom nobody
  else is with: a friend who is down, or the baker. Whoever leaves the game for good is brought in with what they have.
- Whoever comes home before midnight stands in the lobby, just inside the front door, and the day goes on. What the inn uses is in
  its place at once. After midnight it is bed.
- What went on at the inn meanwhile is one line of the news of each, once they are home and up: who waits, whether the phone rings, who
  left, and what went out (`meanwhile.ts` in `src/game/sim`).
- Whoever falls out there by day wakes up in bed three hours later (`DAY.sleeps`), and until the morning if that would be past
  midnight. If all are, those hours go by at once. If only one is, the other goes on meanwhile, at the inn or out there again. The suitcase lies there on the next trip, and only on that.
- Only what is carried through the door counts. Who is down and helped up again loses nothing.

### Searching

E opens what one stands at. The game goes on. Its things lie covered in a window beside the backpack, and are uncovered one
after another: the rarer, the longer it takes, and each kind sounds different. What was uncovered stays so, for the other
player too. It closes as one walks away, rolls or shoots, and as one is hit.

| To do              | Keys and mouse              | Gamepad |
| ------------------ | --------------------------- | ------- |
| Move the mark      | Arrows, or point            | D-pad   |
| Take, or put back  | E, a number, click, or drag | A       |
| Take all that fits | F                           | Y       |
| Leave              | Q, Escape, or walk off      | B       |

The backpack is a grid of two rows, with a cell for each place, and things have to be packed into it (`sim/packing.ts`).
E and "all" put a thing into the first gap that is large enough, turned if need be, but never move what lies there already. So
one that is badly packed holds less. A bag that is taken up and the can at the pump need a gap too, so Tab opens the backpack
anywhere. Nothing can be left on the ground there. The other side of the window is a grid only for looks.

| To pack           | Keys and mouse          | Gamepad       |
| ----------------- | ----------------------- | ------------- |
| Put into a cell   | Drag, with R to turn it |               |
| Turn              | R                       | X             |
| Shove to the next | Shift and arrows        | LB with D-pad |
| Open, close       | B                       | View          |

Most things can lie anywhere, by how good a spot is. A comb, soap, a book, a blanket and wine lie mostly where one would look
for them (`LOOKED_FOR` in `gives.ts`): soap and combs in the shop, wine in the diner, books in luggage and cabs, blankets in
cars. A few lie elsewhere, so that nobody can count on it.

A backpack has 8 places, or 12. Things take 1, 2 or 4 of them. "All" takes what is worth most for its place first.

### Fuel

- **Out of a pump** (`sim/pumping.ts`): one large can a night, which is four places in the backpack. It runs by itself for 16
  seconds, half that while E is held, and is heard for 20 tiles.
- **Out of a car** (`sim/siphoning.ts`): three of the cars have some on a day, which its seed draws. The filler of
  each of them stands open, in a light. Everybody has a siphon, a hose with a hand pump. It is no weapon, takes no place in
  the backpack, and is never lost. E is held at the filler for 9 seconds, which needn't be at one go. The hose is then seen
  to lead from the car into a small can, and the strokes of the pump are heard for 5 tiles. That gives a small can, which is two places and a third of a large one. Who has no room for that can't begin.
  At its filler E gets the fuel out, unless one of the pumps is nearer, and anywhere else beside a car it searches it as before.
- The generator (`src/game/sim/generator.ts`) takes both, the largest first that its tank has room for. A large can lasts for four
  days with three guests, and a small one for a third of that.

- In a surge it burns twice as much, until the scrubber has a seal: see below.

### The air

- **The scrubber** stands beside the generator, and keeps the air of the inn good for as long as there is power. It costs no fuel of its own. One hears
  its hum up to two doors away, its fan turns, and its lamp is green, or amber while the air isn't good or its filter is full.
- **It is made better in three steps,** one after another, by hand as all that is built (`src/game/sim/scrubber.ts`). Each is seen on it from
  then on, and what the next is good for stands over it:

  | Step            | Takes                              | What it does                                                                                                      |
  | --------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
  | A bigger filter | 2 of metal                         | Without power the air is good for 8 hours rather than 4. Full, it coughs for twice as long before it stands still |
  | A battery       | 1 of metal and a battery from cars | Without power the scrubber runs on for 6 hours. The generator charges it twice as fast as it runs down            |
  | A seal          | 3 of metal and a seal              | In a surge the generator burns no more than usual                                                                 |

- **What the battery has left** is said by its four lamps, one for each quarter, the last of them amber. The fan turns more slowly with each, and the hum
  gets lower (`src/game/sim/scrubberPace.ts`). Whoever comes home to a dark inn is told for how many hours it still runs.
  A full filter stops the scrubber with the battery too, and a dark inn is as dark as without it.
- A seal lies mostly where one gets only with a filter for the mask. There are no surges before that either.
- `?event=town-scrubber` begins beside it, with all that the first step takes at hand and what the others take in the chest. The generator runs dry some
  minutes later, and there is a can of fuel.
- **The air** is one number of the town (`src/game/sim/air.ts`). Without the scrubber it is good for 4 hours of the clock (8 with a bigger filter), bad for 8
  more, and then there is none. With it that comes back twice as fast. On the first day it is always good.
- **Bad air** has three stages. Guests get dizzy and sway, then they accuse each other, which costs stars, and then they want to leave the next day. What they do is in
  `src/sim/badAir.ts`, which is told how bad it is in each step, and knows nothing of why. The picture gets pale at its edges. The slip says so, but only once it isn't good, and so is who is out told.
- **No air** is a setback, and nobody dies (`src/game/sim/noAir.ts`). The guests help each other out and leave without paying, with half
  of the food, water and fuel. Whoever was at the inn wakes up in bed the next morning, and the air is good again. If a friend is out just then they sleep
  for 3 hours only (`DAY.sleeps`), and the day goes on, but from 23:00 on it is until the morning too. There is always a can left if the tank is empty, and
  food and water for that day. Who is out just then stays out there, and is told at home what is gone.
- `?event=town-bad-air` and `?event=town-no-air` begin shortly before each.

### A surge

- Now and then the air gets bad everywhere at once, for 40 seconds. It is told of 30 seconds before by a sound, by the light, which turns a
  pale green in slow waves (evenly with reduced motion), and by a line.
- It is one for all, as the weather is, and drawn from the same seed (`src/shared/sim/surge.ts`): on one day in three, once, between 10:00 and 22:00. There
  is none before the first filter for the mask is made.
- In the street all who hunt notice sooner and from further off: see `docs/raid.md`. At the inn the generator burns twice as much, and one
  sees and hears the scrubber strain: its fan is faster and its hum higher. With a seal on it neither is so.
- `?event=town-surge` begins shortly before one is told of.

### The first trip

`?event=first-trip` begins it, in every build, alone or for two (`sim/firstTrip.ts`, `NIGHT.first`). In the
opening one gets to it from the lean-to (see below). One learns by it how it goes out there:

- Only the car nearest to the inn's door has fuel, and its mark is at the edge of the screen. The minute doesn't run and
  isn't shown, the evening stands still, and there is neither baker nor suitcase.
  The inn stands still meanwhile: no step of it is taken. `step` goes on, for the fight and the link, and is set back to a step after they
  left as they come home. So nothing at the inn has to know of it, and there is no second clock. The weather seen out there goes on by `step`, and is
  back where it was too. A friend's window takes a state from before its last one as the one to go on from.
- It is the one trip that takes both. The opening leads to it: who has all they need and is out in front of the door waits for the friend for
  25 seconds, as both are told, and then both go. All other trips are for each alone.
- One stays right there: nobody gets further than 3 tiles from the door and that car (`firstArea`). All beyond is next to black, and who
  goes up to its edge is told to stay. The enemy comes out of that dark. The neon sign is only a dark board, as it is lit at the end of the opening.
- One of clay comes once 3 seconds of fuel have run, from out of sight over open ground, 9 to 13 tiles off. Its sign takes a
  second and a half, about three times as long as usual, and its run is slower. Nobody comes after it.
- Whoever falls gets up again right there after 2 seconds with all they had, and is let be for some seconds.
- A line says what to do just then: the fuel, shoot, roll, or back in. Keys or buttons, by what one has in hand.
- It is over as soon as one of them comes in with fuel. Without it the door leads nowhere, and who lies there is
  waited for. If the fuel is gone with a friend who left, there is some in the car again.

### The opening

A new game begins with it, and is saved. So does one with `?event=opening`, to try it out without that, in every build, alone or for two (`src/game/sim/opening.ts`, `OPENING`):

- One wakes in the dark, with a lantern in hand, and hears the generator cough. With it lie a siphon, a pistol and a can. Who has all
  three and steps out into the street is on the first trip. Back home the fuel goes in the generator, the lights come on room by room, and
  one switches the sign on. The sign then says the name of the game: it is called Vacancy.
- No time goes by at the inn until then. `step` counts, but the rules of the inn see the first step of the morning all the while (`atRest`), and it is only
  drawn as at night. It is back at 0 as the trip begins, and as the first morning does, which is so always the same, and step 0 of play.
- Where one is in it is `town.opening`, which goes once it is over. X or Y held skips all of it: of two players both have to.
- Skipped or over, it leads to the same first morning (`firstMorning.ts`): one guest who leaves that day, two days of food and of water,
  a small can in the tank. A quiet line leads to the supply closet, and the guest tells whoever checks them out of the full fridge at the
  diner.

### The suitcase

> You lose everything. Like Souls, you get once to get it back.

- When all are down, each leaves what was in their backpack in a suitcase where they fell, and wakes up in bed. So does who is
  left behind as the other goes home. The plain pistol, and all at the inn, are never lost.
- It lies there on the next night that anybody goes out, and only on that. Going down again, or coming home without it, loses
  it for good. If nobody could get to where it is, it lies at the nearest place that one gets to.
- One or two of those who hunt keep it, and one of them has the owner's hat on.
- Either player can fetch either one, by one press and without searching. What doesn't fit stays there for a second go in the
  same night. A better gun takes the place of a worse one of its kind, which is left there.
- The news in the morning says where it is and that there is one chance; so does the slip. Outside it stands in a light, and a
  mark at the edge of the window leads there.

### Who is saved

- They are one list, `RESIDENTS` in `src/game/sim/residents.ts`, in the order of `RESCUED`: the armorer, then the baker, then the staff. Only the first
  who isn't home yet is out there. One more takes a look, a place on each map (`people`), a name and lines, and what they do.
- **Ambrose** mends pans, and is shut in at the workshop on the way to the diner. **Basil Crumb** is behind the diner. Both are
  freed by holding E, and then follow whoever is nearest. They duck when it gets dangerous, but not to be left behind. A first hit is
  a scare. After a second they run back and can't be freed again that night. They never die. They come in too if they are
  within 7 tiles of the door.
- **The staff** of the inn are found out there too, and nobody is hired or paid in a game with a town: `residentStaff` in
  `src/game/sim/config.ts`. They do what they do elsewhere once they are hired, by the same rules (`src/sim/livingIn.ts`), but begin from where
  they are, by hours of their own, and stop at once without a room, a portion, light or air. Each tells of the next:
  - **Sally** has shut herself up in the ambulance beyond the diner, and sweeps it. She makes up rooms from 10:00 to 14:30.
  - **Lyle** is by his van in the loggers' yard, from where on one needs a filter. He sees to cobwebs and floorboards from 8:00 to
    17:00. He is never late or away, as he lives there, and he and Sally have words as ever.
  - **Auguste** is in the kitchen of the loggers' house. Nobody orders breakfast to their room here, so he makes the one for everybody
    (`chefsBreakfast.ts`): he sets it out at half past eight, if nobody has it in hand by then, and later clears the dishes away. It
    takes as much food as from a player. Without a kitchen he says what he misses. Dinner is there with or without him.
  - **Ramona** is by the bunks behind it. She cleans the rooms of every wing from 9:00 to 17:00, and misses one until there is one. Nobody finds
    Mortimer, whose work she does too. She tells of the painting.
- **A room:** they wait in the lobby until somebody brings them a key, and do no work until then. E beside them with the key of a room
  that is ready gives it to them. They never pay or leave, and no guest gets that room any more (`livedIn` in the inn's state,
  which knows nothing of who they are). They sleep in its bed, and the armorer works at its desk.
- **Portions:** a box of food or water has four, and each guest and each of them has one of both a day (`portions.ts`). A thin breakfast is half
  of a proper one. With a kitchen the food is shared between breakfast and dinner: see "Dinner". If there are too few, guests go first. Whoever lives there and has had none by noon does no work until they have
  had some, and nobody works in the dark or in bad air. They say what they lack. They don't leave, and nobody dies of it. Who checks in after
  noon has had theirs, and so has who is brought home on that day. Once there is no air left they lie in their beds until the inn
  has aired, like the players. The slip says how many there are, and for how many.
- **The blue heart:** once he has a room, Ambrose gives each player one, by day. A hit takes it before the red one. It stays broken, also
  after a night's sleep, until he mends it for $10 (`MENDS`). It is on the slip, and beside the red one in the street.
- **What he makes** is a list, `MADE_BY_ARMORER` in `gives.ts`: a second blue heart for everybody who has one, for $120 and three pieces of
  metal. E at his desk opens a panel with all that he makes, in the look of the chest's (`src/game/sim/bench.ts`, `BenchWindow.tsx`). A
  broken blue heart comes first there, and is all that is offered away from his desk.
- **Rounds:** one piece of metal makes 5 cartridges, 4 shells or 6 nails, up to 25, 12 and 18 in one's pockets (`MADE_ROUNDS`). Shells and nails
  only for who has a gun for them in their backpack.
- **Better guns:** three steps for each gun and one for the knife, for $60, $90 and $130 with one, one and two pieces of metal
  (`STEP_COSTS`): see `docs/raid.md`. Pistols and knives are bettered for everybody at once. The larger magazine, which hangs at the
  front door too, is the pistol's first step. A found gun is bettered while it is in one's backpack.
- **A gun that is gone for good** has the same steps made again on another for half the money, and at most half the
  metal. A gun in a bag out there, or with a friend who is out, isn't gone. The town keeps how many of
  each step were made (`Town.made`), and that is held against all guns there still are.
- Basil bakes in the kitchen, and sits in the lobby in between. The first loaves need no flour, and after that a sack is a day of
  bread. Guests ask for it. Coffee has them pay more. He tells of Sally.
- To try it: `?event=town-armorer` begins beside the armorer, and `?event=town-residents` with both living at the inn, a broken blue
  heart, and what the second one takes. `?event=town-guns` begins beside him at his desk with something to
  pay with. `?event=town-sally` begins beside Sally, and `?event=town-staff` on a morning with all six
  living at an inn that has both wings.

What the inn earned a day on days 2 to 6, by a bot at the desk that lets no guest wait, in an inn that is always clean, with as much food,
water and fuel as it takes. Eight games of each, from the opening on, with three rooms, and nothing sold that was found:

| Who lives there                                | A day | Of what it was |
| ---------------------------------------------- | ----- | -------------- |
| Nobody                                         | $108  |                |
| The armorer                                    | $77   | 72%            |
| Both                                           | $56   | 52%            |
| Both, with a kitchen and a sack of flour a day | $97   | 90%            |

The same again for all six, by how many rooms the inn has without what is boarded up. The work that they save isn't counted, nor what is
sold, bread included. The bot isn't the same one, so compare within this table only. In brackets is how many rooms are left for guests:

| Who lives there | 3 rooms | 5 rooms, all mended | 8 rooms, with a wing | 10 rooms, with a wing all mended |
| --------------- | ------- | ------------------- | -------------------- | -------------------------------- |
| Nobody          | $82 (3) | $192 (5)            | $447 (8)             | $632 (10)                        |
| Two             | $49 (1) | $93 (3)             | $293 (6)             | $402 (8)                         |
| Four            | no room | $53 (1)             | $147 (4)             | $273 (6)                         |
| All six         | no room | no room             | $90 (2)              | $136 (4)                         |

One game differs from the next by up to half of that either way. All six leave two rooms for guests only with a wing. Without one, three of
them do.

### What they want

- Ambrose and Basil each want three things, one after another, once they have a room (`STORIES` in `src/game/sim/stories/residents.ts`). It
  is data with two kinds of steps: something to be fetched from a place, or to be taken to one and left there with E. All of
  the places are within a minute of the inn. On a map that has no such place it is one like it.
- Each says so when one talks to them, before all that they say otherwise. Once somebody has heard it out, it is on the slip in a few words, and
  the thing lies out there. It is never drawn otherwise. What is to be taken somewhere is handed over right then: into the backpack, else into the chest, and
  if that is full too, they keep it until there is room. Nobody pays for any of it. Both players share it.
- **When:** two days after they got their room, or got over the last. Something begins on one day at most over all stories, from 8:00 on,
  never on the day of a fever, and whoever has waited longest is first. After four days without anything they see to it themselves, and say so. The
  next comes all the same.
- **What stays** is on a shelf in the lobby behind the desk, and on the wall over it (`src/game/render/keepsakes.ts`): a sign, the lid of a kettle, a
  receipt, a jar of sourdough, a dish of butter, a note. With the sourdough there is a loaf more a day. Once he owes nobody
  anything, Ambrose mends blue hearts for nothing.
- To try it: `?event=town-ambrose-2` and `?event=town-basil-2` begin beside them, with the first done and the second to be told.

### Guests who come back

- Silas, Kevin, Judith, Hugo and Stanley (`REGULARS` in `src/game/sim/stories/regulars.ts`, the rules in `visits.ts` beside it) each come for a night, three times, at least three days
  apart. The first can come on the fifth day, and each other two days later than the one before. They have names and looks of their own.
- **When:** between 10:00 and 17:00, only if a room is ready with its key at hand and the sign is lit and says so, and in place of the next guest who would have come. They share the one beginning a day
  with what Ambrose and Basil want, never come on the day of a fever, and until 14:00 only the one who has waited longest may.
- **What they want:** Silas, that the power never goes out while he has a room. Kevin, a proper breakfast, for which he stays until 10:00 at least. Judith, a blanket from the inn, given with E. Hugo, to be
  talked to in the evening. Stanley, his key within 45 minutes. It is on the slip from when they said so at the desk.
- **If they got it,** they add $15 to their bill, and bring something the next time as they get their key: a little fuel, coffee, water, food, wine. What they say goes by it too.
  Whoever never got a room comes back all the same, says so, and that visit doesn't count.
- No event ever picks one of them, and none of them is ever a thief. They only mind what everybody in the house does.
- From 18:00 they sit in the lobby for a while, and each has something to tell once on every visit. After the third they leave something on the shelf, however it went.
- To try it: `?event=town-silas-2`, `town-kevin-2`, `town-judith-2`, `town-hugo-2` and `town-stanley-2` begin as they come in for the second time.

### The rest of the loop

- The guest who got medicine is better from day to day, up again after two, and pays and thanks.
- The trout stands on the front desk, and guests remark on it.

### Where the numbers are

| What                                                  | Where                             |
| ----------------------------------------------------- | --------------------------------- |
| What outside and inside give each other, and rarities | `src/outside/town/sim/gives.ts`   |
| How the night feels: searching, the baker, a suitcase | `src/outside/town/sim/numbers.ts` |
| When what happens                                     | `src/outside/town/sim/hours.ts`   |
| How much lies where                                   | `src/outside/town/sim/drawn.ts`   |
| Who hunts, how many, and where they come              | `src/outside/town/sim/hunters.ts` |

`test/game/sim/bots.ts` has bots that play whole days and nights. On 14 first nights each, a careful one brought the baker
home on about nine of ten, and a clumsy one on half. That was before anybody saw by a cone and heard, and hasn't been
counted again. They know the way and aim better than people do, and are out for only one
minute: so how tense three minutes are for a person is still to be played.

The bots in `scripts/count/` play the first days from the opening on and do all that a player does, at the inn and outside. What
came of it, and what each number of these days does, is in [last-inn-numbers.md](last-inn-numbers.md).

## Seeing, hearing and weapons

What one sees, who sees and hears one, and what one fights with is in [raid.md](../raid.md), with weapons as things in the
backpack and the suitcase.

## What comes next

- The border of the town. The inn knows of it in few places: `tick.ts`, `state.ts`, `check.ts`, `seats.ts`, `uproar.ts`
  and `autosave.ts`. But the town and the yard import each other, most of all in `yardView.ts`. What both fight with should get a folder of its own, and lint a rule that keeps the inn and the town apart.
- The Grand Hotel has things and enemies, but nobody to bring home yet.
- What was bought hangs beside the door only as words: it has no look of its own.

## The form of a map

A map is plain data, `TownMap` in `src/outside/town/sim/place.ts`, and nothing that runs. Another one takes the place of the
simple street of this slice in the one line `TOWN` of `src/outside/town/sim/theMap.ts`. All places are in units, 3200 a tile,
from the north-west corner, as in the yard. The camera looks from the south-east.

| Field       | What it is                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| `size`      | How large all of it is. Nobody gets out of that                                                         |
| `grounds`   | What the ground is, in areas, a later one over an earlier. Only for the eye                             |
| `things`    | All that stands there, walls too. Each blocks ways; it blocks shots and sight too unless it is `low`    |
| `buildings` | Those that one can go into: the whole area, and its doorways, which are gaps in the walls               |
| `spots`     | Where things can lie: a cupboard, crate or shelf, how good it is, and what is always in it, if anything |
| `dens`      | Where enemies could stand before they hunted, see raid.md. A map without any has nobody come            |
| `parts`     | Names of areas with how dangerous each is, for what is said and heard there                             |
| `people`    | Where somebody waits to be freed                                                                        |
| `home`      | The area before the inn's door in which one is home, and where one begins, for each player              |
| `lamps`     | Where light comes from. Only for the eye                                                                |

What has to be so, and what `test/outside/town/sim/theMap.test.ts` checks of whichever map is used:

- One gets from where one begins to every spot, den and person, and to the door, with a body of 1000 units each way.
- Enemies find their way over fields of a tile, from the middle of one to that of the next. So a doorway of one tile only
  works if it lies on whole tiles. The largest enemy reaches 1900 each way, and may stand wherever danger is 4: it needs
  ways of three whole tiles from there to the inn, but can't follow into a house, which is only fair.
- A spot is searched from as far as `NIGHT.reach`, with nothing between that is high, however thin a wall is.
- All ids are unique, and those of spots stay the same, as the state keeps what was searched by them.
- Nobody begins inside the area that is home, or the night would be over at once.
- `baker` is among the people. `trophy`, `flour` and `burner` are each always in some spot, and `medicine` has one for when it is needed. A map
  needs spots of the kinds where `LOOKED_FOR` has the battery and the seal, too.
- No den is within 10 tiles of the inn's door.
