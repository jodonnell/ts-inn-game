import type { World } from "@/src/sim/world"

/* The way from room to room through the inn, whether doors are open or not. */

/**
 * The doors from one room to another, by the way with the fewest: each by its id, and with
 * the room behind it. It is null if there is none.
 */
export const doorsTo = (
  { rooms }: Pick<World, "rooms">,
  from: string,
  to: string,
): readonly Readonly<{ id: string; room: string }>[] | null => {
  const ways = new Map<
    string,
    readonly Readonly<{ id: string; room: string }>[]
  >([[from, []]])
  // It grows as it is read.
  for (const [room, way] of ways) {
    if (room === to) return way
    for (const { id, to: beyond } of rooms[room].doors)
      if (!ways.has(beyond.room))
        ways.set(beyond.room, [...way, { id, room: beyond.room }])
  }
  return null
}
