import type { Point } from "@/src/shared/sim/places"
import type { Side, TownThing } from "./kinds"

/* Where the fillers of the cars are that stand about: at the side, towards the back. */

const TILE = 3200
/** From so far one gets to the car, and so far from it one stands, in tiles. */
const AWAY = [1, 0.55]
/** So far behind its middle the filler is, by how long it is. */
const BEHIND = 0.3

export type Filler = Readonly<{
  /** As it has as a find: see finds.ts. */
  id: string
  /** In units */
  cap: Point
}>

const inUnits = ({ x, y }: Point): Point => ({
  ...{ x: Math.round(x * TILE), y: Math.round(y * TILE) },
})

/** One that lies across but looks to the south is drawn with its nose to the east. */
const noseOf = ({ width, depth, faces }: TownThing): Side => {
  const isAcross = width > depth
  if (isAcross) return faces === "west" ? "west" : "east"
  return faces === "north" ? "north" : "south"
}

export const fillersAmong = (
  things: readonly TownThing[],
  /** Whether one can stand there, with nothing up to the edge of the thing. */
  isFree: (at: Point, edge: Point) => boolean,
): readonly Filler[] =>
  things.flatMap((thing) => {
    const { kind, x, y, width, depth } = thing
    if (kind !== "car" && kind !== "van") return []
    const nose = noseOf(thing)
    const isAcross = width > depth
    const back = nose === "east" || nose === "south" ? -BEHIND : BEHIND
    const long = Math.max(width, depth)
    const wide = Math.min(width, depth)
    for (const side of [1, -1]) {
      const off = (by: number) => {
        const [along, out] = [back * long, side * (wide / 2 + by)]
        return inUnits({
          x: x + width / 2 + (isAcross ? along : out),
          y: y + depth / 2 + (isAcross ? out : along),
        })
      }
      if (AWAY.every((far) => isFree(off(far), off(0.01))))
        return [{ id: `${kind} ${x} ${y}`, cap: off(0) }]
    }
    return []
  })
