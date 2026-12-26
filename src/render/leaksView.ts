import { Group } from "three"
import { bucketUnder } from "@/src/sim/buckets"
import { DROP, leakSpots, roundsOf } from "@/src/sim/leaks"
import type { Frame } from "./frame"
import { RUG_HEIGHT } from "./rugs"
import { ON_BED } from "./beds"
import { join, rod, type Corner3 } from "@/src/shared/render/shapes"
import { WATER } from "./buckets"
import { toSpace } from "@/src/shared/render/space"
import { workedOut, type Stage } from "./stage"
import { drop } from "./toolShapes"

/*
 * The water that drips through the roof: a drop after another, each with a ring of it
 * where it lands. Where a drop is goes by the time alone, and nothing of it is in the
 * state.
 */

/** From how high a drop comes, in tiles: out of the dark over the lamps. */
const FROM = 3
/** How far the ring spreads. */
const RING = { from: 0.06, to: 0.3 }
/** How high the water of a bucket is that a drop falls into. */
const IN_BUCKET = 0.3

/** Where a drop is this share of the way through a round, and how wide its ring is, if any. */
export const dropAt = (
  share: number,
  floor: number,
): Readonly<{ y: number; ring: number | null }> => {
  if (share < DROP.lands)
    return { y: FROM - (FROM - floor) * (share / DROP.lands) ** 2, ring: null }
  const spread = (share - DROP.lands) / (1 - DROP.lands)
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

export const createLeaksView = (stage: Stage) => {
  const { config, meshOf } = stage
  const group = new Group()
  const shapes = { drop: drop(), ring: ring() }
  const spots = workedOut(
    stage,
    (world) => new Map(leakSpots(world, config).map((spot) => [spot.id, spot])),
  )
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
    const step = current.step + frame.alpha
    Object.entries(leaks).forEach(([id, wait], i) => {
      const spot = spots().get(id)
      if (!spot) return
      const isSeen = wait >= 0 && maps.includes(spot.room)
      if (!isSeen && !views.has(id)) return
      const view = views.get(id) ?? makeView(id)
      views.set(id, view)
      const { falling, spreading } = view
      const under = spot.bed === undefined ? RUG_HEIGHT : ON_BED
      const hasBucket = bucketUnder(current, spot, config) !== undefined
      const floor = under + (hasBucket ? IN_BUCKET : 0.02)
      const share = reducedMotion ? 0.4 : roundsOf(step, i) % 1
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
