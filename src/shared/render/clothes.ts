import {
  ARM,
  bodice,
  cuff,
  hand,
  limbs,
  lump,
  neckline,
  onCut,
  piece,
  shade,
  shoes,
  sleeve,
  SUIT,
  trouserLegs,
  withBody,
  withCoat,
  type Cut,
} from "./bodies"
import { lerp } from "./easing"
import { cover, polished, spindle } from "./shapes"
import { SIDES, signOf } from "./stance"

/*
 * What people wear, and what more than one of them has in their face.
 */

export const GLOVE = 0xf3e6d6
export const LEGS = 0x45434c
export const SHOE = 0x2d292d
export const GOLD = 0xe0a52c
/** Of the bow ties of a magician and his mouse, for one to see whose he is. */
export const STAGE_RED = 0xd8283c

/** The flap over a pocket, so far round to their left and so high. */
export const pocket = (cut: Cut, round: number, top: number, color: number) =>
  piece(
    cut,
    [2, 1],
    (u, v) => [round + (u - 0.5) * 0.6, lerp(top - 0.032, top, v)],
    0.008,
    color,
  )

/** Buttons of brass down the front, at these heights. */
export const buttons = (cut: Cut, heights: readonly number[], round = 0) =>
  heights.map((y) =>
    polished(
      lump(onCut(cut, round, y, 0.004), [0.017, 0.017, 0.012], GOLD, {
        ...{ turn: round, sides: 8, rings: 6 },
      }),
    ),
  )

export const bowTie = (color: number) => [
  ...SIDES.map((side) =>
    lump([signOf(side) * 0.038, 0.738, 0.082], [0.036, 0.028, 0.018], color, {
      ...{ tilt: signOf(side) * 0.25, sides: 8, rings: 6 },
    }),
  ),
  lump([0, 0.738, 0.09], [0.015, 0.018, 0.015], shade(color, 0.75), {
    ...{ sides: 7, rings: 5 },
  }),
]

/** One soft stroke over each eye, raised in the middle of the face or not. */
export const softBrow = (lift: number, inner: number) =>
  [
    [
      [0.06, lift + inner],
      [0.1, lift + 0.6 * inner + 0.016],
      [0.145, lift + 0.018],
      [0.19, lift - 0.008],
    ],
  ] as const

/** Hairs that stick up from a brow drawn down towards the nose. */
export const scratchyBrow = [-0.5, -0.25, 0, 0.25, 0.5].map((by, i) => {
  const wild = [0.02, -0.012, 0.016, -0.02, 0.01][i]
  return [
    [0.032 + 0.03 * Math.abs(by), 0.128 + 0.034 * by],
    [0.1, 0.168 + 0.036 * by + 0.3 * wild],
    [0.17, 0.194 + 0.04 * by + 0.6 * wild],
    [0.25 + wild, 0.206 + 0.05 * by + wild],
  ] as const
})

/** The colours of the manager's jacket. */
export const MANAGER_SUIT = { cloth: 0xb2403a, lapel: 0x93312d, tie: GOLD }

/** Wide at its hem, like a bell. */
export const COAT: Cut = [
  [0, 0.17],
  [0.175, 0.15],
  [0.192, 0.162],
  [0.176, 0.26],
  [0.146, 0.4],
  [0.12, 0.54],
  [0.104, 0.66],
  [0.074, 0.735],
  [0.05, 0.77],
  [0.046, 0.8],
]

/** Pyjamas and socks of one cloth, buttoned down the front. */
export const pyjamas = (cloth: number, skin: number) => {
  const trim = shade(cloth, 1.3)
  return [
    ...withBody([
      bodice(SUIT, cloth),
      neckline(SUIT, 0.64, 0.75, 0.5, 0.005, trim),
      ...[0.59, 0.5, 0.41].map((y) =>
        lump(onCut(SUIT, 0, y, 0.003), [0.014, 0.014, 0.01], trim, {
          ...{ sides: 7, rings: 5 },
        }),
      ),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.042, cloth),
      cuff(x, 0.045, trim),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(cloth, 0.043),
    ...shoes(trim, 0, 0.92),
  ]
}

/** A dressing gown to under the knees over pyjamas, done up like a uniform, and slippers. */
export const dressingGown =
  (cloth: number, night: number) => (skin: number) => {
    const [trim, dark] = [shade(cloth, 1.45), shade(cloth, 0.65)]
    return [
      ...withCoat([
        bodice(COAT, cloth),
        // The edge it is done up along, and its hem
        piece(
          COAT,
          [1, 5],
          (u, v) => [lerp(-0.06, 0.14, u), lerp(0.17, 0.7, v)],
          ...([0.007, trim] as const),
        ),
        piece(
          COAT,
          [18, 1],
          (u, v) => [(2 * u - 1) * Math.PI, lerp(0.165, 0.19, v)],
          ...([0.006, trim] as const),
        ),
        // Its belt, with a knot
        piece(
          COAT,
          [18, 1],
          (u, v) => [(2 * u - 1) * Math.PI, lerp(0.455, 0.495, v)],
          ...([0.014, dark] as const),
        ),
        lump(onCut(COAT, 0.1, 0.475, 0.02), [0.026, 0.026, 0.018], dark, {
          ...{ sides: 8, rings: 6 },
        }),
        neckline(COAT, 0.64, 0.76, 0.5, 0.008, trim),
        neckline(COAT, 0.69, 0.77, 0.3, 0.011, night),
        ...buttons(COAT, [0.56, 0.62], 0.04),
        pocket(COAT, 0.75, 0.62, trim),
      ]),
      ...limbs(ARM, (x, sign) => [
        sleeve(x, 0.044, cloth),
        cuff(x, 0.049, trim, 0.03),
        ...hand(x, sign, skin),
      ]),
      ...trouserLegs(night, 0.04),
      ...shoes(dark, 0.2, 0.96),
    ]
  }

/** A jumper or jacket over a shirt, trousers and shoes. */
export const plainClothes =
  (top: number, trousers: number, collar: number) => (skin: number) => [
    ...withBody([
      bodice(SUIT, top),
      neckline(SUIT, 0.6, 0.75, 0.62, 0.005, collar),
      neckline(SUIT, 0.69, 0.76, 0.3, 0.008, skin),
      // Its hem, knitted closer
      spindle(
        { x: 0, z: 0 },
        [
          [0.113, 0.325],
          [0.118, 0.34],
          [0.113, 0.37],
        ],
        ...([shade(top, 0.75), 18] as const),
      ).scale(1, 1, 0.86),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.04, top),
      cuff(x, 0.044, shade(top, 0.75)),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(trousers),
    ...shoes(0x4a2f26, 0.6),
  ]

/** A coat to the knees with its collar up, buttoned, over trousers. */
export const longCoat =
  (cloth: number, trousers: number, feet: number) => (skin: number) => [
    ...withCoat([
      bodice(COAT, cloth),
      ...SIDES.map((side) =>
        pocket(COAT, signOf(side) * 0.8, 0.4, shade(cloth, 0.75)),
      ),
      neckline(COAT, 0.62, 0.75, 0.45, 0.006, shade(cloth, 0.75)),
      ...buttons(COAT, [0.3, 0.42, 0.54], 0.05),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.042, cloth),
      cuff(x, 0.047, shade(cloth, 0.75), 0.02),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(trousers),
    ...shoes(feet, 0.6),
  ]

/** Wide from its waist down, to over the knees. */
export const DRESS: Cut = [
  [0, 0.245],
  [0.178, 0.235],
  [0.186, 0.25],
  [0.15, 0.36],
  [0.112, 0.48],
  [0.084, 0.6],
  [0.074, 0.69],
  [0.05, 0.735],
  [0.034, 0.755],
]

/** A dress with big spots, a string of pearls and heels. */
export const spottedDress = (skin: number) => {
  const [cloth, spot, ink] = [0xf0d8ae, 0xdf7566, 0x4a3336]
  return [
    ...withCoat([
      bodice(DRESS, cloth),
      ...(
        [
          [0.2, 0.32, 0.034],
          [-0.55, 0.4, 0.03],
          [0.85, 0.42, 0.03],
          [-1.25, 0.3, 0.034],
          [1.5, 0.31, 0.034],
          [0.15, 0.5, 0.026],
          [-0.8, 0.56, 0.024],
          [1.1, 0.57, 0.024],
          [2.3, 0.4, 0.032],
          [-2.2, 0.42, 0.032],
          [3.1, 0.31, 0.034],
          [3, 0.52, 0.026],
        ] as const
      ).map(([round, height, size]) =>
        piece(
          DRESS,
          [8, 1],
          (u, v) => {
            const turn = u * 2 * Math.PI
            const far = (1 - v) * size
            const wide = onCut(DRESS, Math.PI / 2, height)[0]
            return [
              round + (far * Math.cos(turn)) / wide,
              height + far * Math.sin(turn),
            ]
          },
          ...([0.004, spot] as const),
        ),
      ),
      ...Array.from({ length: 9 }, (_, i) => {
        const turn = (i / 9) * 2 * Math.PI
        return cover(
          lump(
            [0.062 * Math.sin(turn), 0.748, 0.006 + 0.06 * Math.cos(turn)],
            ...([[0.021, 0.021, 0.021], 0xf6ead8] as const),
            { sides: 8, rings: 6 },
          ),
          ...(["plain", 1] as const),
        )
      }),
    ]),
    ...limbs(ARM, (x, sign) => [sleeve(x, 0.03, ink), ...hand(x, sign, skin)]),
    ...trouserLegs(ink, 0.03),
    ...shoes(spot, 0.8, 0.88),
  ]
}
