import type { BufferGeometry } from "three"
import { FILLINGS } from "@/src/sim/recipes"
import type { Filling } from "@/src/sim/state"
import {
  ball,
  block,
  glazed,
  join,
  polished,
  spindle,
  type Spot,
} from "@/src/shared/render/shapes"
import { TOAST } from "./toast"

/*
 * Sandwiches, and what there is to put in them: a bowl each of ham, cheese and tomato. On the
 * tray a sandwich lies open, with its other slice behind, so that one sees from above what is
 * in it: pink rolls of ham at one end, yellow cheese in the middle, red tomato at the other.
 */

export const FILLING_COLORS = {
  ham: { is: 0xf08a94, dark: 0xc9505f },
  cheese: { is: 0xffcf3a, dark: 0xd99a1a },
  tomato: { is: 0xd8281e, dark: 0xff8a6a },
} as const satisfies Record<Filling, Readonly<{ is: number; dark: number }>>

/** A roll of ham that lies along z, with a lighter end. */
const roll = ({ x, z }: Spot, up: number, long: number, thick: number) => [
  block(
    { x: x - thick / 2, z: z - long / 2, width: thick, depth: long },
    ...([up, 0.85 * thick, FILLING_COLORS.ham.is, 0.4 * thick] as const),
  ),
  block(
    {
      x: x - 0.2 * thick,
      z: z + long / 2 - 0.004,
      width: 0.4 * thick,
      depth: 0.01,
    },
    ...([up + 0.25 * thick, 0.35 * thick, FILLING_COLORS.ham.dark, 0] as const),
  ),
]

/** A slice of tomato, with its lighter seeds. */
const tomatoSlice = (spot: Spot, up: number, radius: number) => [
  polished(
    spindle(
      spot,
      [
        [radius, up],
        [radius, up + 0.018],
        [0, up + 0.018],
      ],
      ...([FILLING_COLORS.tomato.is, 16] as const),
    ),
  ),
  ...[0, 1, 2].map((i) => {
    const turn = (2 * Math.PI * i) / 3 + 0.5
    const x = spot.x + 0.5 * radius * Math.cos(turn)
    const z = spot.z + 0.5 * radius * Math.sin(turn)
    return ball(
      { x, z },
      ...([
        up + 0.017,
        0.24 * radius,
        FILLING_COLORS.tomato.dark,
        0.4,
      ] as const),
    )
  }),
]

/** What is heaped in each bowl, up from its rim. */
const HEAPS: Readonly<Record<Filling, (up: number) => BufferGeometry[]>> = {
  ham: (up) => [
    ...[-0.12, 0, 0.12].flatMap((x) => roll({ x, z: 0 }, up - 0.03, 0.3, 0.12)),
    ...[-0.06, 0.06].flatMap((x) =>
      roll({ x, z: 0.01 }, up + 0.06, 0.28, 0.12),
    ),
  ],
  cheese: (up) =>
    [0, 1, 2, 3].flatMap((i) => {
      const [x, z] = [0.03 * Math.cos(1.9 * i) - 0.13, 0.03 * Math.sin(1.9 * i)]
      const { is, dark } = FILLING_COLORS.cheese
      return [
        block(
          { x, z: z - 0.13, width: 0.26, depth: 0.26 },
          ...([up - 0.03 + 0.04 * i, 0.036, is, 0.006] as const),
        ),
        // Its holes
        ...[
          [0.08, -0.05],
          [0.18, 0.05],
        ].map(([right, front]) =>
          ball(
            { x: x + right, z: z + front },
            ...([up + 0.005 + 0.04 * i, 0.026, dark, 0.15] as const),
          ),
        ),
      ]
    }),
  tomato: (up) =>
    [
      [-0.1, -0.07],
      [0.1, -0.07],
      [0, 0.1],
    ]
      .map(([x, z]) =>
        polished(ball({ x, z }, up + 0.02, 0.105, FILLING_COLORS.tomato.is)),
      )
      .concat(
        [
          [-0.1, -0.07],
          [0.1, -0.07],
          [0, 0.1],
        ].map(([x, z]) => ball({ x, z }, up + 0.118, 0.035, 0x3f8a2e, 0.35)),
      ),
}

/** A bowl of it, from the middle of its underside. */
export const bowlOf = (filling: Filling): BufferGeometry =>
  join([
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          [0.13, 0],
          [0.25, 0.1],
          [0.265, 0.14],
          [0.245, 0.14],
          [0.2, 0.09],
          [0, 0.07],
        ],
        ...([0xf2ead8, 24] as const),
      ),
    ),
    ...HEAPS[filling](0.12),
  ])

const BREAD = { wide: 0.29, deep: 0.17, thick: 0.034 }

/** Bread around the middle of its underside: one slice, and another that leans behind it. */
export const breadShape = (): BufferGeometry => {
  const { wide, deep, thick } = BREAD
  const one = (z: number) => [
    block(
      { x: -wide / 2, z: z - deep / 2, width: wide, depth: deep },
      ...([0, thick, 0x9a5a22, 0.014] as const),
    ),
    block(
      {
        x: 0.014 - wide / 2,
        z: z + 0.014 - deep / 2,
        width: wide - 0.028,
        depth: deep - 0.028,
      },
      ...([thick - 0.004, 0.008, TOAST.raw, 0.002] as const),
    ),
  ]
  const lid = join(one(0)).rotateX(0.62).translate(0, 0.085, -0.135)
  return join([...one(0.04), lid])
}

/** One thing on the lower slice, with a place of its own there. */
export const fillingShape = (filling: Filling): BufferGeometry => {
  const { wide, thick } = BREAD
  const x = (FILLINGS.indexOf(filling) - 1) * 0.3 * wide
  const spot = { x, z: 0.045 }
  if (filling === "ham")
    return join(
      [-0.024, 0.024].flatMap((off) =>
        roll({ x: x + off, z: spot.z }, thick, 0.17, 0.05),
      ),
    )
  if (filling === "tomato")
    return join(
      [-0.036, 0.04].flatMap((off, i) =>
        tomatoSlice({ x, z: spot.z + off }, thick + 0.012 * i + 0.004, 0.05),
      ),
    )
  const { is, dark } = FILLING_COLORS.cheese
  return join([
    block(
      { x: x - 0.045, z: spot.z - 0.095, width: 0.09, depth: 0.19 },
      ...([thick, 0.026, is, 0.004] as const),
    ),
    ...[-0.045, 0.035].map((off, i) =>
      ball(
        { x: x + 0.02 - 0.03 * i, z: spot.z + off },
        ...([thick + 0.026, 0.014, dark, 0.15] as const),
      ),
    ),
  ])
}
