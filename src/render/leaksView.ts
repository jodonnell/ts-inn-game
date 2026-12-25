import { Group } from "three"
import { bucketUnder } from "@/src/sim/buckets"
import { leakSpots } from "@/src/sim/leaks"
import { secondsOf, type Frame } from "./frame"
import { RUG_HEIGHT } from "./rugs"
import { ON_BED } from "./beds"
import { join, rod, type Corner3 } from "./shapes"
import { WATER } from "./buckets"
import { toSpace } from "./space"
import type { Stage } from "./stage"
import { drop } from "./toolShapes"

/*
 * The water that drips through the roof: a drop after another, each with a ring of it
 * where it lands. Where a drop is goes by the time alone, and nothing of it is in the
 * state.
 */

/** From how high a drop comes, in tiles: out of the dark over the lamps. */
const FROM = 3
/** How long one falls, and how long after it the ring is seen, in seconds. */
const FALLS = 0.55
const EVERY = 0.8
/** How far the ring spreads. */
const RING = { from: 0.06, to: 0.3 }
/** How high the water of a bucket is that a drop falls into. */
const IN_BUCKET = 0.3

/** Where a drop is this share of the way through a round, and how wide its ring is, if any. */
export const dropAt = (
  share: number,
  floor: number,
): Readonly<{ y: number; ring: number | null }> => {
  const since = share * EVERY
  if (since < FALLS)
    return { y: FROM - (FROM - floor) * (since / FALLS) ** 2, ring: null }
  const spread = (since - FALLS) / (EVERY - FALLS)
  return { y: floor, ring: RING.from + (RING.to - RING.from) * spread }
}

/** A thin ring around the origin, one tile in radius. */
const ring = () => {
  const count = 20
  return join([
    rod(
      Array.from({ length: count + 1 }, (_, i): Corner3 => {
        const way = (i / count) * 2 * Math.PI
        return [Math.cos(way), 0, Math.sin(way)]
      }),
      0.07,
      WATER,
    ),
  ])
}

export const createLeaksView = ({ world, config, meshOf }: Stage) => {
  const group = new Group()
  const shapes = { drop: drop(), ring: ring() }
  const spots = new Map(leakSpots(world, config).map((spot) => [spot.id, spot]))
  /** One for each leak, from when it is first seen. */
  const views = new Map<string, ReturnType<typeof makeView>>()
  const makeView = (id: string) => {
    const [falling, spreading] = [
      meshOf(shapes.drop, `${id}: drop`),
      meshOf(shapes.ring, `${id}: ring`),
    ]
    for (const mesh of [falling, spreading]) mesh.castShadow = false
    group.add(falling, spreading)
    return { falling, spreading }
  }

  const show = (
    frame: Frame,
    maps: readonly string[],
    reducedMotion: boolean,
  ) => {
    const { current } = frame
    const { leaks } = current
    for (const [id, { falling, spreading }] of views)
      if (!Object.hasOwn(leaks, id)) falling.visible = spreading.visible = false
    const seconds = secondsOf(frame, config)
    Object.entries(leaks).forEach(([id, wait], i) => {
      const spot = spots.get(id)
      if (!spot) return
      const isSeen = wait >= 0 && maps.includes(spot.room)
      if (!isSeen && !views.has(id)) return
      const view = views.get(id) ?? makeView(id)
      views.set(id, view)
      const { falling, spreading } = view
      const under = spot.bed === undefined ? RUG_HEIGHT : ON_BED
      const hasBucket = bucketUnder(current, spot, config) !== undefined
      const floor = under + (hasBucket ? IN_BUCKET : 0.02)
      // Not all of them at once
      const share = reducedMotion ? 0.4 : (seconds / EVERY + i * 0.37) % 1
      const { y, ring } = dropAt(share, floor)
      const { x, z } = toSpace(spot, 0, config)
      falling.visible = isSeen && ring === null
      falling.position.set(x, y, z)
      spreading.visible = isSeen && ring !== null && !hasBucket
      spreading.position.set(x, floor, z)
      spreading.scale.set(ring ?? 1, 0.1, ring ?? 1)
    })
  }
  return { group, show, shapes: Object.values(shapes) }
}
