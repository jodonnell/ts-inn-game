import { mess } from "./building"
import type { Colors, Look, Mason, Vec } from "./mason"

/*
 * What lies on the ground or on a roof and is as thin as paint: oil, water, needles that were
 * blown there, and what wheels leave. It has no edge that one could point at, but wears away.
 */

type Laid = Pick<Mason, "patch" | "with">
type Four = readonly [number, number, number, number]
const WORN: Look = { layer: "worn" }

/** Something round and uneven, so wide and so deep at the most to each side of its middle. */
export const blot = (
  m: Laid,
  [x, y, z]: Vec,
  [wide, deep]: readonly [number, number],
  color: number,
  {
    seed = 0,
    /** How much of it is whole, from its middle on, from 0 to 1. */
    whole = 0.5,
    /** How far it has worn away in its middle, and at its edge. */
    worn = [0, 1] as readonly [number, number],
    gloss = 0,
    sides = 14,
    /** How much nearer than the furthest some of its edge is, from 0 to 1. */
    uneven = 0.32,
  } = {},
) =>
  m.with({ ...WORN, gloss }, () => {
    const at = (by: number, share: number): Vec => {
      const own = by % sides
      const way = (own / sides) * Math.PI * 2
      const far = share * (1 - uneven + uneven * mess(seed + own * 1.7))
      return [x + Math.sin(way) * far * wide, y, z + Math.cos(way) * far * deep]
    }
    const [middle, edge] = worn
    const same: Four = [middle, middle, middle, middle]
    for (let i = 0; i < sides; i += 1) {
      const inner = [at(i, whole), at(i + 1, whole)] as const
      m.patch(
        [[x, y, z], ...inner, [x, y, z]],
        ...([color, undefined, undefined, same] as const),
      )
      m.patch(
        [inner[0], at(i, 1), at(i + 1, 1), inner[1]],
        ...([color, undefined, undefined] as const),
        [middle, edge, edge, middle],
      )
    }
  })

/** Water that stands there, dark and still, with soaked ground about it: see material.ts. */
export const puddle = (
  m: Laid,
  at: Vec,
  size: readonly [number, number],
  { seed = 0, sides = 16 } = {},
) =>
  blot(m, at, size, 0x10141c, {
    ...{ seed, sides, whole: 0.45, gloss: 0.96, uneven: 0.12 },
  })

/** A band along these points, whole in its middle and worn at both sides, and towards its ends. */
export const trail = (
  m: Laid,
  points: readonly Vec[],
  wide: number,
  color: Colors,
  { worn = 0, ends = 0.75, gloss = 0 } = {},
) =>
  m.with({ ...WORN, gloss }, () => {
    const last = points.length - 1
    const beside = points.map((point, i) => {
      const [from, to] = [
        points[Math.max(0, i - 1)],
        points[Math.min(last, i + 1)],
      ]
      const [dx, dz] = [to[0] - from[0], to[2] - from[2]]
      const long = Math.hypot(dx, dz) || 1
      const by = ([side]: readonly [number]): Vec => [
        point[0] + (dz / long) * side * wide * 0.5,
        point[1],
        point[2] - (dx / long) * side * wide * 0.5,
      ]
      return [by([-1]), point, by([1])] as const
    })
    const wornAt = (i: number) =>
      i === 0 || i === last ? Math.max(worn, ends) : worn
    for (let i = 0; i < last; i += 1) {
      const [a, b] = [beside[i], beside[i + 1]]
      const [here, next] = [wornAt(i), wornAt(i + 1)]
      m.patch([a[0], b[0], b[1], a[1]], color, undefined, undefined, [
        ...([1, 1, next, here] as const),
      ])
      m.patch([a[1], b[1], b[2], a[2]], color, undefined, undefined, [
        ...([here, next, 1, 1] as const),
      ])
    }
  })
