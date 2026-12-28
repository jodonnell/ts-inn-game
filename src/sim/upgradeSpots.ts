import type { InnItemId } from "./config"
import { CONFIG } from "./config"
import type { Rect, World } from "./world"

/*
 * Where things stand that the inn has bought. The world never changes, so they are no
 * furniture, and nobody walks round them: each is on something, on a wall, or so close to
 * one that nobody can stand there anyway.
 */

/** The room of each, and what it covers there, in tiles from the corner of that. */
const SPOTS = {
  /** Its cushion, on the floor beside the stove */
  cat: { room: "lobby", x: 8.3, y: 4, width: 0.62, height: 0.4 },
  /** On the desk, between the bell and the post */
  tipJar: { room: "lobby", x: 5.5, y: 7.55, width: 0.2, height: 0.2 },
} as const satisfies Partial<
  Record<InnItemId, Readonly<{ room: string } & Rect>>
>
export type Standing = keyof typeof SPOTS
export const STANDING = Object.keys(SPOTS) as readonly Standing[]

/** Which room something stands in, and where in the inn, if that has such a room. */
export const spotOf = (
  { rooms }: Pick<World, "rooms">,
  id: Standing,
  { unitsPerTile } = CONFIG,
): Readonly<{ room: string; area: Rect }> | undefined => {
  const { room, x, y, width, height } = SPOTS[id]
  if (!Object.hasOwn(rooms, room)) return undefined
  const inUnits = (tiles: number) => Math.round(tiles * unitsPerTile)
  return {
    room,
    area: {
      ...{ x: rooms[room].x + inUnits(x), y: rooms[room].y + inUnits(y) },
      ...{ width: inUnits(width), height: inUnits(height) },
    },
  }
}
