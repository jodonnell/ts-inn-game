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

- They see by a cone too, 55 degrees to each side and 9 tiles far. They aren't sure at once: right before them it takes a
  quarter of a second, and at the end of their sight a second and a half. Whoever dozes takes nearly twice as long.
- They hear by distance, and through a wall two thirds as far:

| Noise                 | Heard for |
| --------------------- | --------- |
| Stabbing              | 1 tile    |
| Walking               | 1.8       |
| Nail gun              | 3.5       |
| Rolling               | 4         |
| Running               | 8.5       |
| Calling for a manager | 14        |
| Pistol                | 18        |
| Shotgun               | 27        |

- What they are at is a mood: dozing, wandering, listening, looking for what they heard, chasing, and going to where they last
  saw somebody. After 25 seconds at most they give up and go back to where they were.
- One sees it by how they stand and by a sign: `z z`, a yellow `?`, a red `!`.
- **A hit on who knows of nobody counts three times.** So one from the pistol does what three do, and one with the knife
  too, which is enough for most.
- They run after one faster than one walks (78 percent of the pace in the yard) and slower than one runs (115 percent).
- **Behind the luggage:** pushes their suitcases before them, which take all shots from there. They turn slowly, so one gets
  round them, and a knife turns the suitcases aside for a moment.
- **The one who wants the manager:** calls out as soon as they see somebody, and all within 14 tiles come to look. Whoever is
  quick, or is never seen, has it quiet. Calling takes them a moment, in which they can be stopped.

## One hit, and one minute

- One hit and one is down. A partner gets one up by E, again for one hit. How many one takes is `gear.hearts`, which upgrades
  are to raise later. Soup and bandages give nothing for now.
- **A minute outdoors for the whole night**, for each player (`src/outside/town/sim/clock.ts`). It stands still in any house, in the inn's
  door and while one is down, and doesn't come back. A roof without walls, as over the pumps, is no house.
- Whoever has none left is down for good, and nobody can help them.
- At a run the diner is 18 seconds from the inn, and the gas station 11.

## Hearing

- Suitcases on wheels, shuffling, snoring and muttering, from the side that it is on, 7 to 11 tiles far.
- For who can't hear: soft marks around the player, five at most, towards the loudest who aren't in sight. They only tell one
  of sixteen directions.
- In the bots' games nearly nobody was hurt by somebody whom they had neither seen nor heard before: 0.0 to 0.2 hearts a trip.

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

By bots that fetch one thing and look into three cupboards on the way (`test/outside/town/sim/raidBots.ts`), twelve nights each, alone, with
the pistol only, when that still held ten rounds and never ran out. The careful one walks and looks about, the hasty one runs and shoots at everybody.

| What they fetch            | Careful: home, hearts lost | Hasty: home, hearts lost |
| -------------------------- | -------------------------- | ------------------------ |
| Trout, at the cinema       | 11 of 12, 1.3              | 11, 1.7                  |
| Flour, at the bakery       | 11, 1.5                    | 11, 2.9                  |
| Medicine, at the chemist's | 12, 0.6                    | 12, 0.4                  |
| Painting, in the hotel     | 8, 3.3                     | 4, 5.3                   |

These are nights on which the baker is home already: until then three to five more stand about the bakery, which aren't
counted here.

Before the inn moved to the lake the careful one lost 0.2 hearts for the trout and 0.3 for the flour, and came home from the hotel
on 9 nights, the hasty one on 2. All ways into the town are longer now, and lead over the square.

So by the square even running is no great danger, which is meant for the first nights. The danger of a part of the town and
who is there are in `src/outside/town/sim/drawn.ts`: some 60 guests a night alone, more for two.

## What it costs

On a computer without a graphics card, so only the shares say something: a step of the whole street with two players and 89
guests takes 0.4 ms (1.4 at worst), and what the browser works out for a picture 3 ms at worst. Drawn by the processor, a
picture takes no longer than one of `?event=stroll`, which has no cone.
