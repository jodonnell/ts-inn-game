import type { Player } from "./state"
import { placeOf, type Door, type Place, type World } from "./world"

/** The player on the other side of the door. */
export const goThrough = (
  world: World,
  player: Player,
  door: Door,
): Player => ({
  ...player,
  place: placeOf(world.rooms, door.to),
})

/** A way from one room to the next: where to walk, and where that leads. */
export type Passage = Readonly<{ at: Place; beyond: Place }>

/**
 * The doors out of a room, each with the spot in front of it, which is where
 * the door on its other side leads back to. One with no way back is left out.
 */
const passagesFrom = (
  { rooms }: World,
  room: string,
): (Passage & Readonly<{ room: string }>)[] =>
  rooms[room].doors.flatMap(({ to }) => {
    const back = rooms[to.room].doors.find((door) => door.to.room === room)
    return back
      ? [
          {
            ...{ at: placeOf(rooms, back.to), beyond: placeOf(rooms, to) },
            room: to.room,
          },
        ]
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
  const firsts = passagesFrom(world, from).map(({ room, ...first }) => ({
    ...{ first, room },
  }))
  // It grows as it is read, the nearest rooms first.
  for (const { first, room } of firsts) {
    if (seen.has(room)) continue
    if (room === to) return first
    seen.add(room)
    for (const next of passagesFrom(world, room)) {
      firsts.push({ first, room: next.room })
    }
  }
  return undefined
}
