import type { Arena } from "../yard/arena"
import type { TownMap } from "./place"

/*
 * A map of the town as what the rules of the yard fight in. They keep what they have worked
 * out about one by the object that it is, so there is only ever one for each map.
 */

type Arenas = Readonly<{
  /** With all that stands there, for who walks. */
  ways: Arena
  /** With only what is high, for what flies and who looks. */
  flights: Arena
}>
const known = new WeakMap<TownMap, Arenas>()

export const arenasOf = (map: TownMap): Arenas => {
  const before = known.get(map)
  if (before) return before
  const ways: Arena = {
    ...{ size: map.size, things: map.things, starts: map.home.starts },
    waves: [{ foes: {}, atOnce: 0, every: 1 }],
  }
  const things = map.things.filter(({ low }) => !low)
  const arenas = { ways, flights: { ...ways, things } }
  known.set(map, arenas)
  return arenas
}
