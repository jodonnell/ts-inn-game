import type { Player } from "./state"
import { placeOf, type Door, type Place, type World } from "./world"

/** The player on the other side of the door. */
export const goThrough = (
  world: World,
  player: Player,
  door: Door,
): Player => ({
  ...player,
  place: placeOf(world.maps, door.to),
})

/** A way from one room to the next: where to walk, and where that leads. */
export type Passage = Readonly<{ at: Place; beyond: Place }>

/**
 * The doors out of a room, each with the spot in front of it, which is where
 * the door on its other side leads back to. One with no way back is left out.
 */
const passagesFrom = ({ maps }: World, map: string): Passage[] =>
  maps[map].doors.flatMap(({ to }) => {
    const back = maps[to.map].doors.find((door) => door.to.map === map)
    return back
      ? [{ at: placeOf(maps, back.to), beyond: placeOf(maps, to) }]
      : []
  })

/**
 * The way out of one room that is the first on the way to another, through as
 * few doors as that takes. Of two as short, the one listed first. There is none
 * if no way leads there, or they are the same room.
 */
export const passageTowards = (
  world: World,
  from: string,
  to: string,
): Passage | undefined => {
  const seen = new Set([from])
  const firsts = passagesFrom(world, from).map((first) => ({
    ...{ first, map: first.beyond.map },
  }))
  // It grows as it is read, the nearest rooms first.
  for (const { first, map } of firsts) {
    if (seen.has(map)) continue
    if (map === to) return first
    seen.add(map)
    for (const { beyond } of passagesFrom(world, map)) {
      firsts.push({ first, map: beyond.map })
    }
  }
  return undefined
}
