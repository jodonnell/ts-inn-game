# One walks, one watches: a rough version to try out

The page opens this by itself: a game for two, who talk over a call of their own. It is there to find out whether
guiding a friend through a twisted world is fun. It is in English, and isn't saved.

- **Both live in the diner,** with Nora, Toby, Lorne and Opal. It
  goes on as in [the refuge](refuge.md), which has the room and the talk. Both walk about in there and talk, also at the
  same time, and see over people's heads what they say to the other. Each eats for themselves.
- **Whoever goes out by the door walks,** and the other one is at the desk with the old screens, by the west wall, and
  flies the drone. It is the same if one says at the desk that they fly: then the other goes out. That can be the other way round on the next day. There is one backpack, which goes with whoever goes. The walker comes back in with whatever they
  have, once the door is open, and then both give it out by hand. Whoever falls out there is carried home without any of it. If one of them lies down, the night
  comes for both.
- **Each of the four asks for one thing before each trip** (`refuge/wishes.ts`), and has one to five hearts for the two, three at first. Whoever
  gets what they asked for has a heart more at once, and whoever hasn't got it by the night has one less. Nobody dies here, and they take nothing else, so all other things are
  for the two themselves. With five hearts they give something each morning: Nora smoke, Toby scrap and wood, Lorne rounds, Opal food. With none they are gone, and
  Nora and Toby go together, as he can't walk. It goes on for five days, or until nobody is left. Nobody asks for the same twice in a row, or for what lies
  there already, as long as anything else is of use to them, and what they ask for is always somewhere in the town (`withWanted` in `spotter/trip.ts`). Only power given to Lorne makes for longer trips: for one day, or for good with scrap.
- **The first page** (`ui/spotter/Start.tsx`) says what it is, and has the link to send. All pages before the game have a way on. Its picture is one
  of the game itself, so take another when the diner's looks change.
- **All that they have is on the shelf** behind the counter (`src/game/render/refuge/stores.ts`): as much of each as there is, until its
  place there is full. It stays from day to day, whatever becomes of who goes out. E at it tells how much there is. What is for out there stays in the backpack and isn't on it.
- **On the first day** a line and signs say what is next (`ui/refuge/guide.ts`): who walks and who flies, giving, eating and the cot. Later nothing does.
- **Each morning** tells of everybody, with their hearts, and warns of who has only one left. **The end** says how many stayed, and
  with how many hearts. Only whoever runs the game can begin another, and the friend comes along (`ui/refuge/Told.tsx`).
- **Smoke** (G, `smoke.ts`): all who hunt lose the walker at once, with the trail behind them, and nobody notices them for eight
  seconds while they stay in it, however they run. Shots are still heard, and the slow one comes on, but the walker sees that one for 30 seconds, with smoke on it. What is left is there for the next trip, unless they fell.
- **At the workbench,** behind the counter's west end, the two make things (`refuge/making.ts`) before a trip and in the evening, in a window
  of its own (`ui/refuge/Bench.tsx`), each of another mix of what lies about at first or was brought home. Four stay, and have two levels, of which the second takes more: the backpack
  (12 places rather than 8, then 16), the vest (one heart more with each), the boots (faster with each), and the drone (an aerial, without which it goes only some two thirds as high, and then a cage, with which it is back up twice as fast).
  They take only scrap and wood. Each hit out there breaks a plate of the vest, which a piece of scrap mends.
  Two are used up: five rounds, and smoke. None takes medicine, food, petrol or a battery, and what lies about at first
  meets nobody's needs, but scrap and wood are wanted by Lorne and Opal too.
- **Who walks** has the town at night: the cone of vision, a flashlight, a pistol. They have four minutes outdoors,
  or six once Lorne's machine runs, and that stands still in any house. They have to remember what was asked for.
  Their screen is the town's, with `trip` (`src/game/ui/spotter/trip.ts`) for what is said there: the search window says what a thing counts as in the diner and how many are still to come, and keys are told a few at a time, when they are of use. Beside
  smoke it says how many bandages they have, and with what one puts them on (F).
- **Who flies** goes over the ground with WASD, up with Space and down with Shift, or by the wheel. Low down
  they see as near as the walker does, and at the top the whole map, but no small things clearly. They see who
  hunts, with nothing hidden, what everybody in the diner needs, how much time the walker has, and the walker's hearts. The edges of the picture flash red when they lose one. Whoever is after the walker has a ring about their mark, and an arrow
  points to the walker while they are out of the picture or behind a panel. Over the diner they see
  themselves at the desk. The walker sees the drone, and the light that it throws on the ground, and can follow that.
- **Each place has something that draws who hunts** (◉), which the drone sets off from low over it, with E. Phones, horns
  and the radio are for ears, the car alarm and the siren flash too, for eyes, and stew or glue on a fire is for the nose.
  As E also searches, it sets nothing off for a second and a half after a search there has ended (`session/spotter/pause.ts`).
  Whoever has the sense for it goes there, and stays about while it goes on. What is stronger has to rest for longer.
- **The drone can search things** (◇) from low over them, also with E: crates, cars, cupboards. What is in there stays written
  on it for who watches, who can't take it: medicine, batteries and petrol in yellow and from any height while they are needed, and all else only low down. Who walks isn't told by the game, and has to search it as ever. In there is
  all that lies about in the town. The walker has two hearts, so that a bandage is of use.
- **The drone is bait:** low down, who hears follows it when it is near, and who sees does when it is before them. Whoever gets
  right under it while it is that low knocks it down: it lies there for 15 seconds, and is spared for three more to get up. They let it be as soon as they notice the walker, or for something that it has set off.
- **Three hunt the walker,** each by one sense. The pilot sees a mark over them, but the game never says what each one hunts by: that is for the two to find out. They prowl about the part of the town that the walker is in, but have no better idea of where that is
  until they notice them, and whoever is right beside one is noticed by any. Shot ones come back from far away. On each later day the last two come sooner.
  - _The nose_ is there from 20 seconds on. It goes to and fro in the woods until it gets a whiff of where the walker went
    in the last 45 seconds. Then it follows, beside the lanes rather than on them, and comes out for who is near. Running gets one away
    from it.
  - _The ears_ come after 45 seconds. They go from place to place, blind. They hear who runs or shoots, and hardly who
    walks.
  - _The eyes_ come after a minute and a half. They go along the lanes, look ahead, and shoot. They are deaf.
- **Two things only the drone sees,** so that the pilot has to say so. _Traps_ (✕, from low down) lie on the lanes, elsewhere on
  each trip. They hold whoever walks into one for two and a half seconds, and who hears comes to look. _The slow one_ comes after 35 seconds, always
  knows where the walker is, and goes there at a quarter of their pace through anything in its way. Nothing stops it. It takes a heart, and is
  back some time later. The walker sees a trap once it is shut, and the slow one only after throwing smoke. With it
  very close they hear their own heart, faster and louder the closer it is, but nothing of where it is: that is still for the pilot to say.
- **A car looks for the walker** (`car.ts`, `crew.ts`), once or twice in a trip of four minutes, and not in the first minute of it. It goes
  slowly from crossing to crossing, may turn at each, and is about the part of the town that the walker is in, but has no better idea of where that is. It sees by its
  headlights: 16 tiles far, and nobody who is beside the light, behind something or in smoke. On the ground it is light right where it sees. From far
  before that one hears it and sees a glow through the trees: for at least six seconds, enough to walk off the lane.
  - Whoever is in the light is noticed within a second or so, the sooner the nearer. One who runs aside at once mostly gets away. Then it brakes,
    its lights stay on them, and a second later two get out. They hunt by sight like _the eyes_ do, and can be drawn away, shot or run from.
  - Twelve seconds after they have last seen the walker they go back, get in, and it drives out of the town. It waits for none for longer than some 80 seconds. Who was shot
    is gone, and with both gone it drives off by itself. Nobody is ever seen at the wheel, and nothing says who they are. Nothing is to be had from them.
  - In its way one loses a heart, and who hunts is run over and has to come back from far away: only its own two aren't. Who hears goes to look, so it
    can be led to others, and others to it.
  - The pilot sees a mark that points where it drives, from any height, and at the edge while it is out of the picture. It turns red with a "!" once it has
    seen the walker. A helper who flies says all of this in time, and one who walks gets out of the light, and throws smoke or runs home once somebody is out.
- **More goes on along the lanes** (`ways.ts`). _Animals_ like deer stand about, and bolt from whoever comes near: also from who hunts, before the walker can see that
  one. _Parcels_ lie on the lanes, elsewhere on each trip: rounds, a bandage, a little food or wood, never medicine or power.
- **The diner locks behind who goes out,** so that nobody just grabs something and is home. Its door is seen shut, with a red lamp, until the code is right. The code has four digits, and is in three
  parts (`lock.ts`, `clues.ts`). Two clues stand at two places of the town, each of four things in a row that only the walker sees: signs or arrows painted on planks, coloured boxes, or piles of crates. Nothing of them is written on the walker's screen.
  The pilot knows which two places, and has a keypad and what makes a digit of each two. That is another way of solving it for each of the six pairs of kinds: a table for
  signs and colours, a sum for signs and piles, a board to step on for signs and arrows, strips for colours and piles, dials for colours and arrows, and a walk over digits for piles and arrows. No
  pair comes twice in a game. So the walker has to be led there, say what they see, and be told that it is open. A wrong code is heard by who hears, and none is taken for five seconds after it.
  Beside the keypad the pilot has a page for notes (`ui/spotter/Notes.tsx`): a click on a sign, a colour, a pile or an arrow puts it in the next of four places, as the keys are for flying. Nothing gets there by itself.
  A helper who walks looks at the clues on the way home, and what they saw is then on the keypad. One who flies gives the code once both have been read.
- **The town rearranges itself.** Its twelve places stand in nine squares of a forest, with lanes between them and a crossing at each corner. The
  large ones (the diner, the gas station, the loggers' cabin, the fair, the graveyard) have a square for themselves, and of the small ones, such as the
  camp, the playground and the roadblock, two may share one. Beside the lanes stands what somebody left there: a car, a piano, a phone booth, graves, a caravan (`wayside.ts`).
  That never moves, so that the two can go by it, and some of it can be searched. While the walker is on
  the lanes, places go to other squares: not before 24 seconds, and then some 42 seconds apart. What
  the walker could see stays, and so does all while they are in one of the places. The pilot has a light for it: green while
  the town stays, yellow ten seconds before it can move, and red once it does as soon as the walker is on the lanes. What lies in them goes along, and so does who hunts. The diner is no different: home may be elsewhere.
- **Each place has one name** (`NAMES` in `places.ts`), on the pilot's map and in what a helper says: what a sign there says, if there is one, and else what anybody
  who stands there would call it.

**Alone** (`&helper=1`) a helper does whichever job the player leaves: they are the second player of the same rules, and all
they do is an input (`helper/` in the rules). What a friend would say on the phone is written on the screen. One who flies
searches, draws away who hunts, and says what is where and who is near. One who walks waits to be told: they go for what the
pilot has found that is needed, or where they are sent (Q, to where the drone is, or H, home), and come home when their air
runs low. They could find it all by themselves, and mustn't, or whoever flies would have nothing to do. They need no food.

Seat 1 only runs the rules: who walks is the first of the `players` in the state (`seats.ts`). Rules are in `src/game/sim/spotter/`, those of the diner in `src/game/sim/refuge/`, with all numbers in `numbers.ts` and what each place has in `places.ts`. Which place is where is the id of the map itself, such as
`twisted co0a4…`, with a letter or digit for each (three to a square: all of it, or its west or east half): see `src/outside/town/sim/map/twisted.ts`, and `src/outside/town/render/twist.ts` for how it is drawn. The page is
`src/spotterGame.ts`. To try it alone: `?seat=1` in one window and `&seat=2` in another, side by side, as a hidden
window is slowed down by the browser.

## The people

Those who play and those they live with were sculpted in Blender, by a script: `scripts/people/who.py` says what each has
and in which colours, and `person.py` makes them. After a change there, for each who changed:

    /Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/people/person.py -- mother --write --shots <folder>

`--write` puts them into `src/game/render/refuge/people/`, from where `people.ts` loads all of them before the page begins, and `--shots` takes
pictures. It takes some 20 seconds each. `sculpted.ts` hangs them on the joints that everybody has, and gives them lids.
