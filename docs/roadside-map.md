# The town in the woods: its map

The inn by its lake, a workshop, a diner and a gas station along a highway, in a timber country of dark firs, by night. It is played instead of the older,
larger town, which is still there with `&map=old` on `?event=night`, `?event=town` and `?event=stroll` (see
[town-map.md](done/town-map.md)). Small and good comes first: another place is added only once these are good to play in.

> rustic, remote, pacific northwest. spaced environments, not on top of each other. buildings with space between them.
> roads, trees.

## The idea

- **Each building stands by itself**, in a clearing by the road, with forest between it and the next. From one of them one
  sees the light of the other through the trees, not its walls.
- **Each is known by its light, its sound and its shape alone:** pink and blue neon that buzzes and a jukebox that plays on,
  or cold white light under a canopy with humming tubes.
- **Uncanny in a quiet way,** rather than bloody. They sit in their booths as if somebody would still take their order.
- **It isn't far:** well under a minute from the inn's door to either, by two ways at least.

## The map

North is up. `n` is where one gets in.

```
      0        20        40        60        80        100       120
    0  . . . . . forest that goes on . . . . . | log | . . . . . . .
  ( ambu-     :     ( behind the diner )       | truck and its logs
   14 lance ) - - - n                          |  l  |
     :        :   [ D I N E R  kitchen ]- - path - - |      ( scrap )
     :        :   [    counter         ]   :camp:    |- path -  n
   27(logg-   :   [    booths          ]   (tent)    |bus [ S T A T I O N ]
     ers )    :        n                             |  r [ shop | garage ]
   36(yard)   :   ( gravel lot ) - - path            |  o    n      n
              :        |                 :           |  a  = CANOPY =
              :        | drive           : [workshop]|  d  = pumps  =
   52         :        |                 :     n     |     |        |
   53  ======X truck ============ HIGHWAY =======(o)==================| shut
   63   ^ firs ^ |  the inn's lot : cars : lamps  door [sign] | picnic ^
        ^ tent ^ [  rooms                     ]=[ east wing, and on > >
   75   [jetty]  [   T H E   I N N            ]=[ bar ]     ^ ^ ^ ^ ^
  100  ~~~~~~~~~~~~~~~~~~~~~~ THE LAKE ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```

`(o)` is a traffic light over the empty crossing. Only its amber lamp still goes.

## Where it is in the code

All is data, in `src/outside/town/sim/map/`:

| File                                                                     | What it has                                                                            |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `diner.ts`, `gasStation.ts`, `workshop.ts`, `ambulance.ts`, `loggers.ts` | A place each, from a corner of its own: house, things, ground, who is there, what lies |
| `part.ts`                                                                | What such a part is, and `partAt(corner, part)`, which puts it into a map              |
| `forest.ts`                                                              | Firs, paths, the logging road and what closes it. Trees leave out clearings and ways   |
| `roadsideTown.ts`                                                        | Where each part is, north of the highway                                               |
| `lakeside.ts`                                                            | The highway, the inn and the lake: see [town-map.md](done/town-map.md)                      |
| `roadside.ts`                                                            | The whole plan: the lakeside right where the forest ends                               |

**To add a place:** write its part, give it a corner and a clearing in `roadsideTown.ts`, and, if it needs one, a way through the
trees in `forest.ts`. The tests in `test/outside/town/sim/map/roadside.test.ts` say what has to be true of it.

It is drawn by `roadside*.ts` in `src/outside/town/render/`, and the lakeside by `lakeside*.ts` and `home*.ts`. All woods have the
same firs (`trees.ts`), ferns (`undergrowth.ts`) and mist (`lakesideMist.ts`). What is before somebody is torn open there.

**How it should look:** the diner's lot is the bar for all other places. What it is made of can be used for them:

- `stains.ts`: blots and trails with worn edges, for dirt, moss, tyre tracks and puddles. No large surface stays empty.
- `neonTubes.ts`: letters of bent glass (`isBent` of a sign), rather than a glowing picture of them.
- `dinerRoof.ts`, `dinerWalls.ts`, `dinerLot.ts`, `dinerNeon.ts`: the diner from outside. `carParts.ts`, `lotThings.ts` and
  `woodenSigns.ts`: what stands about.
- **Gloss** in a look (`gloss`) shows the lamps near it, and water on the ground (`worn` with a gloss above 0.9) mirrors them.
  These lamps are looked up in `material.ts` and are no real lights. One with a `reach` of 0 is only seen in what is glossy.
- Light is in pools, with dark between. A lamp that reaches everywhere shows nothing.
- What is drawn is no larger than its place on the map: walls, shots and sight go by the map.

The gas station is made the same way, in `src/outside/town/render/`:

- `stationLot.ts` is its ground, `pumps.ts` the pumps and posts, `canopyRoof.ts`, `stationRoof.ts` and `stationWalls.ts` the house.
  `roadSigns.ts` has the price sign and the billboard.
- `stationFront.ts`, `stationShop.ts`, `stationGarage.ts` and `scrapyard.ts` are what stands there. `putThing.ts` takes a thing's look from
  them by where it stands, so a fridge in the shop isn't one in the diner. The map and its rules know nothing of it.
- A wreck stands on blocks, is dull and has no light, for it not to be taken for a parked car: `stationThings.test.ts`.
- Light: a cold pool under the canopy that ends at its edge, greenish from the shop, one warm lamp in the garage. A lamp with a reach of 0
  only shows in water. Stains and rust are the layer `worn`, whose edges fray. On a pale floor they have to be nearly as pale.

## The places

| Place                  | Danger | Why go there                                                | Who is there                                                                                            |
| ---------------------- | ------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **The diner**          | 3      | Food, flour, Basil, a trophy                                | Booths and stools full, most asleep. The cook at the grill                                              |
| **The gas station**    | 2      | Fuel, water, a painting                                     | One in the shop, a mechanic at the bench, some about it                                                 |
| **The workshop**       | 1      | Ambrose, scrap on his shelves                               | One who wanders before it                                                                               |
| **The ambulance**      | 2      | Medicine, while somebody at the inn needs it (`whenNeeded`) | Nobody but Sally, who sweeps it                                                                         |
| **The loggers' yard**  | 2      | -                                                           | Lyle by his van, and two who are up. By one path only, past the ambulance, and too far without a filter |
| **The loggers' house** | 3      | -                                                           | Auguste in the kitchen, Ramona by the bunks behind it, and one at the stove                             |
| **The forest**         | 2      | Two ways round the back                                     | A few who wander                                                                                        |
| **The camp**           | 2      | What somebody left in a hurry                               | One who may have been the camper                                                                        |
| **The logging road**   | 2      | A bus to look through, and cover                            | One at the bus, one at the logs                                                                         |

- **The workshop**, where pans were mended, is the first place that one comes to from the inn, within half a minute.
- **In the diner** all but two are asleep or busy. Who sits looks up far more slowly than who stands. One in a booth and one at
  the counter are awake, and look round now and then: the one at the counter can see into the kitchen through the hatch.
  One gets in by the front door or the kitchen's, and the best is in the cold room at the very back, which has one way out.
- **The pump** (`pumping.ts`) needs some sixteen seconds, half of it with E held, and is heard twenty tiles far. One can be
  had a night. So one clears the place first, or lets the pump run and waits among the trees, or has the other stand guard.

## What it is good for at home

What the inn lives on is in the supply closet, for all to see how long it lasts: crates of food and water on the larder, and
cans of fuel beside the door to the lean-to.

- **Food** and **water** (from the gas station): a box of either has four portions, and each guest and each of those who live there has
  one of both a day. Whoever has a room and had none by noon minds it, which costs a star of their stay, once.
- **Fuel** is for the generator in the lean-to (`src/game/sim/generator.ts`). One pours in a can by hand, and a tube at its front
  shows how full it is. It burns by day, and faster the more guests there are: a can lasts three days with three guests, and
  the tank holds two. Once it is dry the lights are out, the sign out front too, so that hardly anybody new comes, until
  somebody pours in a can. The stove in the lobby is fed by hand, as ever.

A new game begins with two boxes of both. Who had food and water on a day is in `Town.supplied`, and
the rules for them in `src/game/sim/portions.ts` and `supplies.ts`.
