import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess } from "./building"

/* Where the firs of the woods stand, and how each is grown: for who draws them, and the moon on them. */

/** Of one row of branches: where it begins, how wide it is there, and up to where it goes. */
export type Row = Readonly<{
  up: number
  wide: number
  tall: number
  lean: number
  color: number
}>
export type Tree = Readonly<{ x: number; z: number; rows: readonly Row[] }>

const greenOf = (seed: number) => mixed(0x2f5a48, 0x1f3a44, mess(seed + 9))

/** Tall and dark, and a bit crooked. */
export const pineOf = (seed: number): Tree => {
  const tall = 4 + mess(seed) * 2.4
  const rows = Array.from({ length: 4 }, (_, by) => ({
    up: 0.75 + (by * tall) / 5,
    wide: (1.35 - by * 0.27) * (0.85 + mess(seed + by) * 0.3),
    tall: tall * 0.33,
    lean: (mess(seed + by + 20) - 0.5) * 0.14,
    color: mixed(greenOf(seed), 0x4a7a5c, by * 0.14),
  }))
  return { x: 0, z: 0, rows }
}

/** Those of a thicket, about its middle. */
export const thicketOf = (
  w: number,
  d: number,
  seed: number,
): readonly Tree[] =>
  Array.from({ length: Math.floor((w * d) / 5) }, (_, i) => {
    const tall = 2.6 + mess(seed + i + 5) * 2.4
    return {
      x: (mess(seed + i) - 0.5) * (w - 1.6),
      z: (mess(seed + i + 700) - 0.5) * (d - 1.2),
      rows: Array.from({ length: 3 }, (_, by) => ({
        up: 0.4 + (by * tall) / 3.4,
        wide: 1.02 - by * 0.26,
        tall: tall / 2.2,
        lean: 0,
        color: mixed(greenOf(seed + i), 0x4a7a5c, by * 0.18),
      })),
    }
  })

export const seedOf = ({ x, y }: Pick<TownThing, "x" | "y">) =>
  Math.round(x * 13 + y * 7.7)

/** All trees of a thing, where they are in the town. */
export const treesOf = (thing: TownThing): readonly Tree[] => {
  const { kind, x, y, width, depth } = thing
  const seed = seedOf(thing)
  const all =
    kind === "pine"
      ? [pineOf(seed)]
      : kind === "woods"
        ? thicketOf(width, depth, seed)
        : []
  return all.map((tree) => ({
    ...tree,
    ...{ x: x + width / 2 + tree.x, z: y + depth / 2 + tree.z },
  }))
}
