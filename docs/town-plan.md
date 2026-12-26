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

| From outside                 | At the inn                                                     | Which sends one out again             |
| ---------------------------- | -------------------------------------------------------------- | ------------------------------------- |
| The baker, freed             | Stays, bakes, sits in the lobby. Bread is ordered and paid for | Tells of a house further on           |
| Medicine                     | A hurt guest gets better day by day, then pays and thanks      | Tells of the same house, if not known |
| Flour                        | More loaves the next morning                                   |                                       |
| A trophy                     | Stands in the lobby, and is remarked on                        |                                       |
| Money, a bottle, wood, metal | Money at once, or for what is bought next                      |                                       |

| From the inn      | Outside                                      |
| ----------------- | -------------------------------------------- |
| Soup              | One more heart for the night                 |
| Pancakes          | Quicker feet for the night                   |
| Money from guests | More rounds in the pistol, a larger backpack |
| What guests tell  | Where to go, and what for                    |

## This slice

One time round the loop: `?event=town`, in every build, alone or for two. It is never saved.

## The form of a map

A map is plain data, `TownMap` in `src/sim/town/place.ts`, and nothing that runs. Another one takes the place of the
simple street of this slice in the one line `TOWN` of `src/sim/town/theMap.ts`. All places are in units, 3200 a tile,
from the north-west corner, as in the yard. The camera looks from the south-east.

| Field       | What it is                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| `size`      | How large all of it is. Nobody gets out of that                                                         |
| `grounds`   | What the ground is, in areas, a later one over an earlier. Only for the eye                             |
| `things`    | All that stands there, walls too. Each blocks ways; it blocks shots and sight too unless it is `low`    |
| `buildings` | Those that one can go into: the whole area, and its doorways, which are gaps in the walls               |
| `spots`     | Where things can lie: a cupboard, crate or shelf, how good it is, and what is always in it, if anything |
| `dens`      | Where enemies can stand, how far they wander from there, and how dangerous it is, from 1 to 4           |
| `parts`     | Names of areas with how dangerous each is, for what is said and heard there                             |
| `people`    | Where somebody waits to be freed                                                                        |
| `home`      | The area before the inn's door in which one is home, and where one begins, for each player              |
| `lamps`     | Where light comes from. Only for the eye                                                                |

What has to be so, and what `test/sim/town/theMap.test.ts` checks of whichever map is used:

- One gets from where one begins to every spot, den and person, and to the door, with a body of 1000 units each way.
- Enemies find their way over fields of a tile, from the middle of one to that of the next. So a doorway of one tile only
  works if it lies on whole tiles. The largest enemy reaches 1900 each way, and may stand wherever danger is 4: it needs
  ways of three whole tiles from there to the inn, but can't follow into a house, which is only fair.
- A spot is searched from as far as `NIGHT.reach`, with nothing between that is high, however thin a wall is.
- All ids are unique, and those of spots stay the same, as the state keeps what was searched by them.
- Nobody begins inside the area that is home, or the night would be over at once.
- `baker` is among the people. `medicine`, `trophy` and `flour` are each always in some spot.
- No den is within 10 tiles of the inn's door.
