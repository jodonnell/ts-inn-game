# Going out: seeing, hearing, fighting

> I wonder if it should be a bit more of an extraction shooter like Duckov. Maybe the cone of vision, fog of war.

One sees what is in front of one, hears the rest, and goes home with a full backpack and a beating heart. This is what one
sees, hears and fights with. The loop is in [town-plan.md](town-plan.md), and the place in [town-map.md](town-map.md).

**To try it:** `?event=town`. Go out by the front door in the evening. There is no `?event=raid` any more: the town has all
of it. `?event=yard` and `?event=stroll` have none of it, and there one sees everything, as before.

| Keys                | Gamepad              | What it does                                                  |
| ------------------- | -------------------- | ------------------------------------------------------------- |
| WASD                | left stick           | Walk, which hardly anybody hears                              |
| Shift               | press the left stick | Run. By gamepad until the stick is let go                     |
| Mouse               | right stick, trigger | Look, aim, shoot: one press is one shot                       |
| 1, 2                |                      | The pistol, the knife                                         |
| 3                   | right bumper         | The shotgun or the nail gun, and once more the other of both  |
| The wheel           | Y                    | The next of all that one has, and by the wheel the one before |
| Q                   |                      | What one had in hand last                                     |
| F                   | left bumper          | A bandage, for three seconds. In a cupboard, F and Y take all |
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
- **Chosen:** puddles, the light over a bag, and spits and shots in the air stay visible out of sight, as being hurt by
  something that wasn't drawn isn't fair. Who shot isn't. The baker and what they say are seen only in sight.
- **Hidden by drawing only.** The session gives everything to everybody. Only the help that a stick gets with its aim goes by
  how far one can see, or it would point at who isn't seen.
- **How:** each solid material asks for each dot of the picture whether it is seen: how far one sees in 2048 directions is
  worked out for each picture, in one row of a texture. No pass more, and no shader more while walking.
  A material that comes into the street has to go through `raid.cover` before it is first drawn.

## Who is about

Five to ten who hunt, at every moment of a night, and nobody else. One hit of anything is enough for each of them.

- **Of clay:** wet clay on six limbs, pressed into shape by somebody's thumbs, without a face. Runs 6.3 tiles a second after
  whom it sees, where a player runs 5.2, so nobody gets away from it. From 2.6 tiles it gathers itself for half a second, with
  its way in light on the ground, and lunges nearly 5 tiles. After that it lies flat for 1.5 seconds. What helps: a shot, a
  roll aside, or something to stand behind.
- **The Glazed:** baked in a kiln, white and shiny, with a painted smile and an empty head. They have a handgun. From 9.5
  tiles they stop and aim for 0.8 seconds, with a thin red line on the ground up to the wall that they would hit. For the last
  0.2 of it they don't move the gun any more, and the line is brighter. The bullet flies 12 tiles a second, half of them to
  where one will be who walks on, and can be seen out of one's sight too. Then they stand for half a second and go to another
  place, 5 to 8.5 tiles away.
- **They come and go** by `src/outside/town/sim/hunters.ts`, with its numbers in `NIGHT.hunters`. Alone it is 6 to begin with and
  one more every 80 seconds, up to 10, and for two 8. Whoever is gone is replaced after 10 seconds, and at once if fewer than 5
  are left. They come outdoors, 20 to 34 tiles away, where no player sees and none would who turned a little. Never within 14 tiles of the inn's door, and those who are
  there as the night begins are 22 away. 40 of 100 are of clay at first, and 55 later. Whoever is further than 37 tiles from
  everybody makes room for another one.
- **They search** by a rough idea of where somebody is, which is off by up to two thirds of how far away they are, by 8 tiles at
  least and 20 at most. They go there, look about, and get another idea, so they come nearer in sweeps. They come into houses too. They
  never doze, and never give up.
- **A bag of who fell** has one or two of them about it, who go no further away. One has the owner's hat on. They count among the five to ten.
- They see by a cone too, 55 degrees to each side and 9 tiles far. They aren't sure at once: right before them it takes a
  quarter of a second, and at the end of their sight a second and a half.
- They hear by distance, and through a wall two thirds as far:

| Noise    | Heard for |
| -------- | --------- |
| Stabbing | 1 tile    |
| Walking  | 1.8       |
| Nail gun | 3.5       |
| Rolling  | 4         |
| Running  | 8.5       |
| Pistol   | 18        |
| Shotgun  | 27        |

- What they are at is a mood: hunting, listening, looking for what they heard, chasing, and going to where they last saw
  somebody. One sees it by how they stand and by a sign: a yellow `?`, a red `!`.
- **What the Glazed drop:** 80 of 100 leave a box of cartridges where they fall, and 11 some money, shells or nails
  (`NIGHT.drops`). A ring of light with a little of a beam shows it. E takes it up, and what is only rounds is taken by walking over
  it. Whoever is of clay drops nothing.
- The guests of before, who stood, dozed and called for the manager, are only in the yard now. `minds.ts` still has their
  moods, and the maps still have their `dens`, but nothing puts them into the town. A night that was saved before keeps those who were
  in it, and nobody new comes.

## One hit, and one minute

- One hit and one is down. A partner gets one up by E, again for one hit. How many one takes is `gear.hearts`, which upgrades
  are to raise later. Soup and bandages give nothing for now.
- **A minute outdoors for the whole night**, for each player (`src/outside/town/sim/clock.ts`). It stands still in any house, in the inn's
  door and while one is down, and doesn't come back. A roof without walls, as over the pumps, is no house.
- Whoever has none left is down for good, and nobody can help them.
- At a run the diner is 18 seconds from the inn, and the gas station 11.

## Hearing

- Clay is heard before it is seen: the pads of its hands for 8 tiles as it searches, and its gallop for 15. The Glazed clink for
  9 tiles as they walk, and one hears them cock the gun. They say nothing.
- For who can't hear: soft marks around the player, five at most, towards the loudest who aren't in sight. They only tell one
  of sixteen directions.
- In the bots' games nearly nobody was hurt by somebody whom they had neither seen nor heard before: 0.0 to 0.5 hearts a trip.
- The sounds are made by `scripts/make-hunters.mjs`.

## What one fights with

| What     | Holds   | How it is                                                                          |
| -------- | ------- | ---------------------------------------------------------------------------------- |
| Pistol   | 5       | Always there, and with nine in it once one has the larger magazine                 |
| Shotgun  | 2       | Seven at once, 6.5 tiles far. Everybody hears it. Nearly two seconds to load       |
| Nail gun | 4       | Quiet, exact and quick, and does little to who is awake                            |
| Knife    |         | Always there. As far as an arm, and hurts as much as a bullet. No rounds, no noise |
| Bandage  |         | Two hearts, in three seconds. A roll, a shot or being hurt ends it, and it is kept |
| Rounds   | 2 found | For each of the three. They go into one's pockets, and take up no place                                        |

- **One press is one shot.** Holding does nothing more. That is decided in the simulation (`trigger.ts` in `sim/yard/`), so
  a window that foresees and a guest over the network get the same. A press that comes up to six steps too early is kept in
  mind: while the weapon isn't ready yet, in a roll, or while another one is taken in hand. In the yard one still holds the
  trigger.
- **The knife** (`stabs.ts`) hits who is within an arm's length of one, 50 degrees to each side, nearly half a second from
  one stab to the next. Whoever comes into it in the first three steps is hit too, so one may stab a little early. It doesn't
  go through walls.
- **There are only the rounds that one has.** Anybody goes out with five for the pistol, and what more there is has to be
  found, two at a time (`ROUNDS` in `gives.ts`). Loading takes them out of one's pockets. What is empty with nothing left
  for it clicks, stays in hand, and nobody else hears that. The larger magazine holds more, but gives none.
- **They are things as all others**, in `FOUND` in `src/outside/town/sim/gives.ts`. The shotgun and the nail gun take two places in the
  backpack. A weapon always has rounds lying beside it. A second one of the same kind doesn't fit.
- **What is in the backpack is what one has at hand.** At the end of each step `armed` (`src/outside/town/sim/arming.ts`) gives everybody
  just the weapons and bandages in their backpack. Only rounds are kept with the player (`found.kit`), also without a weapon
  for them.
- **Who comes home keeps weapons and rounds** (`town.kept`), and has them in the backpack again on the next night, where they
  take their places. They aren't sold, and aren't shared. A bandage that comes home goes on the shelf, as before.
- **Rounds for the pistol** are kept too, with those in it, and who has fewer than five goes out with five.
- **Who goes down for good leaves all of it in their bag**, with the rounds. Of those for the pistol only what is beyond five
  lies there, as they have five again the next time. Whoever fetches it has them back. Being helped up
  costs nothing. The pistol and the knife are no part of any of this, so nobody is ever stuck.

## How hard it is

By bots that fetch one thing and look into three cupboards on the way (`test/outside/town/sim/raidBots.ts`), twenty trips each, alone.
The sharp one runs, turns to what it hears, holds its fire until somebody is near and rolls out of the way.

**Whether there are rounds enough** is found out with six hearts and rounds without end, for the trips to be played to their end.
Who is shot needs one round each, if every shot hits. What there is are the five that one goes out with, and those found.

| The sharp one, with six hearts | Rounds needed | Rounds there are | Seconds outdoors |
| ------------------------------ | ------------- | ---------------- | ---------------- |
| The food from the diner        | 16.7          | 15.6             | 47               |
| The fuel from the gas station  | 9.1           | 9.7              | 34               |
| Both in one night              | 25.8          | 20.3             | 80               |

So who hits with every shot is short of a few by the end of a night, and has the knife for them. A test holds that between 65 and
100 percent. The bots hit with one shot of three or four. What it goes by is `NIGHT.drops`, `ROUNDS`, and how many come.

**With one heart and five rounds** the sharp one came home from the gas station on 2 to 5 of 20 trips, by small changes of the
numbers, and never from the diner. It lived for some 23 and 49 seconds. The bots don't use walls or doors, and shoot badly, so a
player should do better. The first to change if it is too hard: `NIGHT.hunters.first`, `RAID.hunters.strays`, and `warns` of both.

## What it costs

On a computer without a graphics card, so only the shares say something: a step of the whole town with two players and ten who
hunt takes 0.10 ms (0.8 for the slowest of a hundred, 5.5 at worst), and what the browser works out for a picture 3 ms at worst.
Drawn by the processor, a picture takes no longer than one of `?event=stroll`, which has no cone.
