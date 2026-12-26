import type { BufferGeometry } from "three"
import {
  ARM,
  bodice,
  cuff,
  hand,
  LEG,
  limbs,
  lump,
  onCut,
  piece,
  shade,
  shoes,
  sleeve,
  trouserLegs,
  withBody,
  withCoat,
  withHead,
  type Cut,
} from "@/src/shared/render/bodies"
import { lerp } from "@/src/shared/render/easing"
import { brows, makeHead, wisps, type Head } from "@/src/shared/render/heads"
import {
  cover,
  join,
  rod,
  spindle,
  type Corner3,
} from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * The shapes of the children, who are people made small.
 */

/** Round in the middle. */
const TUMMY: Cut = [
  [0, 0.3],
  [0.12, 0.3],
  [0.142, 0.33],
  [0.146, 0.42],
  [0.134, 0.52],
  [0.118, 0.62],
  [0.098, 0.69],
  [0.066, 0.735],
  [0.036, 0.76],
  [0.032, 0.8],
]
/** To the knees, and wide at its hem. */
const FLARED: Cut = [
  [0, 0.225],
  [0.2, 0.215],
  [0.215, 0.23],
  [0.176, 0.36],
  [0.14, 0.5],
  [0.118, 0.62],
  [0.09, 0.7],
  [0.06, 0.74],
  [0.036, 0.77],
  [0.032, 0.8],
]

type Look = Readonly<{
  skin: number
  hair: number
  /** What is on their head. */
  top: (head: Head, hair: number) => BufferGeometry[]
  wears: "jumper" | "raincoat" | "dress"
  cloth: number
  trousers: number
  shoes: number
  /** The colour of the one on their back. */
  backpack?: number
  /** The colour of the stripes round their pajamas. */
  stripes?: number
}>

/** Hair all over the back and the top, down to the ears. */
const mop = ({ on }: Head, hair: number) => {
  const [, top] = on([0, 1, 0])
  const [, , back] = on([0, 0, -1])
  return [
    lump([0, top - 0.185, back + 0.275], [0.372, 0.225, 0.315], hair, {
      ...{ sides: 16, rings: 10 },
    }),
  ]
}
/** Cut straight over the brow. */
const fringe = ({ on }: Head, hair: number) =>
  [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((x, i) =>
    rod(
      [
        on([0.6 * x, 1, -0.1], 0.004),
        on([0.9 * x, 0.95, 0.35], 0.014),
        on([x, 0.72, 0.62], 0.008),
      ],
      ...([0.046, i % 2 ? shade(hair, 1.1) : hair, 7] as const),
    ),
  )
const pigtails = (head: Head, hair: number) => [
  ...mop(head, hair),
  ...fringe(head, hair),
  ...SIDES.flatMap((side) => {
    const sign = signOf(side)
    const [x, y, z] = head.on([sign, 0.35, -0.25], 0.05)
    return [
      lump([x, y, z], [0.045, 0.045, 0.045], 0xe0483e),
      lump([x + sign * 0.06, y - 0.08, z], [0.072, 0.125, 0.072], hair, {
        ...{ tilt: sign * 0.45, sides: 10, rings: 8 },
      }),
    ]
  }),
]
const curls = (head: Head, hair: number) => [
  ...mop(head, hair),
  ...[-0.8, -0.45, -0.1, 0.25, 0.6, 0.85].map((x, i) =>
    lump(
      head.on([x, 1 - 0.4 * Math.abs(x), 0.32], 0.01),
      [0.084, 0.074, 0.08],
      i % 2 ? shade(hair, 1.14) : hair,
    ),
  ),
]
const spikes = (head: Head, hair: number) => [
  ...mop(head, hair),
  ...wisps(
    head,
    [
      [[-0.55, 0.85, 0.3], -0.08, 0.13],
      [[-0.3, 1, 0.3], -0.05, 0.16],
      [[0, 1, 0.35], 0.02, 0.17],
      [[0.3, 1, 0.3], 0.06, 0.16],
      [[0.55, 0.85, 0.3], 0.09, 0.13],
    ],
    hair,
  ),
]
/** A knitted hat with a bobble. */
const bobbleHat =
  (wool: number) =>
  (head: Head, hair: number): BufferGeometry[] => {
    const [x, y, z] = head.on([0, 1, -0.1])
    return [
      ...fringe(head, hair),
      spindle(
        { x: 0, z: 0 },
        [
          [0.3, -0.16],
          [0.352, -0.15],
          [0.35, -0.07],
          [0.318, -0.06],
          [0.26, 0.03],
          [0.15, 0.088],
          [0, 0.1],
        ],
        ...([wool, 20] as const),
      ).translate(x, y - 0.03, z),
      lump([x, y + 0.105, z], [0.075, 0.07, 0.075], 0xf6efe0),
    ]
  }
/** The hood of a raincoat, up, with its peak over the brow. */
const hood =
  (coat: number) =>
  ({ on }: Head, hair: number): BufferGeometry[] => {
    const [, top] = on([0, 1, 0])
    const [, , back] = on([0, 0, -1])
    const rim: readonly Corner3[] = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map(
      (x) => on([x, 0.95 - 0.75 * x * x, 0.42 - 0.12 * Math.abs(x)], 0.03),
    )
    return [
      ...[-0.3, 0, 0.3].map((x) =>
        rod(
          [on([x, 1, 0.3], 0.004), on([1.2 * x, 0.68, 0.64], 0.006)],
          ...([0.045, hair, 6] as const),
        ),
      ),
      cover(
        lump([0, top - 0.24, back + 0.26], [0.412, 0.31, 0.335], coat, {
          ...{ sides: 18, rings: 12 },
        }),
        ...(["plain", 0.6] as const),
      ),
      cover(rod(rim, 0.034, shade(coat, 0.85), 10), "plain", 0.6),
    ]
  }

export const LOOKS: readonly Look[] = [
  {
    ...{ skin: 0xf2bd98, hair: 0x7a4a2c, top: hood(0xf2c230) },
    ...{ wears: "raincoat", cloth: 0xf2c230, trousers: 0x3f5f8a },
    shoes: 0xd8463a,
  },
  {
    ...{ skin: 0x8d5a3c, hair: 0x2b1d1a, top: pigtails, wears: "dress" },
    ...{ cloth: 0xe2574c, trousers: 0xf3e6cf, shoes: 0x3f7fb0 },
    backpack: 0x4fae9a,
  },
  {
    ...{ skin: 0xf4c9a8, hair: 0xc8622c, top: curls, wears: "jumper" },
    ...{ cloth: 0x4c9a5b, trousers: 0x4a5d86, shoes: 0xf0ead8 },
  },
  {
    ...{ skin: 0xc98a5e, hair: 0x33231f, top: spikes, wears: "jumper" },
    ...{ cloth: 0xf08a35, trousers: 0x5a4a78, shoes: 0x4fae9a },
    backpack: 0x3f6fc0,
  },
  {
    ...{ skin: 0xf0b9a0, hair: 0xe4bc5c, top: bobbleHat(0x8a5bb0) },
    ...{ wears: "jumper", cloth: 0x59b3c9, trousers: 0x7a4a3a },
    shoes: 0xe2574c,
  },
  {
    ...{ skin: 0x6b4430, hair: 0x231917, top: hood(0x3f8fd0) },
    ...{ wears: "raincoat", cloth: 0x3f8fd0, trousers: 0x3a3a48 },
    shoes: 0xf2c230,
  },
  {
    ...{ skin: 0xe0a87c, hair: 0x40281f, wears: "dress", cloth: 0xa56cc4 },
    top: (head, hair) => [...mop(head, hair), ...fringe(head, hair)],
    ...{ trousers: 0x5fae6a, shoes: 0xe58ab0 },
  },
]

/** The one who runs off from bedtime, in striped pajamas, and with muddy feet. */
export const TODDLER: Look = {
  ...{ skin: 0xf2bd98, hair: 0xd9964a, top: curls, wears: "jumper" },
  ...{ cloth: 0xf3ead6, trousers: 0xf3ead6, stripes: 0x3f7fc4 },
  shoes: 0x5a3a22,
}

/** Bands round the chest, the arms and the legs. */
const stripesOf = (color: number) => ({
  body: [0.36, 0.44, 0.52, 0.6, 0.67].map((height) =>
    piece(
      TUMMY,
      [18, 1],
      (u, v) => [(2 * u - 1) * Math.PI, lerp(height, height + 0.035, v)],
      ...([0.006, color] as const),
    ),
  ),
  /** Round an arm or a leg, at these heights. */
  round: (x: number, wide: number, heights: readonly number[]) =>
    heights.map((height) =>
      spindle(
        { x, z: 0 },
        [
          [wide * 0.9, height],
          [wide, height + 0.003],
          [wide, height + 0.027],
          [wide * 0.9, height + 0.03],
        ],
        ...([color, 10] as const),
      ),
    ),
})

const backpackOf = (color: number) => {
  const strap = shade(color, 0.7)
  return [
    lump([0, 0.55, -0.17], [0.125, 0.155, 0.085], color, {
      ...{ sides: 12, rings: 9 },
    }),
    lump([0, 0.49, -0.235], [0.078, 0.07, 0.04], shade(color, 1.25), {
      ...{ sides: 10, rings: 7 },
    }),
    ...SIDES.map((side) => {
      const round = signOf(side) * 0.55
      return rod(
        [
          onCut(TUMMY, round * 3.2, 0.7, 0.012),
          onCut(TUMMY, round * 1.1, 0.68, 0.014),
          onCut(TUMMY, round, 0.56, 0.012),
          onCut(TUMMY, round * 2.4, 0.42, 0.012),
        ],
        ...([0.016, strap, 10] as const),
      )
    }),
  ]
}

export const makeChild = (look: Look) => {
  const { skin, hair, cloth, wears, trousers, backpack } = look
  const stripes =
    look.stripes === undefined ? undefined : stripesOf(look.stripes)
  const head = makeHead({
    ...{ skin, size: [0.365, 0.325, 0.325], pear: 0.1 },
    lumps: [
      // Cheeks
      [1, -0.45, 0.5, 0.06, 0.05],
      [-1, -0.45, 0.5, 0.06, 0.05],
      [0, 0.2, -1, 0.05, 0.1],
    ],
    ...{ eye: 0.168, pupil: 0.27 },
    mouth: { wide: 0.165, open: 0.17, hang: 0.02 },
    // A gap, as they lose them
    teeth: [[-0.045, 0.056, 0.05, 0.03]],
  })
  const isCoat = wears === "raincoat"
  const cut = wears === "jumper" ? TUMMY : FLARED
  const gloss = isCoat ? 0.7 : 0
  const put = wears === "jumper" ? withBody : withCoat
  return join([
    ...put([
      cover(bodice(cut, cloth), "plain", gloss),
      piece(
        cut,
        [18, 1],
        (u, v) => [
          (2 * u - 1) * Math.PI,
          wears === "jumper" ? lerp(0.46, 0.54, v) : lerp(0.23, 0.265, v),
        ],
        ...([0.005, shade(cloth, isCoat ? 0.8 : 1.35)] as const),
      ),
    ]),
    ...withBody(stripes?.body ?? []),
    ...withBody(backpack === undefined ? [] : backpackOf(backpack)),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.05, cloth),
      cuff(x, 0.053, look.stripes ?? shade(cloth, 0.8)),
      ...(stripes?.round(x, 0.053, [ARM.bends - 0.06, ARM.bends + 0.03]) ?? []),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(trousers, 0.05),
    ...(stripes
      ? limbs(LEG, (x) => stripes.round(x, 0.053, [0.09, 0.17, 0.25]))
      : []),
    ...shoes(look.shoes, isCoat ? 0.9 : 0.3, 1.12),
    ...withHead([
      ...head.shapes,
      ...brows(
        head,
        [
          [
            [0.08, 0.232],
            [0.14, 0.25],
            [0.2, 0.232],
          ],
        ],
        ...([0.011, shade(hair, 0.8)] as const),
      ),
      ...look.top(head, hair),
    ]),
  ])
}
