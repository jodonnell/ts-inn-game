import type { BufferGeometry } from "three"
import type { Glass } from "@/src/sim/state"
import {
  BRASS,
  block,
  glazed,
  join,
  polished,
  rod,
  spindle,
} from "@/src/shared/render/shapes"

/*
 * The glasses of the bar, each of the shape that goes with its drink: they are to be told
 * from each other at a glance, so they are larger than life. All stand on their foot, around
 * the middle of it.
 */

export type GlassLook = "whiskey" | "beer" | "half beer" | "cocktail" | "empty"
export const GLASS_LOOKS: readonly GlassLook[] = [
  ...(["whiskey", "beer", "half beer", "cocktail", "empty"] as const),
]

export const lookOf = ({ drink, half }: Pick<Glass, "drink" | "half">) =>
  drink === undefined
    ? "empty"
    : drink === "beer" && half
      ? "half beer"
      : (drink satisfies GlassLook)

const CLEAR = 0xd5e6e6
const AMBER = 0xb85c12
const BEER = 0xeba01f
const FOAM = 0xfff6e0
const PINK = 0xe8486a

/** How much beer goes into a mug: from its bottom, so high. */
export const IN_MUG = { from: 0.03, high: 0.17, radius: 0.066 }

/** Beer of the full height, which is made lower for a glass that isn't full. */
export const beerInMug = (): BufferGeometry[] => {
  const { high, radius } = IN_MUG
  return [
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          [0, 0],
          [radius, 0],
          [radius, high],
          [0, high],
        ],
        ...([BEER, 14] as const),
      ),
    ),
  ]
}

const foamAt = (up: number): BufferGeometry =>
  spindle(
    { x: 0, z: 0 },
    [
      [0, up],
      [0.066, up],
      [0.082, up + 0.03],
      [0.06, up + 0.06],
      [0, up + 0.065],
    ],
    ...([FOAM, 12] as const),
  )

/** The foot, the rim and the handle of a mug: one sees through what is between them. */
export const mug = (): BufferGeometry[] => [
  glazed(
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0],
        [0.078, 0],
        [0.078, 0.03],
        [0, 0.03],
      ],
      ...([CLEAR, 14] as const),
    ),
  ),
  glazed(
    spindle(
      { x: 0, z: 0 },
      [
        [0.07, 0.2],
        [0.08, 0.2],
        [0.08, 0.215],
        [0.07, 0.215],
      ],
      ...([CLEAR, 14] as const),
    ),
  ),
  glazed(
    rod(
      [
        [0.07, 0.17, 0],
        [0.125, 0.16, 0],
        [0.125, 0.07, 0],
        [0.07, 0.06, 0],
      ],
      ...([0.013, CLEAR] as const),
    ),
  ),
]

const beer = (share: number) => [
  ...mug(),
  ...beerInMug().map((shape) =>
    shape.scale(1, share, 1).translate(0, IN_MUG.from, 0),
  ),
  foamAt(IN_MUG.from + share * IN_MUG.high),
]

const tumbler = (drink: number | null) => [
  glazed(
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0],
        [0.07, 0],
        [0.074, 0.025],
        [0, 0.025],
      ],
      ...([CLEAR, 10] as const),
    ),
  ),
  // Its wall, seen from within as well
  glazed(
    spindle(
      { x: 0, z: 0 },
      [
        [0.074, 0.02],
        [0.082, 0.14],
        [0.072, 0.14],
        [0.064, 0.03],
      ],
      ...([CLEAR, 10] as const),
    ),
  ),
  ...(drink === null
    ? []
    : [
        glazed(
          spindle(
            { x: 0, z: 0 },
            [
              [0.079, 0.026],
              [0.083, 0.1],
              [0, 0.1],
            ],
            ...([drink, 10] as const),
          ),
        ),
        // And a piece of ice
        glazed(
          block(
            { x: -0.03, z: -0.035, width: 0.055, depth: 0.055 },
            ...([0.085, 0.05, 0xf2fbff, 0.008] as const),
          ).rotateY(0.5),
        ),
      ]),
]

const cocktail = () => [
  glazed(
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0],
        [0.065, 0],
        [0.06, 0.012],
        [0.012, 0.02],
        [0.01, 0.11],
        [0.04, 0.14],
      ],
      ...([CLEAR, 14] as const),
    ),
  ),
  glazed(
    spindle(
      { x: 0, z: 0 },
      [
        [0.02, 0.125],
        [0.1, 0.215],
        [0, 0.215],
      ],
      ...([PINK, 16] as const),
    ),
  ),
  // An olive on a stick
  polished(
    rod(
      [
        [-0.05, 0.2, 0.01],
        [0.09, 0.3, 0.01],
      ],
      ...([0.007, BRASS] as const),
    ),
  ),
  glazed(
    spindle(
      { x: 0.03, z: 0.01 },
      [
        [0, 0.23],
        [0.026, 0.25],
        [0.026, 0.265],
        [0, 0.285],
      ],
      ...([0x7fae3a, 8] as const),
    ),
  ),
]

export const glassShape = (look: GlassLook): BufferGeometry => {
  if (look === "whiskey") return join(tumbler(AMBER))
  if (look === "beer") return join(beer(1))
  if (look === "half beer") return join(beer(0.45))
  if (look === "cocktail") return join(cocktail())
  return join(tumbler(null))
}
