import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess } from "./building"
import { MOST_GLOW, type Look, type Mason, type Vec } from "./mason"
import { blot } from "./stains"

/*
 * Where the firs of the woods stand, how each has grown, and how it is drawn: a trunk, and
 * boughs about it in whorls, that hang down and end in three fingers. They are dark inside
 * and light at their tips, so that one tells each from the next, by night too.
 */

/** Which way it goes from the trunk, as an angle, how high up, how long it is, and how it hangs. */
export type Bough = Readonly<{
  way: number
  up: number
  long: number
  hangs: number
}>
export type Tree = Readonly<{
  x: number
  z: number
  tall: number
  /** How thick its trunk is at its foot, and how far its tip is from over that. */
  thick: number
  leans: readonly [x: number, z: number]
  color: number
  seed: number
  /** From the lowest up */
  boughs: readonly Bough[]
}>

/** From the dark side of green to the blue one, and now and then one that is dying. */
const greenOf = (seed: number) =>
  mess(seed + 3) > 0.94 ? 0x6a5a3c : mixed(0x2c5238, 0x234247, mess(seed + 9))

type Grown = Readonly<{
  tall: number
  /** Where its lowest boughs begin, and how long those are. */
  from: number
  wide: number
  whorls: number
  /** How many boughs there are in the lowest whorl. */
  many: number
  thick: number
}>
const grown = (
  { tall, from, wide, whorls, many, thick }: Grown,
  seed: number,
): Tree => {
  // Some are slim all the way up, and others wide at their foot.
  const slim = 0.75 + mess(seed + 40) * 0.5
  const boughs = Array.from({ length: whorls }, (_, whorl) => {
    // They get closer to each other towards the top.
    const share = 1 - (1 - whorl / whorls) ** 1.12
    const up = from + share * (tall - from - 0.35)
    const count = Math.max(5, many - Math.floor(whorl / 4))
    // The lowest get no light, and are short.
    const low = whorl === 0 ? 0.68 : whorl === 1 ? 0.9 : 1
    return Array.from({ length: count }, (_, i): Bough => {
      const own = seed + whorl * 17 + i * 5.3
      // Now and then one has broken off.
      const isStump = mess(own + 2) > 0.93
      return {
        way:
          ((i + (whorl % 2) * 0.5 + (mess(own) - 0.5) * 0.55) / count) *
            Math.PI *
            2 +
          Math.PI,
        up: up + (mess(own + 1) - 0.5) * 0.22,
        long:
          Math.max(0.27, wide * (1 - share) ** slim) *
          (0.76 + mess(own + 4) * 0.36) *
          (isStump ? 0.5 : low),
        hangs: 0.66 - share * 0.06 + mess(own + 6) * 0.16,
      }
    })
  }).flat()
  return {
    ...{ x: 0, z: 0, tall, thick, seed, boughs, color: greenOf(seed) },
    leans: [(mess(seed + 20) - 0.5) * 0.3, (mess(seed + 21) - 0.5) * 0.3],
  }
}

/** Tall and dark, and a bit crooked. */
export const pineOf = (seed: number): Tree =>
  grown(
    {
      tall: 6.2 + mess(seed) * 2.9,
      from: 1.95 + mess(seed + 30) * 0.6,
      wide: 1.2 + mess(seed + 31) * 0.24,
      ...{ whorls: 10, many: 8, thick: 0.17 + mess(seed + 32) * 0.05 },
    },
    seed,
  )

/** Those of a thicket, about its middle. */
export const thicketOf = (
  w: number,
  d: number,
  seed: number,
): readonly Tree[] =>
  Array.from({ length: Math.floor((w * d) / 5) }, (_, i) => ({
    ...grown(
      {
        tall: 4 + mess(seed + i + 5) * 3.4,
        from: 1.35,
        wide: 1.02 + mess(seed + i + 31) * 0.2,
        ...{ whorls: 6, many: 7, thick: 0.13 },
      },
      seed + i,
    ),
    x: (mess(seed + i) - 0.5) * (w - 1.6),
    z: (mess(seed + i + 700) - 0.5) * (d - 1.2),
  }))

const DARK = 0x0a1716
/** How far what is about the trunk frays: less than boughs do, so that one never sees it. */
export const WITHIN = 0.58
/** From the trunk to the edge */
const FRAYS = [0, 1, 1, 1] as const
/** Lit from above, and turned a bit to its side */
const up = (x: number, z: number): Vec => {
  const long = Math.hypot(x, 1, z)
  return [x / long, 1 / long, z / long]
}

const growBough = (
  { patch }: Pick<Mason, "patch">,
  { way, up: high, long, hangs }: Bough,
  tree: Tree,
  own: number,
) => {
  const share = high / tree.tall
  const [mx, mz] = [tree.leans[0] * share, tree.leans[1] * share]
  const [dx, dz] = [Math.sin(way), Math.cos(way)]
  // It falls, and lifts its tip again.
  const at = (far: number, side: number, lift = 0): Vec => [
    mx + dx * far * long + dz * side,
    high - hangs * long * (far - 0.22 * far * far) + lift,
    mz + dz * far * long - dx * side,
  ]
  const half = 0.13 + long * 0.33
  const uneven = (mess(own + 11) - 0.5) * 0.16
  const tip = mixed(
    tree.color,
    0x8fb49c,
    0.12 + share * 0.12 + mess(own) * 0.14,
  )
  const mid = mixed(tree.color, DARK, 0.42)
  const inner = mixed(tree.color, DARK, 0.76)
  const [root, end] = [at(0, 0, 0.05), at(1, 0)]
  const lies = (side: number) =>
    up(dx * 0.5 + dz * side * 0.55, dz * 0.5 - dx * side * 0.55)
  const [along, right, left] = [lies(0), lies(1), lies(-1)]
  patch(
    [root, end, at(0.66, half * 0.42, -0.05), at(0.74 + uneven, half, -0.1)],
    [inner, tip, mid, tip],
    [along, along, right, right],
    undefined,
    FRAYS,
  )
  patch(
    [root, at(0.74 - uneven, -half, -0.1), at(0.66, -half * 0.42, -0.05), end],
    [inner, tip, mid, tip],
    [along, left, left, along],
    undefined,
    FRAYS,
  )
}

/** What has fallen off it: needles in a ring that ends in the moss, and cones. */
const litter = (m: Mason, { seed }: Tree) => {
  const wide = 0.8 + mess(seed + 1) * 0.35
  const color = mixed(0x6a4a2e, 0x4a3626, mess(seed))
  blot(m, [0, 0.014, 0], [wide, wide], color, {
    ...{ seed, whole: 0.5, worn: [0.05, 1], sides: 9 },
  })
  const on = (way: number, far: number) =>
    [Math.sin(way) * far, Math.cos(way) * far] as const
  m.with({ layer: "plain", gloss: 0 }, () => {
    for (let i = 0; i < 3; i += 1) {
      const [x, z] = on(mess(seed + i + 50) * 7, 0.45 + mess(seed + i))
      m.at({ x, z, turn: mess(seed + i + 9) * 4 }, () =>
        m.patch(
          [
            [-0.08, 0.02, 0.035],
            [0.07, 0.02, 0.03],
            [0.07, 0.024, -0.03],
            [-0.08, 0.024, -0.035],
          ],
          [0x7a5434, 0xa87a4c, 0x8a6240, 0x5a3c28],
        ),
      )
    }
  })
}

/** Puts a tree where it stands. It is as glossy as where it is made: see `Look`. */
export const growTree = (m: Mason, tree: Tree) =>
  m.at({ x: tree.x, z: tree.z }, () => {
    const { tall, thick, leans, seed, boughs } = tree
    const [lowest] = boughs
    m.with({ layer: "bark", gloss: 0 }, () => {
      // Up to where one no longer sees it
      const high = Math.min(tall * 0.5, lowest.up + 1)
      m.lathe(
        [0, 0, 0],
        [
          [thick * 1.5, 0],
          [thick * 1.02, 0.22],
          [thick * 0.3, high + 0.7],
        ],
        (row) => (row === 0 ? 0x4a3a30 : 0x6a5344),
        7,
      )
      for (let i = 0; i < 4; i += 1)
        m.at({ turn: i + mess(seed + i + 60) * 0.7 }, () => {
          const long = thick * (2 + mess(seed + i + 70) * 0.7)
          const [top, side]: [Vec, number] = [[0, 0.2, thick], thick * 0.42]
          m.flap([-side, 0, thick * 0.9], [0, 0.012, long], top, 0x57443a)
          m.flap([0, 0.012, long], [side, 0, thick * 0.9], top, 0x4c3b32)
        })
    })
    litter(m, tree)
    m.with({ layer: "needles" }, () => {
      // Within, it is too dense to look through. Where it opens before somebody, that goes first.
      m.with({ glow: WITHIN * MOST_GLOW }, () =>
        m.lathe(
          [leans[0] * 0.3, lowest.up - 0.3, leans[1] * 0.3],
          [
            [lowest.long * 0.42, 0],
            [lowest.long * 0.22, (tall - lowest.up) * 0.5],
            [0, (tall - lowest.up) * 0.94],
          ],
          mixed(tree.color, DARK, 0.72),
          6,
        ),
      )
      boughs.forEach((bough, i) => growBough(m, bough, tree, seed + i * 3.1))
      const [x, z] = leans
      // What its boughs grow from, which one sees where they are opened
      const top = tall - 0.4
      const neck = Math.max(lowest.up, top - 1)
      const share = (neck - lowest.up) / (top - lowest.up)
      const bend: Vec = [x * share, neck, z * share]
      m.rod([[0, lowest.up, 0], bend], 0.035, DARK, 3)
      // Its tip, which goes up straight, and what holds it. They go before the stem below them.
      m.with({ glow: 0.4 * MOST_GLOW }, () => {
        m.rod([bend, [x, top, z]], 0.035, DARK, 3)
        m.lathe(
          [x, tall - 0.55, z],
          [
            [0.13, 0],
            [0, 0.6],
          ],
          mixed(tree.color, 0x8fb49c, 0.26),
          4,
        )
      })
    })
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

/** So much of what the moon shows of a tree stays where nobody looks. */
export const MOONLIT = 0.27

/** Puts all trees of a wood where they stand, a few at a time. */
export const growWood = function* (m: Mason, wood: TownThing, look: Look) {
  for (const [i, tree] of treesOf(wood).entries()) {
    m.with(look, () => growTree(m, tree))
    if (i % 5 === 4) yield
  }
  yield
}
