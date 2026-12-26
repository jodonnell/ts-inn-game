import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import type { TownMap } from "./place"

/*
 * A map of the town as what the rules of the yard fight in. They keep what they have worked
 * out about one by the object that it is, so there is only ever one for each map.
 */

type Arenas = Readonly<{
  /** With all that stands there, and what of it stops shots and sight. */
  ways: Arena
  /** With only what is high, for who reaches over things. */
  flights: Arena
}>
const known = new WeakMap<TownMap, Arenas>()

export const arenasOf = (map: TownMap): Arenas => {
  const before = known.get(map)
  if (before) return before
  const things = map.things.filter(({ low }) => !low)
  const ways: Arena = {
    ...{ size: map.size, things: map.things, starts: map.home.starts },
    ...{ stops: things, sight: things.filter(({ glass }) => !glass) },
    houses: map.buildings.map(({ area }) => area),
    waves: [{ foes: {}, atOnce: 0, every: 1 }],
  }
  const arenas = { ways, flights: { ...ways, things } }
  known.set(map, arenas)
  return arenas
}
