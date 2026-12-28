# Going out: seeing, hearing, fighting

> I wonder if it should be a bit more of an extraction shooter like Duckov. Maybe the cone of vision, fog of war.

One sees what is in front of one, hears the rest, and goes home with a full backpack and a beating heart. This is what one
sees, hears and fights with. The loop is in [town-plan.md](town-plan.md), and the place in [town-map.md](town-map.md).

**To try it:** `?event=town`. Go out by the front door from 6:00 on. There is no `?event=raid` any more: the town has all
of it. `?event=yard` and `?event=stroll` have none of it, and there one sees everything, as before.

| Keys                | Gamepad              | What it does                                                  |
| ------------------- | -------------------- | ------------------------------------------------------------- |
| WASD                | left stick           | Walk, which hardly anybody hears                              |
| Shift               | press the left stick | Run. By gamepad until the stick is let go                     |
| Mouse               | right stick, trigger | Look, aim, shoot: one press is one shot                       |
| 1, 2                | D-pad up, left       | The pistol, the knife                                         |
| 3                   | D-pad right          | The shotgun or the nail gun, and once more the other of both  |
| The wheel           | left, right bumper   | The one before or the next of all that one has                |
| Q                   | Y                    | What one had in hand last                                     |
| F                   | D-pad down           | A bandage, for three seconds. In a cupboard, F and Y take all |
| E, Enter            | A                    | Open, take, and held to help up or to work                    |
| R                   | X                    | Reload                                                        |
| Tab, B              | View                 | Opens and closes the backpack                                 |
| Space, right button | B, left trigger      | Roll                                                          |

What one has to fight with is at the bottom in the middle (`Hotbar.tsx`), with the rounds in each and those in one's pockets.

All of it is in `src/outside/combat/sim/raid/`, drawn by `src/outside/combat/render/raid/` and told by `src/outside/combat/ui/raid/`. All numbers of feel are in
`src/outside/combat/sim/raid/numbers.ts`, and those here are what they were when this was written.

## Seeing

- A cone by where one aims, 50 degrees to each side and 11 tiles far, and 2.2 tiles around oneself. Whoever stands still for
  a second sees 15.5 tiles far, but only 30 degrees to each side.
- Walls, houses and tall things are in the way, and low ones aren't. Glass isn't either, though it stops shots. So doorways
  and windows let a slice through both ways. In a house one sees all of the room, and not the next one.
- With two, each sees only what they see themselves. The friend is drawn everywhere, but not who is about them.
- What isn't in sight is darker and nearly grey, and a little lighter if one has been there. It shows the place, but nobody in
  it. Who leaves the cone fades in a quarter of a second.
- **By day** that is so too. What isn't in sight has a little over half the light of what is, less grey and not as blue as at
  night. How far one sees, and who notices whom, is the same at every hour. To try it: `?event=night&hour=10`,
  and with `&weather=rain`, `storm` or `dry` in that weather.
- **While the inn has no power** nothing of it shines out there: not its sign, its windows or the lamps of its lot. The lamps of
  others burn on, and the word "Home" at the edge of the picture still leads back.
- **Chosen:** puddles, the light over a bag, and spits and shots in the air stay visible out of sight, as being hurt by
  something that wasn't drawn isn't fair. Who shot isn't. The baker and what they say are seen only in sight.
- **Hidden by drawing only.** The session gives everything to everybody. Only the help that a stick gets with its aim goes by
  how far one can see, or it would point at who isn't seen.
- **How:** each solid material asks for each dot of the picture whether it is seen: how far one sees in 2048 directions is
  worked out for each picture, in one row of a texture. No pass more, and no shader more while walking.
  A material that comes into the street has to go through `raid.cover` before it is first drawn.

## Who is about

Three to five who hunt, or up to seven for two, at every moment of a night, and nobody else. One hit of anything is enough for each of them.

- **Of clay:** wet clay on six limbs, pressed into shape by somebody's thumbs, without a face. Runs 6.3 tiles a second after
  whom it sees, where a player runs 5.2, so nobody gets away from it. From 2.6 tiles it gathers itself for half a second, with
  its way in light on the ground, and lunges nearly 5 tiles. After that it lies flat for 1.5 seconds. What helps: a shot, a
  roll aside, or something to stand behind.
- **The Glazed:** baked in a kiln, white and shiny, with a painted smile and an empty head. They have a handgun. From 9.5
  tiles they stop and aim for 0.8 seconds, with a thin red line on the ground up to the wall that they would hit. For the last
  0.2 of it they don't move the gun any more, and the line is brighter. The bullet flies 12 tiles a second, half of them to
  where one will be who walks on, and can be seen out of one's sight too. Then they stand for half a second and go to another
  place, 5 to 8.5 tiles away.
- **They come and go** by `src/outside/town/sim/hunters.ts`, with its numbers in `NIGHT.hunters`. Alone it is 3 to begin with and
  one more every 80 seconds, up to 5, and for two 4, up to 7. Whoever is gone is replaced after 20 seconds, and at once if fewer than 2
  are left. They come outdoors, 20 to 34 tiles away, where no player sees and none would who turned a little. Never within 14 tiles of the inn's door, and those who are
  there as the night begins are 22 away. 40 of 100 are of clay at first, and 55 later. Whoever is further than 37 tiles from
  everybody makes room for another one.
- **They search** by a rough idea of where somebody is, which is off by up to two thirds of how far away they are, by 8 tiles at
  least and 20 at most. They go there, look about, and get another idea, so they come nearer in sweeps. They come into houses too. They
  never doze, and never give up.
- **A bag of who fell** has one or two of them about it, who go no further away. One has the owner's hat on. They count among all these.
- They see by a cone too, 55 degrees to each side and 9 tiles far. They aren't sure at once: right before them it takes a
  quarter of a second, and at the end of their sight a second and a half.
- **In a surge** they are sure more than twice as fast, and see and hear half as far again (`RAID.surge`), for 40 seconds. The game on top
  says when there is one: see `docs/town-plan.md`.
- They hear by distance, and through a wall two thirds as far:

| Noise             | Heard for |
| ----------------- | --------- |
| Stabbing          | 1 tile    |
| Walking           | 1.8       |
| Nail gun          | 3.5       |
| Rolling           | 4         |
| Fuel out of a car | 5         |
| Running           | 8.5       |
| Pistol            | 12        |
| Shotgun           | 27        |

- **What one carries is heard.** For each two places of the backpack that are taken up, walking and running are heard a tenth
  further: with a full one of 8 places running reaches 11.9 tiles and walking 2.5, and with one of 12 places 13.6 and 2.9.
  So who runs with 12 places full is heard further than a shot from the pistol. What one kept from before counts too, such as a
  shotgun. Shots, stabs and rolls stay as they are (`NIGHT.carrying`, `carrying.ts`). A boot with marks that rise says how loud one
  is, under the hearts and below the backpack, there in words too.
- **Metal draws them.** For each piece of scrap metal in the backpack of whom they look for, their idea of where that is is a
  quarter less far off, up to 70 of 100 with three pieces or more (`draws` in `FOUND`, `NIGHT.carrying`). The metal itself
  says so in the backpack and in a cupboard: "They find you sooner with it." Nobody says why.
- What they are at is a mood: hunting, listening, looking for what they heard, chasing, and going to where they last saw
  somebody. One sees it by how they stand and by a sign: a yellow `?`, a red `!`.
- **What the Glazed drop:** 80 of 100 leave a box of cartridges where they fall, and 11 some money, shells or nails
  (`NIGHT.drops`). A ring of light with a little of a beam shows it. E takes it up, and what is only rounds is taken by walking over
  it. Whoever is of clay drops nothing.
- The guests of before, who stood, dozed and called for the manager, are only in the yard now. `minds.ts` still has their
  moods, and the maps still have their `dens`, but nothing puts them into the town. A night that was saved before keeps those who were
  in it, and nobody new comes.

## One hit, and one minute

- One hit and one is down. A partner gets one up by E, again for one hit. How many one takes is `gear.hearts`.
  Soup and bandages give nothing for now.
- **A blue heart** is worn over that one, and a hit takes it first (`Fighter.blue`, how many are whole and how many there are). It
  spares one for a moment, as any hit does. Neither a partner, a bandage nor the way home mends it, only the armorer at the inn: see
  `docs/town-plan.md`.
- **A minute outdoors for each trip**, for each player (`src/outside/town/sim/clock.ts`). It is full again the next time. How long it
  is can go by what one has (`outdoorsFor` in `gives.ts`). It stands still in any house, in the inn's
  door and while one is down, and doesn't come back. A roof without walls, as over the pumps, is no house.
- Whoever has none left is down for good, and nobody can help them.
- **With a filter for the mask it is two minutes,** for both players (`FILTERS` in `gives.ts`). It is a row of steps, and each
  is made on the way in from the inn's front door once the inn has the one before it. There is only the first yet. It is
  kept, and counts for every trip from the next one on.
- At a run the diner is 18 seconds from the inn, and the gas station 11.
- The ambulance beyond the diner, where medicine is, takes 58 seconds there and back at a walk. With one heart, ten rounds and one
  minute the sharp bot came home from there on 8 of 12 trips, mostly after 44 to 53 seconds outdoors. The careful one takes some 80,
  which a filter allows.

## Hearing

- Clay is heard before it is seen: the pads of its hands for 8 tiles as it searches, and its gallop for 15. The Glazed clink for
  9 tiles as they walk, and one hears them cock the gun. They say nothing.
- For who can't hear: soft marks around the player, five at most, towards the loudest who aren't in sight. They only tell one
  of sixteen directions.
- In the bots' games nearly nobody was hurt by somebody whom they had neither seen nor heard before: 0.0 to 0.5 hearts a trip.
- The sounds are made by `scripts/make-hunters.mjs`.

## The music

One piece plays for as long as one is out there, and another on the next trip, in turns. Which is the first goes by the
night, for two to hear the same. Each is in five stems that go round together, and what one has to lose says how loud each is.

| Piece        | After                                 | How it is                                         |
| ------------ | ------------------------------------- | ------------------------------------------------- |
| erlking      | Schubert: Erlkönig                    | A ride at half speed, over a slow break           |
| lacrimosa    | Mozart: Requiem, with the Dies irae   | A funeral, over a break that limps                |
| doppelganger | Schubert: Der Doppelgänger            | One piano key and long silences, on an old record |
| maiden       | Schubert: Death and the Maiden        | A knock on low strings, in the wind               |
| catacombs    | Mussorgsky: Pictures at an Exhibition | A wall of brass, and then a tunnel                |
| midnight     | Saint-Saëns: Danse macabre            | A harp that strikes eleven, and an untuned radio  |
| miserere     | Allegri: Miserere                     | One voice on a warped tape                        |
| nature       | Mahler: Symphony No. 1                | One endless high note, from which something falls |
| the five     | Nobody                                | Alone, by what one does: see below                |

| Stem  | What it is                                           | Heard                                                                                |
| ----- | ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| dread | A low note, held strings, a heartbeat, in one a bell | Always                                                                               |
| pulse | A run in the low strings, or sighs and steps         | From the first thing found, and in full at a worth of 105                            |
| break | Drums, bass, a piano or an organ off a record        | From a worth of 88 on, and in full at 210                                            |
| chase | Strings that hammer, violins or a choir over them    | From a worth of 210 on, and in full at 350                                           |
| lure  | A music box, far too sweet                           | With the trophy, the burner, the first trip's fuel, or somebody whom one brings home |

- With what the lure is for, the drums play in full and most of the chase is heard, whatever else is in the backpack.
- Each creeps in and goes over some ten seconds.
- From a worth of some 260 on, the pulse, the break and most of all the chase get louder than in full, up to 350.
- Weapons and bandages don't count, as one goes out with them. Each player hears it by their own backpack.
- It gives nobody away. Only the live key knows of who is after one, and only once they can be heard.
- **The live key** (`liveKey.ts`) has no recording: a note or a few, and then a long nothing, shorter with a fortune. It holds its
  breath while one searches, strikes if something rare turns up, and is silent for a while once one got away.
- It is played by one of five who are up to no good (`musicians.ts`), another on each trip. By themselves they are all there is.
  Over a piece they are in its key, with silences 2.5 times as long, and it sinks to a quarter while they hold their breath.

  | Who     | Plays                             | While one is hunted                     |
  | ------- | --------------------------------- | --------------------------------------- |
  | patient | A piano                           | One key sticks, faster and faster       |
  | child   | A music box, accordion, xylophone | Winds it up until it jams               |
  | hunter  | A cello, horns, violins           | Hacks at the violins                    |
  | judge   | A church bell, organ, low brass   | Tolls, and is in no hurry               |
  | mother  | Hums, with a harp and a choir     | Stops dead, and the piece sinks with it |

- Their notes are made by `node scripts/make-riffs.mjs --notes`, from `scripts/musicians.mjs`.
- It is softer than the inn's music, for steps to be heard over it. The menu's choice for music counts for both.
- The rule is in `src/outside/town/ui/stakes.ts`, how loud each stem is in `streetMusic.ts` beside it, and the pieces
  in `scripts/riffs/`. `node scripts/make-riffs.mjs --street` makes the files.

## What one fights with

| What     | Holds   | How it is                                                                          |
| -------- | ------- | ---------------------------------------------------------------------------------- |
| Pistol   | 5       | Always there, and with nine in it once one has the larger magazine                 |
| Shotgun  | 2       | Seven at once, 6.5 tiles far. Everybody hears it. Nearly two seconds to load       |
| Nail gun | 4       | Quiet, exact and quick, and does little to who is awake                            |
| Knife    |         | Always there. As far as an arm, and hurts as much as a bullet. No rounds, no noise |
| Bandage  |         | Two hearts, in three seconds. A roll, a shot or being hurt ends it, and it is kept |
| Rounds   | 2 found | For each of the three. They go into one's pockets, and take up no place            |

- **One press is one shot.** Holding does nothing more. That is decided in the simulation (`trigger.ts` in `sim/yard/`), so
  a window that foresees and a guest over the network get the same. A press that comes up to six steps too early is kept in
  mind: while the weapon isn't ready yet, in a roll, or while another one is taken in hand. In the yard one still holds the
  trigger.
- **The knife** (`stabs.ts`) hits who is within an arm's length of one, 50 degrees to each side, nearly half a second from
  one stab to the next. Whoever comes into it in the first three steps is hit too, so one may stab a little early. It doesn't
  go through walls.
- **There are only the rounds that one has.** Anybody goes out with ten for the pistol, five of them in it, and what more there is has to be
  found, two at a time (`ROUNDS` in `gives.ts`). Loading takes them out of one's pockets. What is empty with nothing left
  for it clicks, stays in hand, and nobody else hears that. The larger magazine holds more, but gives none.
- **They are things as all others**, in `FOUND` in `src/outside/town/sim/gives.ts`. The shotgun and the nail gun take two places in the
  backpack. A weapon always has rounds lying beside it. A second one of the same kind doesn't fit.
- **What is in the backpack is what one has at hand.** At the end of each step `armed` (`src/outside/town/sim/arming.ts`) gives everybody
  just the weapons and bandages in their backpack. Only rounds are kept with the player (`found.kit`), also without a weapon
  for them.
- **Who comes home keeps weapons and rounds** (`town.people`), and has them in the backpack again on the next trip, where they
  take their places. They are sold only by hand. One is given to a friend by way of the chest in the supply closet, and
  F puts bandages in there too: whoever wants one along keeps it, or takes it out.
- **Rounds for the pistol** are kept too, with those in it, and who has fewer than ten goes out with ten.
- **Who goes down for good leaves all of it in their bag**, with the rounds. Of those for the pistol only what is beyond ten
  lies there, as they have ten again the next time. Whoever fetches it has them back. Being helped up
  costs nothing. The pistol and the knife are no part of any of this, so nobody is ever stuck.

## Better guns

Ambrose betters each weapon at the inn, one step after another (`betters` in `RAID`, `src/outside/combat/sim/raid/betters.ts`).
Each step keeps what those before it brought, and is seen on the gun, in its picture, and heard:

| Weapon   | First         | Second        | Third                                               |
| -------- | ------------- | ------------- | --------------------------------------------------- |
| Pistol   | Nine in it    | Loaded sooner | A silencer: heard for 7 tiles, not 12               |
| Shotgun  | Four in it    | Loaded sooner | Nine pellets that fly further and push harder       |
| Nail gun | Seven in it   | Loaded sooner | A nail goes through whom it meets first, and pushes |
| Knife    | Stabs quicker |               |                                                     |

- What a found gun was bettered by is part of the thing itself: `nailer2` is a nail gun after two steps (`GunId` in `kit.ts`). So it
  goes with it through every backpack, chest and bag, whoever carries it. The pistol and the knife are the inn's, and as good for
  both players.
- How he makes them, and rounds, is in `docs/town-plan.md`.

## How hard it is

By bots that fetch one thing and look into three cupboards on the way (`test/outside/town/sim/raidBots.ts`), twenty trips each, alone.
The sharp one runs, turns to what it hears, holds its fire until somebody is near and rolls out of the way.

**Whether there are rounds enough** is found out with six hearts and rounds without end, for the trips to be played to their end.
Who is shot needs one round each, if every shot hits. What there is are the ten that one goes out with, and those found.

| The sharp one, with six hearts | Shot | Rounds there are | Seconds outdoors |
| ------------------------------ | ---- | ---------------- | ---------------- |
| The food from the diner        | 6.5  | 15.1             | 43               |
| The fuel from the gas station  | 2.8  | 12.1             | 26               |
| Both in one night              | 9.3  | 17.2             | 69               |

So there are about enough for who hits with every other shot, and a test holds that. It was fewer than one needs with every shot
hitting at first, with twice as many about, and those who played it were out of rounds in seconds.

**With one heart and ten rounds** the sharp one came home from the gas station on 11 of 20 trips, and from the diner on 9. The bots
hit with one shot of four, and don't use walls or doors. What to change if it is too hard or too easy: `NIGHT.hunters.first` and
`most`, `RAID.pistol.starts`, `RAID.noises.shot` and `NIGHT.drops`.

**With an empty, a full and a metal-laden backpack.** The sharp one goes there with one heart, ten rounds and one minute, only
fetches the one thing, and has the load from then on. So the way there is the same for all three. Full is four pieces of
wood, and metal is four pieces of that: 8 places, as many as the small backpack has.

| Trips that end well       | Empty      | Full       | Full of metal |
| ------------------------- | ---------- | ---------- | ------------- |
| Fuel from the gas station | 161 of 250 | 157 of 250 | 158 of 250    |
| Food from the diner       | 129 of 160 | 116 of 160 | 123 of 160    |

A full one costs a few trips from the diner, and hardly any from the gas station. Metal costs the bot no more than wood does:
the way home is short, and it shoots well at whoever comes. Some of the differences are chance: some 3 to 5 trips of 100
either way. All 12 places of the large backpack taken up are no worse: 161 of 250 and 118 of 160 with wood, 163 and 122 with
metal. What metal does by itself is seen in who stands still out there. On 60 nights each they were found after:

| Seconds until found   | Empty | 2 pieces of metal | 4 pieces |
| --------------------- | ----- | ----------------- | -------- |
| In front of the diner | 10.4  | 9.1               | 8.7      |
| At the camp           | 8.7   | 7.6               | 7.4      |
| In the forest         | 10.4  | 9.4               | 9.3      |

If metal is to be feared more, `NIGHT.carrying.draws` alone won't do it, as they are there within ten seconds anyway. Then who
carries it would have to be the one of two whom they look for, or more of them would have to come.

**With better guns.** One heart, ten rounds and one minute, with 12 nails or 8 shells for the gun that it has besides, one thing to fetch and one
cupboard more. In 100 trips so many end well, of 425 and 446 to the gas station, and 148 and 181 to the diner:

| Trips of 100 that end well  | Sharp, fuel | Hasty, fuel | Sharp, food | Hasty, food |
| --------------------------- | ----------- | ----------- | ----------- | ----------- |
| Nothing bettered            | 67          | 60          | 70          | 62          |
| Pistol and knife, all steps | 69          | 53          | 72          | 57          |
| A nail gun as it is found   | 69          | 57          | 80          | 66          |
| The nail gun, all steps     | 71          | 65          | 81          | 73          |
| A shotgun as it is found    | 62          | 35          | 83          | 58          |
| The shotgun, all steps      | 67          | 61          | 84          | 76          |

Of a smaller number of trips (175, 196, 57 and 73), the first step alone gave 69, 54, 81 and 64 with the pistol, 71, 61, 77 and 67 with the
nail gun, and 68, 51, 88 and 59 with the shotgun. Some 3 to 4 of 100 are chance for the many, and 6 for the few. So nobody is safe with
all of it, and one heart still decides. The bots get nothing out of the pistol's steps: they are out of its ten rounds before a larger
magazine helps, and don't creep about. Whether those are felt is for a player to say.

## What it costs

On a computer without a graphics card, so only the shares say something: a step of the whole town with two players and ten who
hunt takes 0.10 ms (0.8 for the slowest of a hundred, 5.5 at worst), and what the browser works out for a picture 3 ms at worst.
Drawn by the processor, a picture takes no longer than one of `?event=stroll`, which has no cone.
