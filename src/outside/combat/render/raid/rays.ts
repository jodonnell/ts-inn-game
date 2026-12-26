import type { Point, Rect } from "@/src/shared/sim/places"
import { blindsNear, type Ground } from "@/src/outside/combat/sim/raid/ground"

/*
 * How far one sees from a place in each direction, for the picture. It is worked out anew for
 * each picture: only what stands near is looked at, and each thing only for the directions in
 * which it is, so that it takes a tenth of a millisecond or so.
 */

const UNITS = 3200
/** So many directions there are all round, from the east on to the south. */
export const RAYS = 2048
const COS = Float64Array.from({ length: RAYS }, (_, i) =>
  Math.cos((i / RAYS) * 2 * Math.PI),
)
const SIN = Float64Array.from({ length: RAYS }, (_, i) =>
  Math.sin((i / RAYS) * 2 * Math.PI),
)

/**
 * One sees so deep into what is in the way, in tiles, straight through its face: that, and
 * not what is behind it. What isn't deeper than `SMALL` along one's look is seen whole.
 */
const INTO = 0.55
const SMALL = 1.7

export const createRays = () => {
  const far = new Float32Array(RAYS)

  /** What one thing takes away, of which the corners are given from where one stands. */
  const shade = (left: number, top: number, right: number, bottom: number) => {
    if (left < 0 && right > 0 && top < 0 && bottom > 0) return
    // By how much each corner is to the side of the middle: never more than half a turn
    const middle = Math.atan2(top + bottom, left + right)
    let [from, to] = [0, 0]
    for (const [x, y] of [
      [left, top],
      [right, top],
      [left, bottom],
      [right, bottom],
    ]) {
      let off = Math.atan2(y, x) - middle
      if (off > Math.PI) off -= 2 * Math.PI
      else if (off < -Math.PI) off += 2 * Math.PI
      from = Math.min(from, off)
      to = Math.max(to, off)
    }
    const share = RAYS / (2 * Math.PI)
    const last = Math.floor((middle + to) * share)
    for (let at = Math.ceil((middle + from) * share); at <= last; at += 1) {
      const ray = at & (RAYS - 1)
      const [cos, sin] = [COS[ray], SIN[ray]]
      let [enters, leaves, straight] = [0, Infinity, 1]
      if (cos !== 0) {
        const at = (cos > 0 ? left : right) / cos
        if (at > enters) [enters, straight] = [at, Math.abs(cos)]
        leaves = Math.min(leaves, (cos > 0 ? right : left) / cos)
      }
      if (sin !== 0) {
        const at = (sin > 0 ? top : bottom) / sin
        if (at > enters) [enters, straight] = [at, Math.abs(sin)]
        leaves = Math.min(leaves, (sin > 0 ? bottom : top) / sin)
      }
      if (enters > leaves) continue
      const sees =
        leaves - enters < SMALL
          ? leaves
          : Math.min(leaves, enters + INTO / straight)
      if (sees < far[ray]) far[ray] = sees
    }
  }

  return {
    /** How far one sees in each direction, in tiles. The same list is filled again. */
    cast(ground: Ground, { x, y }: Point, reach: number): Float32Array {
      far.fill(reach)
      for (const thing of blindsNear(ground, { x, y }, reach * UNITS)) {
        const { x: left, y: top, width, height }: Rect = thing
        shade(
          ...([(left - x) / UNITS, (top - y) / UNITS] as const),
          ...([
            (left + width - x) / UNITS,
            (top + height - y) / UNITS,
          ] as const),
        )
      }
      return far
    },
  }
}
export type Rays = ReturnType<typeof createRays>
