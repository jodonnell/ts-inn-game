# Architecture

The game as it is now. How it came to be is in `docs/multiplayer-core-plan.md` and
`docs/graphics-upgrade-plan.md`, and what is still to be decided in `docs/open-questions.md`.

An inn for one player, or two online. It is TypeScript, built by Vite, for the browser and for the desktop
(Electron). three.js draws the inn, React everything over it, Howler plays the sounds, PeerJS links two
players, and i18next has the words in English and Spanish.

## Layers

`main.ts` starts `src/newGame.ts`, which puts the parts together. Each folder may import only what is listed:

| Folder         | What it is                                                  | May import       | Packages               |
| -------------- | ----------------------------------------------------------- | ---------------- | ---------------------- |
| `src/sim/`     | The rules and their numbers: plain data in, plain data out  | nothing          | none                   |
| `src/net/`     | The connection, what goes over it, room codes               | sim              | peerjs                 |
| `src/save/`    | Saved games and save codes                                  | sim              |                        |
| `src/session/` | Running a game: alone, host or guest; input; menu; autosave | sim, net, save   |                        |
| `src/render/`  | Draws the state in 3D                                       | sim              | three                  |
| `src/ui/`      | Menus, conversations, clock, words, sounds                  | all of the above | react, howler, i18next |

All but `sim` may import `assets/` too. Lint enforces this (`inn/folder-imports` in `eslint.config.js`), and
`test/layerRules.test.ts` checks the lint rules. Within a folder too, no files may import each other in a circle:
`test/importCycles.test.ts` sees to that.

## The rules: `src/sim/`

- **`World`** is what never changes: rooms, walls, furniture, doors, markers, beds. It is plain data, written by
  hand in `rooms.ts`, and checked by `buildWorld.ts` when it is built.
  Each guest room has a desk with a chair, and `atDesk` is the spot beside it to sit down from.
- **A standard guest room is small or large.** `src/sim/roomSizes.ts` says which, for each. A small one has its right
  wall three tiles further in, and leaves that end of its plot empty. The doors, the bathroom and all other rooms are in
  the same place at either size (`innPlanWith` in `rooms.ts`).
- **The inn is one place.** Its rooms sit side by side on one map, in one set of units, and share walls. Each door
  between two rooms has an id (their names, sorted), and a doorway through the wall. Which room someone is in comes
  from where they stand: the floor under them, or their half of a doorway.
- **The street** is the one room outside. The front door opens onto it from the lobby. The walk-in of the opening is
  at the desk already, and new guests walk in from the end of the street. One who checks out, is turned away, gives up on a room or goes out for a while walks out of it and
  off along the street.
- **New guests** come in from the street during play (`arrivals.ts`), three on Friday afternoon, one after another
  (`CONFIG.arrivals`), for the two rooms that are free by then, and on every later day one or so for each room that is
  free by its evening, spread over the day (`later`). The state's
  `arrivals` has when each of those still to come does, drawn as the game starts and then as each day begins, and how many have. What they are like is
  drawn as they come, each unlike other new ones who are there: they are guests like all others from then on, and `cameLater` tells them from the walk-in of the
  opening, whom the report is about. They ring the bell, and a note tells who can't see them. While two or more
  of them are in the inn with no room promised, they turn on each other and all shout at once (`quarrel.ts`), over whoever of
  them talks to a player. That changes nothing about what they do. In place of the lines about a
  night in the storm and sleep they have some of their own (`TODAY` in `talking.ts`), and only who comes in wet speaks of
  the flooded road. They stay in until the next day.
  Players can offer them any free room: Room 5 while it is, and else another (`roomToOffer` in `freeRooms.ts`). In a full inn there is
  none to offer, and who is turned away then says that it is full. It costs nothing.
  An offer keeps no room: whoever gets the key first has it. Once others have all rooms, one who was offered one is `letDown`:
  they ask again, can be turned away and lose patience, until a room is free again (`keepPromises` in `talking.ts`).
  Nobody but the first guest (`firstGuest.ts`) waits at the desk for ever: who was offered a room, was told to wait or complains leaves once they were kept
  waiting for `keptWaitingMinutes`, pays nothing, and their key goes back on the rack (`losePatience` in `patience.ts`).
  A guest's `look` is a number in the state, for `lodgers.ts` in `src/render/`: a new one gets one that nobody there has.
- **Guests walk round** what stands in a room, by the shortest way (`ways.ts`), and from the row at the desk to the front
  door as the carpet goes: along the desk, then up to the door.
- **What goes wrong on later days** by chance is drawn as each of them begins, from Sunday on, by random numbers of its own
  (`troubles.ts`), out of the list in `laterEvents.ts`. `troubles` in the state has what that day brings and when it
  begins (`due`), and what has been `seen`. One is a mouse that comes in by the front door, as late on the first day,
  and never on a day with planned weather (`weather.ts`): its entry says `dry`. That weather is no event of the list.
- **How a day picks** is in `pickEvents.ts`, which knows no event by name. Nothing comes again before all others that
  could come were seen, more comes as days go on, and at times two on a day: how often is in `config/troubles.ts`.
- **To add an event** for later days, add one entry to `LATER_EVENTS` in `laterEvents.ts`:

  ```ts
  {
    id: "geyser",
    weight: 1, // how likely it is, next to the others
    fromDay: 3, // the first day on which it may come; Friday is 0
    comes: { from: 9 * 60, to: 18 * 60 }, // when it may begin, in minutes after midnight
    dry: true, // may be left out; it then comes on days with planned weather too
    notWith: ["mouse"], // may be left out; either of two may say it
    start: startGeyser, // (world, state, config) => state
    // Only for games begun to try it out, and may be left out, as each of the three may
    tryOut: {
      before: 120, // how long before it they begin, in minutes of the clock; else 30
      prepare: fillRooms, // (world, state, config) => state, as they begin
      inBed: true, // players are in bed by then, for what comes in the night
    },
  }
  ```

  At night `comes` goes on past `24 * 60`, up to `newDay`. What only comes in the course of another event has
  `comes: { in: "geyser", after: { from: 60, to: 180 } }`. `start` is called once, at the end of the step in which it
  begins. All else is the event's own: a file with its rules, which `tick.ts` runs, its numbers in `config/`, and what it
  keeps in the state, with its check. It has to end by itself, as `due` only says when it began, and as the next day
  begins nothing here clears up after it. `start` must do without the random numbers in `troubles`, for
  `comingTomorrow` in `troubles.ts` to stay right: that tells, on any evening, what the next day brings.
  `test/sim/troubles.test.ts` checks every entry by itself.
- **To try an event**, `withAsked(state, id, day, config)` in `troubles.ts` gives a state in which that day brings it and
  nothing else, whatever its `fromDay`. `laterDay` in `laterDay.ts` makes a whole game that begins half an hour of the
  clock before it, or as its `tryOut` says, with guests in the inn. They are asleep if that is before the morning. A development build does so with `?event=mouse`, and `&day=3` for another day
  than its first: press Play alone, or open it with `&seat=1` and `&seat=2` in two windows of a browser. That game is
  never saved, and leaves the saved one as it is.
- **A bed breaks** at midnight on some later days (`brokenBed.ts`), under a guest who then sits in it and shouts. While it is,
  `brokenBed` in the state has whose it is, where the spare bed is and who has hold of that (`spareBed.ts`). The spare one starts at the marker
  `spare-bed` in the supply closet. It follows its holders through open doors in the step in which they walk (`haul`), and holds
  back who gets too far from it. It is put up once it is near the broken one. If none comes, the guest's plan is
  `takesBed`: they sleep in the manager's bed and go home in the morning, and `sleepElsewhere` alone moves them.
- **Who comes in from the rain** leaves a few patches of mud in the lobby on their way in, and seldom one in the
  hallway: drawn as they come in (`mud.ts`), the same for the walk-in and who was out. Nobody leaves any on the way out,
  in a doorway or in a guest room. None is left over other mud, nor made up for further on, so it never stacks.
- **Guests** share one set of rules (`guests.ts`): see below.
- **`GameState`** is everything that changes, for all rooms at once: players, guests, who is still to come, keys, mud, mice, things
  on the floor, bins, the big can, bags, payments, which doors are open. It is plain JSON, so it can be sent, saved and compared.
  Nothing derived and no words are in it.
- **`tick(world, state, inputs, config)`** is one step, 20 a second. It returns a new state and leaves the old
  one alone. The same inputs always give the same game: no clock, no `Math.random`, only seeded numbers.
- **Nobody is "the player".** Players and guests have ids, and each is in a room. The rules take any number.
- **Units:** whole numbers, 3200 to a tile. All numbers that tune the game are in `config/`, by what they are about, and
  `config.ts` puts them together.
- **What E does** is worked out in one place, `interaction.ts`, for both the action and its hint. A guest who
  talks to a player never takes E from them: it picks an answer only beside that guest, with nothing else to use there. Last of all, with
  nothing to tap or hold, it has the player say something kind to a guest beside them who has nothing to talk about
  (`kindWords.ts`). One who comes home singing goes before a door, as they are soon gone. A kind word changes nothing for the guest, and only screen readers get a hint of it.
  Said to Sally it is marked, as there is one of her, and goes before a door that is further away. She grumbles something back (`grumbling.ts`), which changes nothing about what she does.
- **Doors** open and close with E, and stay as they are left. An open one can be closed from further away than anything
  else is used (`closeReach`), but only where E has nothing else to do in ordinary reach than put down what is in hand,
  and never from behind the counter. Walls block everyone but where a door is open, and nobody is moved from room to room: they walk. Guests open a closed
  door, go through and shut it behind them, but leave one that they find open as it is.
- **A guest room can be closed**, with its bathroom (`closedRooms` in the state). `openRooms.ts` tells which are open, and
  is what to ask where a rule goes through the guest rooms for one to give, clean, count or go to. Nobody opens the door of
  a closed one (`isBoardedUp` in `doors.ts`), and its key stays on its hook. A state in which a guest has one, or it is
  reserved, or in which anybody is shut in one, is refused. Its boards are made at the start, and only shown or hidden
  (`doorBoards.ts` in `src/render/`).
- **The storm closes some guest rooms** (`stormDamage.ts`), each from the day that the world has for it (`closesOn` in
  `rooms.ts`). Who settles in there before stays only until that day, and from then on nobody is given it, and Sally
  doesn't begin on it. It closes as soon as its guest has checked out and nobody is in it, its bathroom or its doorway, or
  in the morning if nobody slept there. What of other rooms lies in it goes back to its place, sheets and towels to their
  shelves, and bags and cups are thrown away. `stormHit` in the state has when that was: it happens once to a room, and
  the news of it goes by that. It doesn't wait for players who are away: they are moved out into the hallway.
- **The shop** (`shop.ts`) has things for one player, once each, and things for the inn, which are bought once for all.
  `waresFor` lists what it has for a player now, each of a `kind`, and each is picked by an id of its own.
  What the inn has bought for good is in `innOwns`. What Sally is paid more for by the day costs nothing there: it is
  agreed on, and taken back in the same place by an id of its own, and is on each evening's bill (see Sally below). As anything is bought for the inn, nobody in the shop can press
  anything for a moment.
- **A closed room is repaired from the shop** (`repairs.ts`), one at a time in the order of the world. The id of a repair
  names its room, and in that moment nobody buys the next by mistake. `reopensOn` in the state has the day as which each such room is open again, and stays: the price of the
  next goes by how many there are, and the note in the morning by the day. It opens as that day begins (`reopening.ts`),
  before it is drawn who comes on it, or at once if it is paid for after that. It is filthy: the only way mud gets into
  a guest room. Sally mops it there only while no guest is in.
- **Things on the floor** of a guest room are carried to where they belong. The state keeps where each one is:
  on a floor, in someone's hands, or put away. Each player carries one thing at a time, and a key besides. The
  pillow goes back on its bed, the towels on the rail in their bathroom, and rubbish in a room's bin. What a guest
  forgot goes in the wardrobe of its room (a shoe, a sock) or on its desk (a book, cards). What comes to lie on a
  floor, and in which of the places for it, is drawn (`strewing.ts`): small things share theirs, one in each at a time.
  A bin holds a few things, and the state keeps how full each is. E at a bin with empty hands takes out its
  bag, which the state keeps from then on. A bag goes out of the front door to the big bin on the street, which
  gets rid of it. On the way it can wait in the big can in the supply closet, of which the state keeps how many bags are
  in it. E there with empty hands takes them all out as one big bag, which is one of the state's bags too: only its id
  says that it is big. Bags and towels from the closet are put down and picked up by the same rules (`litter.ts`).
  A guest who has anything lying near them for 2 seconds, in the same room, says so and is less happy, once a stay
  (`minding.ts`). What is in the street doesn't count. In their own room and its bathroom, nor do the things that belong
  there, or anything at all before they have settled in, which they complain of instead.
- Guests who are up look around every few minutes for cobwebs and broken floorboards near them (`shabbiness.ts`). Once
  they have been around either for about four hours in all, in a row or not, they are less happy for it: once a stay
  for cobwebs, and once for floorboards. It is told in the report, and they say nothing of it.
- **Sheets and towels** of a room are replaced once its last guest has gone down to check out. Their bed is `used`
  (`linen.ts`), and E strips it. Their towels hang `used` on the rail in the bathroom (`towels.ts`), and E takes them
  off, which leaves them `inWash`. One can have both sheets and towels in hand, and nothing else with them. Clean ones
  come from two shelves in the supply closet, `linens` and `towels`: the sheets make any stripped bed, and the towels go
  on any empty rail. A bed that was only slept in, by a guest who is out, is made with the sheets that it has.
- **The laundry** (`laundry.ts`) is a washer, which runs for two hours, and a dryer, for one. E puts all in hand that is
  used in the washer, and all that is wet in the dryer. A machine keeps it until someone takes it out, or swaps it for
  what they hold. While it runs, what is for it can be put down before it. The state has how many sheets and towels are
  on the shelves (`laundry`), two of each to begin with besides those in the rooms. All others are in a room, in a
  machine, in hand or on a floor, so there are always enough for every bed and rail.
- **Conversations** are lines and choices by id in `dialogue.ts`. The words are in `src/ui/words/`.

## Guests: `src/sim/`

### Who they are, and how long they stay

**Guests** share one set of rules (`guests.ts`). What sets one apart is their `personality`: numbers in
`config/guests.ts`, which the rules ask for through `personalities.ts`. A new kind of guest is a new entry there. When they
sleep goes by another thing, their `trait`: see below.
Each has a day they check out (`checksOut`), counted from the day the game starts on, 0, and the day
they came (`cameOn`), below 0 for who was there already. On the day they check out they go down to the desk, give
their key back, pay for all their nights and leave (`checkingOut.ts`). With nobody to serve them they leave the key
and the money there. Nobody pays before that, and each pays once. The bed is to be made as soon as they go down.
No two set off at nearly the same time (`checkOut.apart`), though they can still meet at the desk. They
ring the bell there (`src/session/sounds.ts`), which is heard all over the inn, and who can't see them reads in a corner
that they wait.

### Going out, and what they leave

On other days they may go out (`outings.ts`), decided once for each day (`decided`), as they get up or as it begins. When goes by
what they are here for, their `purpose` (`purposes.ts`): who works leaves by an alarm before 9 AM on weekdays and is back
after 6 PM, and who is on vacation is gone for most of the day. They are back well before bed. Who only rests plans
nothing, but goes for a walk of an hour to three, once a day at most (`walked`), when they want to get out. Who is here to party goes out in the evening, also on the day they came, and comes back late at
night. Then they are `hungover` until the afternoon (`hangovers.ts`): they sleep in, walk slowly, and mind being woken
or walked in on more than others (`wantedQuiet`).
From the front door to their room they are `tipsy` and sing out loud (`singing.ts`), a bit slower than others. Each
guest asleep behind a door that they pass in the hallway can wake from it, by chance, and shouts from bed, which costs a
little, once a stay (`heardSinging`). A song is heard further than talk, through every shut door on the way, by the
first of them. Any player beside the singer can ask them to keep it down with E. They say sorry and go on quietly, but
one in three begins again once, softly. That they sway is only in how they are drawn (`swaying.ts`).
The purpose is as secret as the trait. While one is `out` they are kept at the end of the street, where nothing sees them nor they anything,
and still have their room and key. Nobody goes while a mouse is in their room, or is
still to come: they go late then, or not at all, as does who sleeps past it.
As they shut their door behind them, but for the evening, with nobody else of the room in it, they leave it to be made up
(`makingUp.ts`): the bed, the towels and a thing or two on the floor, each in one of its places in `rooms.ts`. Only
what is put away can land there again. Coming back they look at it: a room that is fully clean pleases them
(`madeUp`), a bed that isn't made bothers them (`notMadeUp`), each once a stay. They can sleep in a bed that isn't
made, which is no job while somebody lies in it. What they may have left brings no mouse, and the report doesn't
tell of it (`isLeftUndone` in `faults.ts`), nor of their bin. While a player is in the room or its bathroom, all of that waits
(`leavesMess`) until they have gone. If they never do, the guest finds the room as it was, and thinks nothing of it.
A guest room is fully clean (`isFullyClean` in `faults.ts`) once its bed is made, its things are where they belong,
nothing lies on its floor or its bathroom's, and its bin is empty. The report names a room that lacks only the last.
Who moves in or looks for a room asks for less (`wrongIn`): neither the bin nor the bathroom.

### In their room, and in the lobby

Who already sleeps in a room at the start is listed with that room, in `rooms.ts`.
Whether they stay in their room (`plan`) is kept apart from what they are `doing` there: sleeping, reading their
phone in bed, or sitting up, upset at being woken; working at the desk; upset by who walked in on them; or getting up and walking from one to the
other. While they are awake they read and work by turns, each time for as long as is drawn anew (`days.ts`), and one
of a room at a time has its desk.
Between two of these turns, who stays in may come down to sit in the lobby for a while (`sitting.ts`). The `seats` of
the world are worked out from the lobby's furniture (`seats.ts`), each with a place to stand beside it; one that nobody
can stand beside is none. A guest has their `seat` from when they are about to set off until they have got up from it,
so no two go to the same. They go only if they are back well before their evening or an outing, and not with a
hangover, a towel to come, a mouse in their room, or on the day they check out: so nothing comes due while they are
down. It is no outing, and leaves nothing to be made up. Whether they read their phone there or look round is only in
how they are drawn.
Some of those here for work do it from the lobby (`worksHere`, drawn once for the stay) rather than go out. As they get
up for a workday they plan their `shift`, from when until when. They go down by the same rules as others, but as soon as
it begins, not to the chess table, and no more than two at once. They have a break or two in their room, and work at
the desk there if no seat is free. Their room is left to be made up once a day, as they first go down (`leavesMess`
until then), and looked at once, when the shift is over and they are back in it. During a break it is as it is. The
laptop they have with them is only drawn (`laptop.ts` in `src/render`).
Who wants a coffee enough comes down for one, by the same rules (`coffee.ts`): with a seat already theirs, they stop at
the machine on the way to it (`getCoffee`, `atMachine`), one guest at a time. As they begin to fill their `cup`, all of
it happens in that one step: they want none for hours, and are a little less tired. Who finds none says so, and minds
once a stay (`noCoffee`). With a hangover they come down for this alone. The machine is empty as each day begins, until a
player makes coffee. Then it has so many `cups` (`pot.ts`), one less with each that a guest or a player takes, and with the
last it is empty again. How many goes by the best machine that the inn has bought (`cupsHeld`). One that a player brings back goes in again, if there is room. Nobody
goes before 7:30 AM (`from`), nor before 10 AM on the first day (`firstFrom`), for players to have had the time to make it.
What somebody up in their room does next is worked out in one place, `nextFor` in `routine.ts`: first what is due or
keeps them there, then bed once they are tired enough, then what they want the most if they want it enough, a coffee or
to get out, and else to go on reading and working by turns. To get out is a walk for who can go on one, and otherwise
a seat in the lobby.

### What goes on inside them

What goes on inside them is kept in meters (`meters.ts`): how high one was at some time, which way it goes since, and
the guest's own rates for that, drawn once. So the state only changes as it turns. How much they want a coffee
(`craving`) only rises, until they have one, and who drinks none has no such meter. It is as secret as the trait below.
How much they want to get out of their room (`restless`, in `restless.ts`) rises while they are up in it, faster by day
and most in the evening, and falls while they are anywhere else. The third is how tired they are (`tired`). It rises while they are awake, faster from the evening of their `trait` on,
and falls while they sleep. They go to bed once it is high enough, get up once it is low enough, and then decide on
their day. The
trait (early bird, ordinary, night owl or party animal) is a secret, which nothing drawn, said or shown may ask for,
but for the clues below.
Who has gone to sleep is `abed` until they are up for the day, so that whoever was woken lies down again, unless they
are nearly rested. An `alarm` has a guest up by some minute however tired, now for whoever checks out.
Who works has one too, which rings once a day; who has only just gone to bed sleeps through it, and stays in. The walk-in
hasn't slept all night, and so is as tired as can be. A guest's day begins at `newDay`, 4 AM, not at midnight
(`dayOf` in `clock.ts`), as some are up until after that.
Who settles in walks to their bed, and sleeps or reads there by how tired they are.

### Noise, and who walks in on them

A player's noise wakes who sleeps (`waking.ts`): a door of their room opened or shut, or running there, each by
chance. They sit up, shout at whoever is there, and a while after everyone has gone sleep again or stay up.
One who is awake as a player comes in from outside their room gets a start and shouts at them (`intruding.ts`), each
time. They drop what they do, which their `doing` keeps as `then`, until a while after everyone has left. Whatever
comes due meanwhile, such as checking out, comes first. It costs them happiness only once (`disturbed`). Who brings a
towel they want doesn't anger them, nor does anyone while a player talks to them, or while a mouse is in their room and a
little after it is gone: none of that costs anything either.
A shout carries further than what is said, one about a mouse furthest, and softly through a shut door into the
room behind it, where its words are over the door.

### The mouse

A guest room can have a mouse, listed with it in `rooms.ts` along with the room whose making up brings it, once a
game (`panic.ts`, and `mice.ts` for what others ask about it). While that other room isn't ready and a player is
upstairs, the guest gets up unseen and waits behind their door. In the step in which a player passes it, they burst
out screaming. They run about in the hallway for as long as the mouse is in their room, and after a while stand there
and tremble. How long the mouse stays costs them happiness, and to be rid of it in no time pleases them. The mouse
(`scurrying.ts`) runs from players along ways on the grid of `ways.ts`, and through open doors only. Once it is out
of the room the guest runs home, away from it for as long as they dare, shuts the door behind them and goes on
with their day. They do so at their bedtime too. The mouse is gone for good in the street, or at the end of the day.
Whoever is nearest as it runs out of the front door calls something after it (`mouseOut.ts`).
Any other guest who is awake and sees it near them in the inn shrieks and minds it, once a stay (`mouseSeen.ts`).
Until then no noise wakes them and nobody disturbs them.

### When all goes wrong at once

Late on the first day all goes wrong at once (`pileUp.ts`): a goose is sent in, a toilet runs over, which its guest shouts
of all over the inn, and the mouse is back. `GameState.pileUp` is the step in which it began, until the ending.
That toilet floods its whole bathroom (`flood.ts`). It is the job of any blocked toilet, but longer, worked on from
anywhere in there, and never undone by itself. How deep the water is follows from how far that job is (`floodIn`).
The goose comes in by the front door (`sendGoose` in `goose.ts`), once a game. Until then `GameState.goose` is
"notYet", and afterwards "gone". What it does goes by phases, each with the step since which it lasts: it storms in and
bites a guest, stalks the nearest person along the ways of the mouse, hisses, and charges in a straight line that it chose
before the end of the hiss, so that one can step out of it. After a bite it backs off and honks. A shut door
it bangs open. It is gone once the front door is shut on it outside, or once it is down the street, and it leaves by itself
before the ending. Who is bitten (`bitten.ts`) can do nothing for a moment and drops what they carry; a guest runs off.
What nobody could have seen coming has guests stop, gape and shout (`surprise.ts`): the front door that flies open, the
goose, its bite, a scream, or light again. It follows from the state, so nothing of it is kept. A new event only has to be
added to `surprisesIn` there.

### Doors left open, and what they say in passing

Who leaves a guest's room is to shut its door (`leftOpen.ts`). It counts as left open once it has stood open for 8
seconds after a player opened it or went out of the room, with no player in there or near enough to close it by
then. A door that only guests have used doesn't count. Once its guest is in the room and awake to see it, at once or as they
wake or come back, it costs them happiness once a stay (`doorLeftOpen`), and the next player they pass hears of it.
A guest on their way through the inn who comes near a player says something that fits how they feel, or hums a tune
(`passingBy.ts`), once on each walk and without stopping. About every other time it is a clue instead to their trait, to
what they are here for, or to what they want now (`clues.ts`), which never names it. Who is unhappy gives none.

### What they ask for on the phone

By day, but for the first, one who is up in their room may ring the phone at the front desk (`phone.ts`). Whoever takes the call is told
what they want, which the guest keeps as `wants` until somebody brings it or they go down to check out. If nobody
does, or hangs up before that, they try again a few times that day. It has random numbers of its own, so calls
change nothing else that is drawn.
What they want is a towel (`towels.ts`). Any player takes one from the shelves of the supply closet, and gives it to
them in their room, or lays it on their bed, also while they sleep or are out. The state keeps the towels that are out
of the closet, a few at most, in hand or on a floor, as it keeps bags. They are from the same stock as those of the
beds. One that goes to the guest is `lent` to their room, and is among its used ones. Nobody asks for
one while there is none to bring. Who comes in with it doesn't disturb them. If it takes
longer than two hours or never comes, that costs them happiness once (`lateWish`). A card with a towel hangs on
their door for as long as they want it, in place of the one not to disturb. Another asks to make up the room while
they are out, or while nobody has it, until that is done.
Others call about something that is wrong with their room (`roomWishes.ts`), such as their bin, which is full from the
moment they say so, or the cobweb that hangs nearest to their bed (`webOverBed`). Whoever puts it right by the usual rules, that is what they wanted, and nothing more is kept of it.
Clean sheets are brought to them like a towel, and swapped for the used ones (`swapSheets` in `linen.ts`).
Each has a card of its own for the door. `doorCards.ts` in `src/render/` picks the one that hangs there.

### Sally

Sally, the old maid, is no player and no guest (`maid.ts`), and there is one at most. She misses the first day, and on
every other comes in late and leaves early, by times drawn for each day (`shift`) from random numbers of her own. The
state only says where she is (`maid.here`) while she is at the inn. She walks as guests do, at her own speed.
What she does is worked out on each step from what there is to do (`housework.ts`), a task at a time: she turns over
one guest room after another, with all that takes, and with none to do she mops up mud, and sees to
what is in the washer and the dryer. She takes used sheets and towels there from each room, and leaves them on the floor by a machine that runs. Each task has the same rules as
the tap or the work of a player, but takes her longer, and what she carries is carried by `SALLY`. She goes on with a
room until it is done or its guest is back in it, also when it is time to go. After each she smokes out front, and now
and then before it is done.
In `src/render/` she is one of the crowd like everybody else, with poses and a cigarette of her own (`cigarette.ts`).
What she is paid a day, `CONFIG.maid.wage`, is on the page after the report, before the mortgage (`money.ts`).
She can be paid more by the day for what is in `CONFIG.maid.extras`: full days, and coffee (`extras.ts`). `extras` in the
state has, for each, the days as of which it was agreed on and taken back by turns. The bill for any day and all before it
follows from that, and only the next day can still change. Her times are drawn as players get up, when nobody
can be in the shop any more, so her hours and her pay of a day always agree. After a change she has something to say about it once
(`tells`): as she comes into the lobby with a player in it, or else to the first who speaks to her. Of two changes she
speaks one after the other, each time she comes in or is spoken to.
On days with coffee she stops at the machine in the lobby as she comes in, and when that cup has worn off
(`pickMeUp.ts`): with her hands free, between two tasks, and only once she is near. She takes a cup after players and
guests in the same step. While it lasts (`here.coffee`) she walks and works faster, by whole steps and nothing drawn, and
is drawn upright rather than bent. With none left she says so, and from then on only goes there once she sees some from
the lobby. While she is at the machine nobody can speak to her, or she would be in the way of who makes coffee.
The mortgage climbs from Sunday on (`CONFIG.mortgage`), and that page tells what the next day's will be.
Who can't pay all of it finds a letter from the bank there, ruder on each evening in a row (`eveningsShort`). For that the
state keeps the last day on which all was paid (`paidUp`), which stays as it is however many players close the bill.

### Happiness

Each has a happiness (`happinessOf` in `stays.ts`), worked out from what the state keeps of what happened to
them, and the stars of their stay come from it. What moves it is one list there. Each payment keeps the stars
and the reasons for them. What a guest pays goes by their stars (`paysPercent` in `config/money.ts`, `amountFor` in
`money.ts`), and the payment keeps the full price besides, for the report to tell what was won or lost.

### The first day, its ending and the morning after

What goes wrong on the first day begins in `firstDay.ts`, by the times in `CONFIG.firstDay`. `disasters.ts` tells what is
going wrong now, from the state alone, and whether one more may begin: each waits for those before it to be dealt with,
up to a time, and at most two go on at once until the late afternoon. A new one goes in its list too, as the quiet of
the evening (`frenzy.ts`) comes once that is empty.
The first day has an ending of its own at 8 PM (`ending.ts`): `endingAt` tells the part of it that a state is in, by the
step, and by `visit`: since when somebody at the desk has the key of the room they reserved, or was told that it comes
(`visit.ts`). `stepEnding.ts` is what it does to the inn. Who comes in it (`visitor.ts`, `children.ts`) isn't in the state,
nor is how guests take it: `asSeen` in `uproar.ts` gives the state as it is drawn and heard, and
`lookingOut.ts` tells which guests look out, one after another, and where the picture stops for them.
The morning after (`morningAfter.ts`) follows from the step and from that key too: where the children sleep, worked out
from what stands in the inn, when they wake, and their way out. `stepMorning.ts` is what that does to the inn: the mess
they leave, the doors they go through, and what is paid for the room. Who brought them is in bed until then, which is
only drawn too: `withVisitorInBed` in `visitor.ts` adds them to the guests of the state that is drawn.
It has music of its own, in pieces that `scripts/make-morning-mood.mjs` makes: `leavingOf` tells how long it is until
the front door shuts behind the last of them, and `src/ui/morningMood.ts` lines the pieces up from that end. While it
is heard the snores of the game are silent, as it has its own. `src/render/morningScore.ts` knows when each of those
is, from `assets/music/snores.json`, which the script of the music writes down: the children breathe with them, the
one on the desk blows a bubble as he whistles, another one twitches with each note of the tune, and all but the
whistler open their eyes at the notes that nearly wake them.
Every later day has other music, by the clock alone: `recordAt` in `src/session/records.ts` tells which piece plays and
how far it is, and `src/ui/jukebox.ts` plays it. `scripts/make-riffs.mjs --game` makes the pieces, out of `scripts/riffs`.
Once they are gone players sigh (`sighOf`), and only then is the visit over.

### Bedtime and the report

From 8 PM on, and on the first day after that, players can go to bed (`bedtime.ts`). That opens the report on their day (`report.ts`), which is worked
out from the state and never kept. It is revealed bit by bit (`ceremony.ts`): who pays, their stars, and then the
money. How far it is follows from `reads`, the steps until it can be closed, and a press skips to its end. Once everybody who is there is in bed and has closed it, each `tick` runs many
steps of the night, by the same rules, until they get up at 6 AM.

## Two players: `src/net/` and `src/session/`

- One player hosts: their window runs the rules and sends the states. The friend sends only inputs, moves at
  once by running the same `tick` ahead (`prediction.ts`), and is corrected by the host.
- They meet by a room code or an invite link. PeerJS's public broker introduces them, and then they are
  linked directly. A build can name its own broker and relay: see `broker.ts`.
- All that arrives is checked before use: messages in `messages.ts`, states in `src/sim/check.ts`, with a file in
  `src/sim/check/` for each part of one.
- Both sides must have the same `VERSION` (`hello.ts`). It follows from the files of the rules (`rulesVersion.ts`), so
  nobody has to raise it.
- A friend who drops out is `away`, and can come back to their place.
- `?seat=1` and `?seat=2` play in two windows of one browser, without a network, for trying things out.

## Saving: `src/save/`

- A game saves itself every few seconds in the browser's `localStorage`: one game alone, and one with a
  friend, which both of them keep. A save code moves a game to another computer.
- A save has a `SAVE_VERSION`, apart from the network's. Raise it when a save of the one before may not fit any
  more: such a save is refused as older, and not upgraded, as old saves needn't open yet. What can't be read is
  never overwritten without asking.
- A save keeps places by room (`byRoom.ts`): the room someone, some mud, or anything on a floor is in,
  and where in it from the room's top left corner. So a game goes on in the same spot of the same room after
  rooms have moved, with no upgrade.
  If a room has changed, whoever can't stand where they were is put on its nearest spot where they can, and mud
  no longer in its room, or under furniture, is dropped. Nothing else is moved.
- What is put away is left out of a save, which keeps save codes short: what a save doesn't have is where it belongs.
  So are bags and towels while there are none about, the laundry while it is as at first, shut doors, empty bins, the big can while it is empty, keys with the guest of their room or on
  the rack, and what is as usual for guests, mud and fixtures (`USUAL_GUEST` and so on). Guests, mud and payments are
  rows of values there, without the names of their fields: a guest's (`GUEST_ROW`) has all else and the meters at its
  end, and one of mud is counted from the one before. A code stays under the 2000 characters that a chat app takes
  for some ten days, as payments add up; one of a full inn that nobody cleans can be over it: `test/save/code.test.ts`
  checks that such games stay under 2200.

## Drawing and words: `src/render/` and `src/ui/`

- `gameView.ts` draws the room its player is in, and every room an open door joins to it, smoothed between the
  last two states. The camera frames the room they are in and glides to the next as they walk in. A room behind
  a closed door isn't drawn. People are drawn where they are, but for who is in a bed or a seat, and who plunges a
  toilet or sees to the fire: they walk up to it, round what stands there (`from` in `workSpots.ts`). The mouse wheel and
  the keys I, O and P zoom, each player for themselves (`zoom.ts` in `src/session/`), and nothing of it is in the
  state. Shapes, textures and light are made in code: there are no model or image files.
- The inn starts run down. `condition.ts` says for each part of a room (its cobwebs, its floor, its walls, its
  furniture) whether that is worn or good, and `room.ts` draws it so: for now all is worn. What the inn looks like with
  a part mended is the good one, and tests build both. That is only looks, and nothing of it is in the state. Where
  cobwebs hang and which boards are loose is up to the rules: `disrepair.ts` in `src/sim/` works it out from the room as
  the world is built, so a room that moves or changes keeps some.
- The water of a flooded bathroom is one sheet that moves by the time alone (`flood.ts`), as high as the rules say it is
  deep, with what runs over the bowl and what runs out under two doors. All of it has one material, made at the start.
- Cobwebs are swept by holding E (`cobwebs.ts` in `src/sim/`), and each is back a day or two later, once no player is in
  its room. The state has only those that are swept or being swept. Broken floorboards are repaired
  the same way, but for good (`boards.ts`). Both are nearly everywhere, so they are chores
  (`isChore` in `jobs.ts`): they come after all other jobs, and never hide a tap. For that, `disrepair.ts` has each web
  and board reached from somewhere with nothing to tap. A room draws its webs as one mesh, and its boards as another with
  the good one for each: `patchwork.ts` hides those that aren't there.
- The view lowers its quality by itself where drawing is slow. With reduced motion, little moves by itself.
- What a player has in hand goes into or onto something, which glows in their own window for as long as they hold it, or
  else the door towards it, more faintly. `whereTo.ts` in `src/sim/` says what, by the rules that a tap beside it goes by,
  and nothing of it is in the state. `goals.ts` draws it, from outlines that `outline.ts` works out at the start.
- In a guest room that is to be made up, all that is left to do glows the same way, and so does the door to what isn't in
  view: `toDo.ts` in `src/sim/` lists it, by what keeps a room from being fully clean. It is fainter while something is in
  hand.
- React shows the menus and what is over the inn. It only reads the state, and answers go back as input. What is shown
  over the inn is worked out in `hud.ts`, with a file in `hud/` for each part of it.
- The plaque in the corner and the report on a day are brass signs drawn as SVG, from the same parts (`brass.tsx`). The
  report's grows with its list and is as large as the window lets it be: all on it is measured in one unit, `--u`.
  It is painted once as the page opens, too faint to be seen, or the game would stutter as it first comes.
- Every word is in `words/en.ts` and `words/es.ts`, and is asked for through `words.ts`. The language is the browser's, or `?locale=es`.
- What is heard of a game is worked out in `src/session/sounds.ts` and `src/session/sounds/`, and played by
  `gameAudio.ts`. Sounds are in `assets/sfx/`. All but the bell are made by `scripts/make-*.mjs`. The rain is one loop,
  as loud as the storm is strong, and louder in the street than inside, and so is the phone at the desk, for as long
  as it rings, and a mop, for as long as somebody in the room mops. The water of a flooded bathroom
  runs in a loop too, softer through walls and as it goes down, and gurgles as the last of it does. When it is dry there
  is air outdoors, with crickets at night and a bird's call now and then by day (`src/session/outdoors.ts`). All are
  silent while the game stands still.
  A door varies a little in pitch and loudness each time.
- The music of the first day is played note by note (`music.ts` and `score.ts` in `src/ui/`), from two files of notes and
  a score that `scripts/make-mountain-king.mjs` makes. How frantic the day is (`frenzyOf` in `frenzy.ts`) follows from
  the state, and says how fast it goes and how much of the band is heard.

## Running and testing

    npm run dev          the game, at http://localhost:5173/
    npm run test         unit tests (Vitest)
    npm run test:e2e     browser tests (Playwright, headless). Leave the computer alone meanwhile
    npm run typecheck
    npm run build        into dist/
    npm run deploy       puts a build on the `deploy` branch, for the live site

- Most tests are of the rules, with two players in different rooms as well as one alone. `test/sim/story.test.ts`
  plays the whole story with every ending, and `test/sim/movedInn.test.ts` plays it in the inn moved by a few
  tiles, which must end the same. Browser tests check only what needs a browser: drawing, input, sound,
  saving and real links. `e2e/lobby.spec.ts` plays a little in two windows, which show the same of every step.
  If nobody is in bed at midnight, `bedWaits` says until when it still may break.
- **Who comes in from the rain** leaves a few patches of mud in the lobby on their way in, and seldom one in the
  hallway: drawn as they come in (`mud.ts`), the same for the walk-in and who was out. Nobody leaves any on the way out,
  in a doorway or in a guest room. None is left over other mud, nor made up for further on, so it never stacks.
- **The weather** follows from the step alone (`storm.ts`): the storm of the first day (`CONFIG.storm`), and after it the
  spells of rain in `CONFIG.weather`, each from when to when, how strong, with lightning or not, and when that puts the
  power out. So far it rains on Sunday, and there is a thunderstorm on Tuesday. All that is wet, drawn or heard goes by
  `stormStrengthAt` and `strikesOf`, on any day. `weather.ts` puts the power out, once in each such spell, and has it back
  as the rain is over if nobody has seen to it. The bill of the evening before says what is to come (`forecastFor`).
- **Guests** share one set of rules (`guests.ts`): see below.
- **`GameState`** is everything that changes, for all rooms at once: players, guests, who is still to come, keys, mud, mice, things
  on the floor, bins, the big can, bags, payments (as one sum once their day is over), which doors are open. It is plain JSON, so it can be sent, saved and compared.
  Nothing derived and no words are in it.
- **`tick(world, state, inputs, config)`** is one step, 20 a second. It returns a new state and leaves the old
  one alone. The same inputs always give the same game: no clock, no `Math.random`, only seeded numbers.
- **Nobody is "the player".** Players and guests have ids, and each is in a room. The rules take any number.
- **Units:** whole numbers, 3200 to a tile. All numbers that tune the game are in `config/`, by what they are about, and
  `config.ts` puts them together.
- **What E does** is worked out in one place, `interaction.ts`, for both the action and its hint. A guest who
  talks to a player never takes E from them: it picks an answer only beside that guest, with nothing else to use there. Last of all, with
  nothing to tap or hold, it has the player say something kind to a guest beside them who has nothing to talk about
  (`kindWords.ts`). One who comes home singing goes before a door, as they are soon gone. A kind word changes nothing for the guest, and only screen readers get a hint of it.
  Said to Sally it is marked, as there is one of her, and goes before a door that is further away. She grumbles something back (`grumbling.ts`), which changes nothing about what she does.
- **Doors** open and close with E, and stay as they are left. An open one can be closed from further away than anything
  else is used (`closeReach`), but only where E has nothing else to do in ordinary reach than put down what is in hand,
  and never from behind the counter. Walls block everyone but where a door is open, and nobody is moved from room to room: they walk. Guests open a closed
  door, go through and shut it behind them, but leave one that they find open as it is.
- **A guest room can be closed**, with its bathroom (`closedRooms` in the state). `openRooms.ts` tells which are open, and
  is what to ask where a rule goes through the guest rooms for one to give, clean, count or go to. Nobody opens the door of
  a closed one (`isBoardedUp` in `doors.ts`), and its key stays on its hook. A state in which a guest has one, or it is
  reserved, or in which anybody is shut in one, is refused. Its boards are made at the start, and only shown or hidden
  (`doorBoards.ts` in `src/render/`).
- **The storm closes some guest rooms** (`stormDamage.ts`), each from the day that the world has for it (`closesOn` in
  `rooms.ts`). Who settles in there before stays only until that day, and from then on nobody is given it, and Sally
  doesn't begin on it. It closes as soon as its guest has checked out and nobody is in it, its bathroom or its doorway, or
  in the morning if nobody slept there. What of other rooms lies in it goes back to its place, sheets and towels to their
  shelves, and bags and cups are thrown away. `stormHit` in the state has when that was: it happens once to a room, and
  the news of it goes by that. It doesn't wait for players who are away: they are moved out into the hallway.
- **The shop** (`shop.ts`) has things for one player, once each, and things for the inn, which are bought once for all.
  `waresFor` lists what it has for a player now, each of a `kind`, and each is picked by an id of its own.
  Each kind has a shelf, the cheapest first, and `leavesFor` has the pages of them all, with what is bought at the end of its shelf. Which page
  is open is no part of the state: it is in the controls of each window (`leaf` in `controls.ts`), as what is marked is,
  and up and down go only to what is on it.
  What the inn has bought for good is in `innOwns`. All that it can buy so is one list, `innShop` in `config/money.ts`, with
  the price and the numbers of each. The rule that one changes asks `hasUpgrade` (`upgrades.ts`), and buying, saving and
  checking go by the list. What Sally is paid more for by the day costs nothing there: it is
  agreed on, and taken back in the same place by an id of its own, and is on each evening's bill (see Sally below). As anything is bought, nobody in the shop can press
  anything for a moment.
- **Some of it makes a job quicker** (`tools.ts`): a broom and a mop for who has them, a plunger and the labels in the fuse
  box for whoever does that job. How much work a job takes stays the same. `workInStep` says how much of it a player
  does in each step: one, or two with such a thing. Two at one job add up, each with what they have.
- **Some of it is more of what there is**, for the inn. One function each says what holds now, by `innOwns`, and
  everything that asks goes by it: `cordTilesOf` in `talking.ts` (how far a call reaches, though never through a door),
  `binHoldsOf` in `litter.ts`, `patchesOf` in `mud.ts` (drawn as somebody comes in) and `sparesOf` in `linen.ts`. The
  spare sheets and towels come to their shelves as they are paid for. `check/things.ts` takes the most that there can ever
  be, and `check/together.ts` only as much as goes with what the inn has.
- **Each thing that the inn can buy** is an entry in `CONFIG.innShop` with a price and the numbers of its own rule.
  Doors shut themselves (`doorClosers.ts`), who gives the most stars leaves a tip
  (`tipFor` in `money.ts`), a faster washer and a karaoke machine wake who sleeps near them (`racket.ts`, `karaoke.ts`),
  a vending machine has wrappers dropped (`snacks.ts`), earplugs let half as much noise through and some alarms go
  unheard (`earplugs.ts`), a parrot repeats complaints (`parrot.ts`), and a cat lies down on made beds (`cat.ts`).
  Better beds (`betterBeds.ts`) are sold for one room at a time like repairs, and go by the guest: `fineBed`. What such
  machines earn is in `earned`, apart from what guests pay. What the state keeps for any of these is missing until the inn
  has it. Those that stand somewhere are no furniture, as the world never changes: `upgradeSpots.ts` says where they are,
  always where nobody can stand, and `upgrades.ts` in `src/render/` makes them all at the start and shows them later.
- **A closed room is repaired from the shop** (`repairs.ts`), one at a time in the order of the world. The id of a repair
  names its room, and in that moment nobody buys the next by mistake. `reopensOn` in the state has the day as which each such room is open again, and stays: the price of the
  next goes by how many there are, and the note in the morning by the day. It opens as that day begins (`reopening.ts`),
  before it is drawn who comes on it, or at once if it is paid for after that. It is filthy: the only way mud gets into
  a guest room. Sally mops it there only while no guest is in.
- **Things on the floor** of a guest room are carried to where they belong. The state keeps where each one is:
  on a floor, in someone's hands, or put away. Each player carries one thing at a time, and a key besides, or several on a big key ring. The
  pillow goes back on its bed, the towels on the rail in their bathroom, and rubbish in a room's bin. What a guest
  forgot goes in the wardrobe of its room (a shoe, a sock) or on its desk (a book, cards). What comes to lie on a
  floor, and in which of the places for it, is drawn (`strewing.ts`): small things share theirs, one in each at a time.
  A bin holds a few things, and the state keeps how full each is. E at a bin with empty hands takes out its
  bag, which the state keeps from then on. A bag goes out of the front door to the big bin on the street, which
  gets rid of it. On the way it can wait in the big can in the supply closet, of which the state keeps how many bags are
  in it. E there with empty hands takes them all out as one big bag, which is one of the state's bags too: only its id
  says that it is big. Bags and towels from the closet are put down and picked up by the same rules (`litter.ts`).
  A guest who has anything lying near them for 2 seconds, in the same room, says so and is less happy, once a stay
  (`minding.ts`). What is in the street doesn't count. In their own room and its bathroom, nor do the things that belong
  there, or anything at all before they have settled in, which they complain of instead.
- Guests who are up look around every few minutes for cobwebs and broken floorboards near them (`shabbiness.ts`). Once
  they have been around either for about four hours in all, in a row or not, they are less happy for it: once a stay
  for cobwebs, and once for floorboards. It is told in the report, and they say nothing of it.
- **Sheets and towels** of a room are replaced once its last guest has gone down to check out. Their bed is `used`
  (`linen.ts`), and E strips it. Their towels hang `used` on the rail in the bathroom (`towels.ts`), and E takes them
  off, which leaves them `inWash`. One can have both sheets and towels in hand, and nothing else with them. Clean ones
  come from two shelves in the supply closet, `linens` and `towels`: the sheets make any stripped bed, and the towels go
  on any empty rail. A bed that was only slept in, by a guest who is out, is made with the sheets that it has.
- **A basket** from the shop is one player's own, and carries three small things at once: whatever lay on a floor at
  first, sheets and towels, but no bag and no cup. `canHold` in `loose.ts` has the rule of what fits in somebody's hands
  together, for taps, machines and the check of a state alike. E picks up until it is full. Beside a place that is for
  any of it, all that goes there goes at once: rubbish in a bin, what was forgotten in a wardrobe or on a desk, sheets
  and towels in a machine, clean ones on their shelf. A bed and a rail take one each. With nothing else to do there E
  puts all of it down, each thing a bit apart (`spotsAround`). But it does nothing beside something that a full basket has
  no room for (`basketFull`), a shelf with stock and a machine that is done among them, or beside a bag to take out, which
  takes empty hands (`needsHands`). A shelf gives who has a clean one in hand more of them only as long as more beds or
  rails need any, and else takes all back.
  It is drawn on the arm of its player with all that is in it, in every window (`render/basket.ts`).
- **The laundry** (`laundry.ts`) is a washer, which runs for two hours, and a dryer, for one. E puts all in hand that is
  used in the washer, and all that is wet in the dryer. A machine keeps it until someone takes it out, or swaps it for
  what they hold. It may be more than they can hold, if somebody with a basket brought it: the rest lies at their feet then. While it runs, what is for it can be put down before it. The state has how many sheets and towels are
  on the shelves (`laundry`), two of each to begin with besides those in the rooms. All others are in a room, in a
  machine, in hand or on a floor, so there are always enough for every bed and rail.
- **Luggage.** From Saturday on who comes in brings one to three pieces (`luggage.ts`), whose ids say whose they are and
  how big. So a piece is there once, and for as long as its guest is. They put them down in a corner of the lobby
  (`luggage` in the world) before they go to the desk, and have them in hand again as they leave, wherever those were.
  `goesTo` in `bringing.ts` tells which room a piece is to be brought to: none before its guest has a room, then that,
  and on their last day the lobby. Only what is elsewhere can be picked up. A suitcase takes both hands, also the one for
  a key, and slows who carries it. Luggage isn't among what `litterIn` lists, so nobody tidies it up, and a room is as
  clean with it. What guests think of it is in `awaiting.ts`: they wait from when they have settled in
  (`awaitsLuggage`), ask on their last day for it to be brought down (`asksDown`), and go a little later for that.
- **The luggage cart** (`cart.ts`) is no furniture, as it moves. The state has where it stands, or who pushes it and which
  way they last went. It blocks nobody, so it can't shut anybody in, and it goes through every door that who pushes it
  does. Luggage on it is `onCart`. It can't be moved until the children of the first morning have gone, as one sleeps on it.
- **Conversations** are lines and choices by id in `dialogue.ts`. The words are in `src/ui/words/`.

## Guests: `src/sim/`

### Who they are, and how long they stay

**Guests** share one set of rules (`guests.ts`). What sets one apart is their `personality`: numbers in
`config/guests.ts`, which the rules ask for through `personalities.ts`. A new kind of guest is a new entry there. When they
sleep goes by another thing, their `trait`: see below.
Each has a day they check out (`checksOut`), counted from the day the game starts on, 0, and the day
they came (`cameOn`), below 0 for who was there already. On the day they check out they go down to the desk, give
their key back, pay for all their nights and leave (`checkingOut.ts`). With nobody to serve them they leave the key
and the money there. Nobody pays before that, and each pays once. The bed is to be made as soon as they go down.
No two set off at nearly the same time (`checkOut.apart`), though they can still meet at the desk. They
ring the bell there (`src/session/sounds.ts`), which is heard all over the inn, and who can't see them reads in a corner
that they wait.

### Going out, and what they leave

On other days they may go out (`outings.ts`), decided once for each day (`decided`), as they get up or as it begins. When goes by
what they are here for, their `purpose` (`purposes.ts`): who works leaves by an alarm before 9 AM on weekdays and is back
after 6 PM, and who is on vacation is gone for most of the day. They are back well before bed. Who only rests plans
nothing, but goes for a walk of an hour to three, once a day at most (`walked`), when they want to get out. Who is here to party goes out in the evening, also on the day they came, and comes back late at
night. Then they are `hungover` until the afternoon (`hangovers.ts`): they sleep in, walk slowly, and mind being woken
or walked in on more than others (`wantedQuiet`).
From the front door to their room they are `tipsy` and sing out loud (`singing.ts`), a bit slower than others. Each
guest asleep behind a door that they pass in the hallway can wake from it, by chance, and shouts from bed, which costs a
little, once a stay (`heardSinging`). A song is heard further than talk, through every shut door on the way, by the
first of them. Any player beside the singer can ask them to keep it down with E. They say sorry and go on quietly, but
one in three begins again once, softly. That they sway is only in how they are drawn (`swaying.ts`).
The purpose is as secret as the trait. While one is `out` they are kept at the end of the street, where nothing sees them nor they anything,
and still have their room and key. Nobody goes while a mouse is in their room, or is
still to come: they go late then, or not at all, as does who sleeps past it.
As they shut their door behind them, but for the evening, with nobody else of the room in it, they leave it to be made up
(`makingUp.ts`): the bed, the towels and a thing or two on the floor, each in one of its places in `rooms.ts`. Only
what is put away can land there again. Coming back they look at it: a room that is fully clean pleases them
(`madeUp`), a bed that isn't made bothers them (`notMadeUp`), each once a stay. They can sleep in a bed that isn't
made, which is no job while somebody lies in it. What they may have left brings no mouse, and the report doesn't
tell of it (`isLeftUndone` in `faults.ts`), nor of their bin. While a player is in the room or its bathroom, all of that waits
(`leavesMess`) until they have gone. If they never do, the guest finds the room as it was, and thinks nothing of it.
A guest room is fully clean (`isFullyClean` in `faults.ts`) once its bed is made, its things are where they belong,
nothing lies on its floor or its bathroom's, and its bin is empty. The report names a room that lacks only the last.
Who moves in or looks for a room asks for less (`wrongIn`): neither the bin nor the bathroom.

### In their room, and in the lobby

Who already sleeps in a room at the start is listed with that room, in `rooms.ts`.
Whether they stay in their room (`plan`) is kept apart from what they are `doing` there: sleeping, reading their
phone in bed, or sitting up, upset at being woken; working at the desk; upset by who walked in on them; or getting up and walking from one to the
other. While they are awake they read and work by turns, each time for as long as is drawn anew (`days.ts`), and one
of a room at a time has its desk.
Between two of these turns, who stays in may come down to sit in the lobby for a while (`sitting.ts`). The `seats` of
the world are worked out from the lobby's furniture (`seats.ts`), each with a place to stand beside it; one that nobody
can stand beside is none. A guest has their `seat` from when they are about to set off until they have got up from it,
so no two go to the same. They go only if they are back well before their evening or an outing, and not with a
hangover, a towel to come, a mouse in their room, or on the day they check out: so nothing comes due while they are
down. It is no outing, and leaves nothing to be made up. Whether they read their phone there or look round is only in
how they are drawn.
Some of those here for work do it from the lobby (`worksHere`, drawn once for the stay) rather than go out. As they get
up for a workday they plan their `shift`, from when until when. They go down by the same rules as others, but as soon as
it begins, not to the chess table, and no more than two at once. They have a break or two in their room, and work at
the desk there if no seat is free. Their room is left to be made up once a day, as they first go down (`leavesMess`
until then), and looked at once, when the shift is over and they are back in it. During a break it is as it is. The
laptop they have with them is only drawn (`laptop.ts` in `src/render`).
Who wants a coffee enough comes down for one, by the same rules (`coffee.ts`): with a seat already theirs, they stop at
the machine on the way to it (`getCoffee`, `atMachine`), one guest at a time. As they begin to fill their `cup`, all of
it happens in that one step: they want none for hours, and are a little less tired. Who finds none says so, and minds
once a stay (`noCoffee`). With a hangover they come down for this alone. The machine is empty as each day begins, until a
player makes coffee. Then it has so many `cups` (`pot.ts`), one less with each that a guest or a player takes, and with the
last it is empty again. How many goes by the best machine that the inn has bought (`cupsHeld`). One that a player brings back goes in again, if there is room. Nobody
goes before 7:30 AM (`from`), nor before 10 AM on the first day (`firstFrom`), for players to have had the time to make it.
What somebody up in their room does next is worked out in one place, `nextFor` in `routine.ts`: first what is due or
keeps them there, then bed once they are tired enough, then what they want the most if they want it enough, a coffee or
to get out, and else to go on reading and working by turns. To get out is a walk for who can go on one, and otherwise
a seat in the lobby.

### What goes on inside them

What goes on inside them is kept in meters (`meters.ts`): how high one was at some time, which way it goes since, and
the guest's own rates for that, drawn once. So the state only changes as it turns. How much they want a coffee
(`craving`) only rises, until they have one, and who drinks none has no such meter. It is as secret as the trait below.
How much they want to get out of their room (`restless`, in `restless.ts`) rises while they are up in it, faster by day
and most in the evening, and falls while they are anywhere else. The third is how tired they are (`tired`). It rises while they are awake, faster from the evening of their `trait` on,
and falls while they sleep. They go to bed once it is high enough, get up once it is low enough, and then decide on
their day. The
trait (early bird, ordinary, night owl or party animal) is a secret, which nothing drawn, said or shown may ask for,
but for the clues below.
Who has gone to sleep is `abed` until they are up for the day, so that whoever was woken lies down again, unless they
are nearly rested. An `alarm` has a guest up by some minute however tired, now for whoever checks out.
Who works has one too, which rings once a day; who has only just gone to bed sleeps through it, and stays in. The walk-in
hasn't slept all night, and so is as tired as can be. A guest's day begins at `newDay`, 4 AM, not at midnight
(`dayOf` in `clock.ts`), as some are up until after that.
Who settles in walks to their bed, and sleeps or reads there by how tired they are.

### Noise, and who walks in on them

A player's noise wakes who sleeps (`waking.ts`): a door of their room opened or shut, or running there, each by
chance. They sit up, shout at whoever is there, and a while after everyone has gone sleep again or stay up.
One who is awake as a player comes in from outside their room gets a start and shouts at them (`intruding.ts`), each
time. They drop what they do, which their `doing` keeps as `then`, until a while after everyone has left. Whatever
comes due meanwhile, such as checking out, comes first. It costs them happiness only once (`disturbed`). Who brings a
towel they want doesn't anger them, nor does anyone while a player talks to them, or while a mouse is in their room and a
little after it is gone: none of that costs anything either.
A shout carries further than what is said, one about a mouse furthest, and softly through a shut door into the
room behind it, where its words are over the door.

### The mouse

A guest room can have a mouse, listed with it in `rooms.ts` along with the room whose making up brings it, once a
game (`panic.ts`, and `mice.ts` for what others ask about it). While that other room isn't ready and a player is
upstairs, the guest gets up unseen and waits behind their door. In the step in which a player passes it, they burst
out screaming. They run about in the hallway for as long as the mouse is in their room, and after a while stand there
and tremble. How long the mouse stays costs them happiness, and to be rid of it in no time pleases them. The mouse
(`scurrying.ts`) runs from players along ways on the grid of `ways.ts`, and through open doors only. Once it is out
of the room the guest runs home, away from it for as long as they dare, shuts the door behind them and goes on
with their day. They do so at their bedtime too. The mouse is gone for good in the street, or at the end of the day.
Whoever is nearest as it runs out of the front door calls something after it (`mouseOut.ts`).
Any other guest who is awake and sees it near them in the inn shrieks and minds it, once a stay (`mouseSeen.ts`).

### The toddler

On some later evenings a toddler whom a guest looks after bursts out of that guest's room (`toddler.ts`), once one is up
in theirs. `toddler` in the state is missing while there is none. They run about on the mouse's floor (`scurrying.ts`), by
open doors and never through the front door, leave a few muddy prints, and run from players who come near: faster than
those walk, but not than they run. E beside them (`catch`) has them go by the hand of that player, until they are near the
door of their room, where they go in by themselves. They get loose from who leaves or is too far away. If nobody brings them
they trot home once they are worn out, or as everybody is asleep. Their guest shouts after them, and is happier for one
brought back (`toddlerBack`), or minds it (`toddlerLate`).
If no guest is up in their room as they are to, `toddlerWaits` in the state says until when one still may.
Until then no noise wakes them and nobody disturbs them.

### The sleepwalker

At about 2 AM on some later nights a guest who sleeps gets up without waking (`sleepwalking.ts`): `sleepwalks` in what
they are `doing` says how far that has come. They go off along the hallway to a room where somebody sleeps: one whose
door is open, or else the furthest, whose door takes them a while. They get into the bed there. Whoever has it finds
them and makes a scene, which costs both of them happiness, and the sleepwalker goes home awake.
They follow a player who is beside them, and once that has brought them near their own door, and it is open, they go back
to bed and shut it. A player who runs near them, or shuts a door there, wakes them.
While they are about, the night goes by no faster than the day (`isNight` in `bedtime.ts`), so who is in bed is told of it
and can get up. With empty hands the doors on the way to them glow, and in the hallway that of their room (`whereTo.ts`).
It is never in the same night as a bed that breaks, which gets players up too (`notWith`).

### When all goes wrong at once

Late on the first day all goes wrong at once (`pileUp.ts`): a goose is sent in, a toilet runs over, which its guest shouts
of all over the inn, and the mouse is back. `GameState.pileUp` is the step in which it began, until the ending.
That toilet floods its whole bathroom (`flood.ts`). It is the job of any blocked toilet, but longer, worked on from
anywhere in there, and never undone by itself. How deep the water is follows from how far that job is (`floodIn`).
The goose comes in by the front door (`sendGoose` in `goose.ts`), once a game. Until then `GameState.goose` is
"notYet", and afterwards "gone". What it does goes by phases, each with the step since which it lasts: it storms in and
bites a guest, stalks the nearest person along the ways of the mouse, hisses, and charges in a straight line that it chose
before the end of the hiss, so that one can step out of it. After a bite it backs off and honks. A shut door
it bangs open. It is gone once the front door is shut on it outside, or once it is down the street, and it leaves by itself
before the ending. Who is bitten (`bitten.ts`) can do nothing for a moment and drops what they carry; a guest runs off.
What nobody could have seen coming has guests stop, gape and shout (`surprise.ts`): the front door that flies open, the
goose, its bite, a scream, or light again. It follows from the state, so nothing of it is kept. A new event only has to be
added to `surprisesIn` there.

### Doors left open, and what they say in passing

Who leaves a guest's room is to shut its door (`leftOpen.ts`). It counts as left open once it has stood open for 8
seconds after a player opened it or went out of the room, with no player in there or near enough to close it by
then. A door that only guests have used doesn't count. Once its guest is in the room and awake to see it, at once or as they
wake or come back, it costs them happiness once a stay (`doorLeftOpen`), and the next player they pass hears of it.
A guest on their way through the inn who comes near a player says something that fits how they feel, or hums a tune
(`passingBy.ts`), once on each walk and without stopping. About every other time it is a clue instead to their trait, to
what they are here for, or to what they want now (`clues.ts`), which never names it. Who is unhappy gives none.

### What they ask for on the phone

By day, but for the first, one who is up in their room may ring the phone at the front desk (`phone.ts`). Whoever takes the call is told
what they want, which the guest keeps as `wants` until somebody brings it or they go down to check out. If nobody
does, or hangs up before that, they try again a few times that day. It has random numbers of its own, so calls
change nothing else that is drawn.
What they want is a towel (`towels.ts`). Any player takes one from the shelves of the supply closet, and gives it to
them in their room, or lays it on their bed, also while they sleep or are out. The state keeps the towels that are out
of the closet, a few at most, in hand or on a floor, as it keeps bags. They are from the same stock as those of the
beds. One that goes to the guest is `lent` to their room, and is among its used ones. Nobody asks for
one while there is none to bring. Who comes in with it doesn't disturb them. If it takes
longer than two hours or never comes, that costs them happiness once (`lateWish`). A card with a towel hangs on
their door for as long as they want it, in place of the one not to disturb. Another asks to make up the room while
they are out, or while nobody has it, until that is done.
Others call about something that is wrong with their room (`roomWishes.ts`), such as their bin, which is full from the
moment they say so, or the cobweb that hangs nearest to their bed (`webOverBed`). Whoever puts it right by the usual rules, that is what they wanted, and nothing more is kept of it.
Clean sheets are brought to them like a towel, and swapped for the used ones (`swapSheets` in `linen.ts`).
Each has a card of its own for the door. `doorCards.ts` in `src/render/` picks the one that hangs there.

### Sally

Sally, the old maid, is no player and no guest (`maid.ts`), and there is one at most. She misses the first day, and on
every other comes in late and leaves early, by times drawn for each day (`shift`) from random numbers of her own. The
state only says where she is (`maid.here`) while she is at the inn. She walks as guests do, at her own speed.
What she does is worked out on each step from what there is to do (`housework.ts`), a task at a time: she turns over
one guest room after another, with all that takes, and with none to do she mops up mud, and sees to
what is in the washer and the dryer. She takes used sheets and towels there from each room, and leaves them on the floor by a machine that runs. Each task has the same rules as
the tap or the work of a player, but takes her longer, and what she carries is carried by `SALLY`. She goes on with a
room until it is done or its guest is back in it, also when it is time to go. After each she smokes out front, and now
and then before it is done.
In `src/render/` she is one of the crowd like everybody else, with poses and a cigarette of her own (`cigarette.ts`).
What she is paid a day, `CONFIG.maid.wage`, is on the page after the report, before the mortgage (`money.ts`).
She can be paid more by the day for what is in `CONFIG.maid.extras`: full days, coffee, and gum (`extras.ts`). `extras` in the
state has, for each, the days as of which it was agreed on and taken back by turns. The bill for any day and all before it
follows from that, and only the next day can still change. Her times are drawn as players get up, when nobody
can be in the shop any more, so her hours and her pay of a day always agree. After a change she has something to say about it once
(`tells`): as she comes into the lobby with a player in it, or else to the first who speaks to her. Of two changes she
speaks one after the other, each time she comes in or is spoken to.
On days with coffee she stops at the machine in the lobby as she comes in, and when that cup has worn off
(`pickMeUp.ts`): with her hands free, between two tasks, and only once she is near. She takes a cup after players and
guests in the same step. While it lasts (`here.coffee`) she walks and works faster, by whole steps and nothing drawn, and
is drawn upright rather than bent. With none left she says so, and from then on only goes there once she sees some from
the lobby. While she is at the machine nobody can speak to her, or she would be in the way of who makes coffee.
The mortgage climbs from Sunday on (`CONFIG.mortgage`), and that page tells what the next day's will be.
Who can't pay all of it finds a letter from the bank there, ruder on each evening in a row (`eveningsShort`). For that the
state keeps the last day on which all was paid (`paidUp`), which stays as it is however many players close the bill.

### Happiness

Each has a happiness (`happinessOf` in `stays.ts`), worked out from what the state keeps of what happened to
them, and the stars of their stay come from it. What moves it is one list there. Each payment keeps the stars
and the reasons for them. What a guest pays goes by their stars (`paysPercent` in `config/money.ts`, `amountFor` in
`money.ts`), and the payment keeps the full price besides, for the report to tell what was won or lost.

### The first day, its ending and the morning after

What goes wrong on the first day begins in `firstDay.ts`, by the times in `CONFIG.firstDay`. `disasters.ts` tells what is
going wrong now, from the state alone, and whether one more may begin: each waits for those before it to be dealt with,
up to a time, and at most two go on at once until the late afternoon. The power cut of a later day waits the same way. A new one goes in its list too, as the quiet of
the evening (`frenzy.ts`) comes once that is empty.
The first day has an ending of its own at 8 PM (`ending.ts`): `endingAt` tells the part of it that a state is in, by the
step, and by `visit`: since when somebody at the desk has the key of the room they reserved, or was told that it comes
(`visit.ts`). `stepEnding.ts` is what it does to the inn. Who comes in it (`visitor.ts`, `children.ts`) isn't in the state,
nor is how guests take it: `asSeen` in `uproar.ts` gives the state as it is drawn and heard, and
`lookingOut.ts` tells which guests look out, one after another, and where the picture stops for them.
The morning after (`morningAfter.ts`) follows from the step and from that key too: where the children sleep, worked out
from what stands in the inn, when they wake, and their way out. `stepMorning.ts` is what that does to the inn: the mess
they leave, the doors they go through, and what is paid for the room. Who brought them is in bed until then, which is
only drawn too: `withVisitorInBed` in `visitor.ts` adds them to the guests of the state that is drawn.
It has music of its own, in pieces that `scripts/make-morning-mood.mjs` makes: `leavingOf` tells how long it is until
the front door shuts behind the last of them, and `src/ui/morningMood.ts` lines the pieces up from that end. While it
is heard the snores of the game are silent, as it has its own. `src/render/morningScore.ts` knows when each of those
is, from `assets/music/snores.json`, which the script of the music writes down: the children breathe with them, the
one on the desk blows a bubble as he whistles, another one twitches with each note of the tune, and all but the
whistler open their eyes at the notes that nearly wake them.
Every later day has other music, by the clock alone: `recordAt` in `src/session/records.ts` tells which piece plays and
how far it is, or that it is hushed while all is black, and `src/ui/jukebox.ts` plays it. `scripts/make-riffs.mjs --game`
makes the pieces, out of `scripts/riffs`: what those over a slow break have in common is in `scripts/dust.mjs`.
Once they are gone players sigh (`sighOf`), and only then is the visit over.

### Bedtime and the report

From 8 PM on, and on the first day after that, players can go to bed (`bedtime.ts`). That opens the report on their day (`report.ts`), which is worked
out from the state and never kept. It is revealed bit by bit (`ceremony.ts`): who pays, their stars, and then the
money. How far it is follows from `reads`, the steps until it can be closed, and a press skips to its end. Once everybody who is there is in bed and has closed it, each `tick` runs many
steps of the night, by the same rules, until they get up at 6 AM.

## Two players: `src/net/` and `src/session/`

- One player hosts: their window runs the rules and sends the states. The friend sends only inputs, moves at
  once by running the same `tick` ahead (`prediction.ts`), and is corrected by the host.
- They meet by a room code or an invite link. PeerJS's public broker introduces them, and then they are
  linked directly. A build can name its own broker and relay: see `broker.ts`.
- All that arrives is checked before use: messages in `messages.ts`, states in `src/sim/check.ts`, with a file in
  `src/sim/check/` for each part of one.
- Both sides must have the same `VERSION` (`hello.ts`). It follows from the files of the rules (`rulesVersion.ts`), so
  nobody has to raise it.
- A friend who drops out is `away`, and can come back to their place.
- `?seat=1` and `?seat=2` play in two windows of one browser, without a network, for trying things out.

## Saving: `src/save/`

- A game saves itself every few seconds in the browser's `localStorage`: one game alone, and one with a
  friend, which both of them keep. A save code moves a game to another computer: it is
  the text of a save, with one character for each of the longest names in it (`NAMES` in `code.ts`), packed.
- A save has a `SAVE_VERSION`, apart from the network's. Raise it when a save of the one before may not fit any
  more: such a save is refused as older, and not upgraded, as old saves needn't open yet. What can't be read is
  never overwritten without asking.
- A save keeps places by room (`byRoom.ts`): the room someone, some mud, or anything on a floor is in,
  and where in it from the room's top left corner. So a game goes on in the same spot of the same room after
  rooms have moved, with no upgrade.
  If a room has changed, whoever can't stand where they were is put on its nearest spot where they can, and mud
  no longer in its room, or under furniture, is dropped. Nothing else is moved.
- What is put away is left out of a save, which keeps save codes short: what a save doesn't have is where it belongs.
  So are bags and towels while there are none about, the laundry while it is as at first, shut doors, empty bins, the big can while it is empty, keys with the guest of their room or on
  the rack, and what is as usual for guests, mud and fixtures (`USUAL_GUEST` and so on). Guests, mud and payments are
  rows of values there, without the names of their fields: a guest's (`GUEST_ROW`) has all else and the meters at its
  end, and one of mud is counted from the one before. Cobwebs and floorboards are a list each, with a value for every
  one of the inn, in the order of their ids. A code stays under the 2000 characters that a chat app takes
  for ten days and more, also that of a full inn that nobody cleans: `test/save/longGames.test.ts` checks both.

## Drawing and words: `src/render/` and `src/ui/`

- `gameView.ts` draws the room its player is in, and every room an open door joins to it, smoothed between the
  last two states. The camera frames the room they are in and glides to the next as they walk in. A room behind
  a closed door isn't drawn. People are drawn where they are, but for who is in a bed or a seat, and who plunges a
  toilet or sees to the fire: they walk up to it, round what stands there (`from` in `workSpots.ts`). The mouse wheel and
  the keys I, O and P zoom, each player for themselves (`zoom.ts` in `src/session/`), and nothing of it is in the
  state. Shapes, textures and light are made in code: there are no model or image files.
- The inn starts run down. `condition.ts` says for each part of a room (its cobwebs, its floor, its walls, its
  furniture) whether that is worn or good, and `room.ts` draws it so: for now all is worn. What the inn looks like with
  a part mended is the good one, and tests build both. That is only looks, and nothing of it is in the state. Where
  cobwebs hang and which boards are loose is up to the rules: `disrepair.ts` in `src/sim/` works it out from the room as
  the world is built, so a room that moves or changes keeps some.
- The water of a flooded bathroom is one sheet that moves by the time alone (`flood.ts`), as high as the rules say it is
  deep, with what runs over the bowl and what runs out under two doors. All of it has one material, made at the start.
- Cobwebs are swept by holding E (`cobwebs.ts` in `src/sim/`), and each is back a day or two later, once no player is in
  its room. The state has only those that are swept or being swept. Broken floorboards are repaired
  the same way, but for good (`boards.ts`). Both are nearly everywhere, so they are chores
  (`isChore` in `jobs.ts`): they come after all other jobs, and never hide a tap. For that, `disrepair.ts` has each web
  and board reached from somewhere with nothing to tap. A room draws its webs as one mesh, and its boards as another with
  the good one for each: `patchwork.ts` hides those that aren't there.
- The view lowers its quality by itself where drawing is slow. With reduced motion, little moves by itself.
- What only livens the picture up follows from the state and the time, and nothing of it is kept in the state: the bell of
  the desk that shakes (`deskBell.ts`), coins (`coins.ts`), the glint on a made bed (`glint.ts`), curtains (`stirring.ts`),
  dust (`dust.ts`), drops off a wet coat (`dripping.ts`) and windows that dry (`drying.ts`). The bell and the glint compare
  a state with the last one that was drawn. The camera goes a little closer to who talks (`closeUp.ts`).
- What a player has in hand goes into or onto something, which glows in their own window for as long as they hold it, or
  else the door towards it, more faintly. `whereTo.ts` in `src/sim/` says what, by the rules that a tap beside it goes by,
  and nothing of it is in the state. `goals.ts` draws it, from outlines that `outline.ts` works out at the start.
- In a guest room that is to be made up, all that is left to do glows the same way, and so does the door to what isn't in
  view: `toDo.ts` in `src/sim/` lists it, by what keeps a room from being fully clean. It is fainter while something is in
  hand.
- React shows the menus and what is over the inn. It only reads the state, and answers go back as input. What is shown
  over the inn is worked out in `hud.ts`, with a file in `hud/` for each part of it.
- The plaque in the corner and the report on a day are brass signs drawn as SVG, from the same parts (`brass.tsx`). The
  report's grows with its list and is as large as the window lets it be: all on it is measured in one unit, `--u`.
  It is painted once as the page opens, too faint to be seen, or the game would stutter as it first comes.
- Every word is in `words/en.ts` and `words/es.ts`, and is asked for through `words.ts`. The language is the browser's, or `?locale=es`.
- What is heard of a game is worked out in `src/session/sounds.ts` and `src/session/sounds/`, and played by
  `gameAudio.ts`. Sounds are in `assets/sfx/`. All but the bell are made by `scripts/make-*.mjs`. The rain is one loop,
  as loud as the storm is strong, and louder in the street than inside, and so is the phone at the desk, for as long
  as it rings, and a mop, for as long as somebody in the room mops. The water of a flooded bathroom
  runs in a loop too, softer through walls and as it goes down, and gurgles as the last of it does. When it is dry there
  is air outdoors, with crickets at night and a bird's call now and then by day (`src/session/outdoors.ts`). All are
  silent while the game stands still.
  A door varies a little in pitch and loudness each time.
- The music of the first day is played note by note (`music.ts` and `score.ts` in `src/ui/`), from two files of notes and
  a score that `scripts/make-mountain-king.mjs` makes. How frantic the day is (`frenzyOf` in `frenzy.ts`) follows from
  the state, and says how fast it goes and how much of the band is heard.

## Running and testing

    npm run dev          the game, at http://localhost:5173/
    npm run test         unit tests (Vitest)
    npm run test:e2e     browser tests (Playwright, headless). Leave the computer alone meanwhile
    npm run typecheck
    npm run build        into dist/
    npm run deploy       puts a build on the `deploy` branch, for the live site

- Most tests are of the rules, with two players in different rooms as well as one alone. `test/sim/story.test.ts`
  plays the whole story with every ending, and `test/sim/movedInn.test.ts` plays it in the inn moved by a few
  tiles, which must end the same. Browser tests check only what needs a browser: drawing, input, sound,
  saving and real links. `e2e/lobby.spec.ts` plays a little in two windows, which show the same of every step.
- With `?event=broken-bed`, a development build begins a new game right before that event (`eventStart.ts`), alone or
  with `?seat=1`. Tests begin there too.
- With `?e2e`, a development build lets browser tests read the state. `?poses` shows everybody in every pose.
- `scripts/count/run.mjs` has a bot play whole games by the rules and prints the money of each evening, to balance the
  numbers in `CONFIG`. How to ask it is in `scripts/count/count.ts`. Asked for `saturday`, it prints a save code from the
  second morning, to try the days after the first.
- `scripts/perf-inn.mjs` measures how long frames take.
- `electron/main.js` opens the game in a desktop window, and `npm run build:electron` packages it.
