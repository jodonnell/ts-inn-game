import { type BufferGeometry } from "three"
import {
  ARM,
  badge,
  between,
  bodice,
  cuff,
  HAND,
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
  withHead,
  type Cut,
} from "./bodies"
import {
  brows,
  makeHead,
  strokes,
  wisps,
  type Head,
  type HeadLook,
} from "./heads"
import {
  ball,
  BRASS,
  cover,
  join,
  polished,
  rod,
  spindle,
  type Corner3,
} from "./shapes"
import { SIDES, signOf } from "./stance"

/*
 * What people look like: great lumpy heads of clay, each its own colour, on thin
 * little bodies whose clothes tell who is who from afar. They stand with their
 * feet at the middle of the floor, facing south, with their arms straight down.
 */

const GLOVE = 0xf3e6d6
const LEGS = 0x45434c
const SHOE = 0x2d292d
const GOLD = 0xe0a52c

/** The flap over a pocket, so far round to their left and so high. */
const pocket = (cut: Cut, round: number, top: number, color: number) =>
  piece(
    cut,
    [2, 1],
    (u, v) => [round + (u - 0.5) * 0.6, between(top - 0.032, top, v)],
    0.008,
    color,
  )

/** Buttons of brass down the front, at these heights. */
const buttons = (cut: Cut, heights: readonly number[], round = 0) =>
  heights.map((y) =>
    polished(
      lump(onCut(cut, round, y, 0.004), [0.017, 0.017, 0.012], GOLD, {
        ...{ turn: round, sides: 8, rings: 6 },
      }),
    ),
  )

const bowTie = (color: number) => [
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
const softBrow = (lift: number, inner: number) =>
  [
    [
      [0.06, lift + inner],
      [0.1, lift + 0.6 * inner + 0.016],
      [0.145, lift + 0.018],
      [0.19, lift - 0.008],
    ],
  ] as const

/** Hairs that stick up from a brow drawn down towards the nose. */
const scratchyBrow = [-0.5, -0.25, 0, 0.25, 0.5].map((by, i) => {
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

/** A little round hat that sits aslant on a head. */
const pageHat = ({ on }: Head) => {
  const [x, y, z] = on([-0.22, 1, 0.12])
  const felt = 0xbd423b
  return [
    spindle(
      { x: 0, z: 0 },
      [
        [0, 0],
        [0.112, 0],
        [0.114, 0.014],
        [0.104, 0.08],
        [0.098, 0.115],
        [0.084, 0.126],
        [0, 0.128],
      ],
      ...([felt, 20] as const),
    ),
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0.113, 0.024],
          [0.117, 0.028],
          [0.115, 0.05],
          [0.109, 0.054],
        ],
        ...([GOLD, 20] as const),
      ),
    ),
    polished(ball({ x: 0, z: 0 }, 0.13, 0.016, GOLD)),
  ].map((shape) =>
    shape
      .rotateX(0.12)
      .rotateZ(0.2)
      .translate(x, y - 0.035, z),
  )
}

/** The manager: a bellhop who worries, in a red jacket under a little hat. */
const firstManager = () => {
  const { cloth, lapel } = MANAGER_SUIT
  const head = makeHead({
    ...{ skin: 0x7ba6d6, size: [0.375, 0.33, 0.33], pear: 0.03 },
    lumps: [
      [1, -0.4, 0.3, 0.05, 0.06],
      [-1, -0.3, 0.2, 0.05, 0.08],
      [0.8, 0.7, 0, 0.035, 0.05],
      [-0.8, 0.6, -0.3, 0.03, 0.06],
      [0.4, -0.3, -1, 0.05, 0.08],
    ],
    ...{ eye: 0.172, pupil: 0.185 },
    mouth: { wide: 0.15, open: 0.142, hang: 0.045 },
    teeth: [
      [-0.034, 0.062, 0.076, 0.04],
      [0.032, 0.06, 0.08, -0.05],
    ],
  })
  return join([
    ...withBody([
      bodice(SUIT, cloth),
      // The edge it is done up along
      piece(
        SUIT,
        [1, 5],
        (u, v) => [between(-0.12, 0.3, u), between(0.335, 0.74, v)],
        ...([0.005, lapel] as const),
      ),
      ...buttons(SUIT, [0.68, 0.59, 0.5, 0.41], 0.09),
      // On its shoulders
      ...SIDES.map((side) =>
        polished(
          lump([signOf(side) * 0.086, 0.744, 0], [0.042, 0.03, 0.044], GOLD, {
            ...{ sides: 10, rings: 7 },
          }),
        ),
      ),
      // Two buttons over the vent at the back
      ...[-0.3, 0.3].flatMap((by) => buttons(SUIT, [0.45], Math.PI + by)),
      piece(
        SUIT,
        [1, 2],
        (u, v) => [Math.PI + (u - 0.5) * 0.16, between(0.335, 0.44, v)],
        ...([0.004, shade(cloth, 0.6)] as const),
      ),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.036, cloth),
      polished(cuff(x, 0.041, GOLD, 0.018)),
      ...hand(x, sign, GLOVE),
    ]),
    ...trouserLegs(LEGS),
    ...shoes(SHOE, 0.8),
    ...withHead([
      ...head.shapes,
      ...brows(head, softBrow(0.206, 0.03), 0.0125),
      ...wisps(head, [
        [[-0.66, 0.85, 0], -0.15, 0.1],
        [[-0.5, 0.95, -0.1], -0.09, 0.12],
        [[0.3, 0.98, 0], 0.05, 0.1],
        [[0.5, 0.9, -0.05], 0.13, 0.1],
      ]),
      ...pageHat(head),
    ]),
  ])
}

/** The colleague: a cross maître d' in tails, who lets nothing pass. */
const secondManager = () => {
  const [coat, lapel, shirt] = [0x77734a, 0x5f5c38, 0xf4ead8]
  const head = makeHead({
    ...{ skin: 0xe8924c, size: [0.375, 0.335, 0.33], pear: -0.02 },
    lumps: [
      [1, -0.15, 0.2, 0.05, 0.05],
      [0.8, 0.75, 0, 0.035, 0.05],
      [-1, 0.35, 0.1, 0.035, 0.07],
      [-0.6, -0.9, 0.2, 0.04, 0.08],
      [-0.3, 0.3, -1, 0.05, 0.08],
    ],
    ...{ eye: 0.168, pupil: 0.185 },
    mouth: { wide: 0.148, open: 0.13, hang: 0.045 },
    teeth: [[0.036, 0.074, 0.052, -0.08]],
  })
  return join([
    ...withBody([
      bodice(SUIT, coat),
      neckline(SUIT, 0.5, 0.75, 0.62, 0.004, shirt),
      ...SIDES.map((side) => {
        const sign = signOf(side)
        return piece(
          SUIT,
          [2, 5],
          (u, v) => {
            const inner = 0.02 + 0.58 * v
            const outer =
              inner + 0.08 + 0.4 * Math.sin(Math.PI * Math.min(1, v * 0.62))
            return [
              sign > 0 ? between(inner, outer, u) : -between(outer, inner, u),
              between(0.48, 0.745, v),
            ]
          },
          ...([0.009, lapel] as const),
        )
      }),
      ...[-0.2, 0.2].flatMap((by) => buttons(SUIT, [0.455], by)),
      ...bowTie(0x3a3033),
      badge(SUIT),
      ...[-0.36, 0.36].flatMap((by) => buttons(SUIT, [0.46], Math.PI + by)),
    ]),
    ...withCoat(
      // Its tails, to a point behind each leg
      SIDES.map((side) => {
        const sign = signOf(side)
        return piece(
          [
            [0.15, 0.14],
            [0.125, 0.3],
            [0.108, 0.46],
          ],
          [4, 6],
          (u, v) => {
            const wide = between(0.16, 1.25, Math.min(1, v * 1.5) ** 0.8)
            const from = Math.PI - sign * 0.04
            const to = from - sign * wide
            return [
              sign > 0 ? between(to, from, u) : between(from, to, u),
              between(0.15, 0.46, v),
            ]
          },
          ...([0, coat] as const),
        )
      }),
    ),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.038, coat),
      cuff(x, 0.04, shirt, 0.016),
      ...hand(x, sign, GLOVE),
    ]),
    ...trouserLegs(0x3f3c42),
    ...shoes(SHOE, 0.8),
    ...withHead([
      ...head.shapes,
      ...brows(head, scratchyBrow, 0.0085),
      ...wisps(head, [
        [[-0.5, 0.9, 0], -0.17, 0.08],
        [[-0.25, 1, 0], -0.09, 0.11],
        [[0.02, 1, 0], 0.04, 0.11],
        [[0.25, 1, 0], 0.12, 0.1],
        [[0.5, 0.92, 0], 0.16, 0.08],
      ]),
    ]),
  ])
}

/** Wide at its hem, like a bell. */
const COAT: Cut = [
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

const GUEST_HEAD: HeadLook = {
  ...{ skin: 0xe9c640, size: [0.37, 0.335, 0.33], pear: 0.08 },
  lumps: [
    [1, -0.5, 0.2, 0.06, 0.07],
    [-1, 0, 0.2, 0.045, 0.06],
    [0.6, 0.8, 0.2, 0.05, 0.06],
    [-0.5, 0.85, 0, 0.03, 0.05],
    [0.2, 0, -1, 0.05, 0.1],
  ],
  ...{ eye: 0.17, pupil: 0.2 },
  mouth: { wide: 0.152, open: 0.14, hang: 0.03 },
  teeth: [
    [-0.036, 0.06, 0.07, 0.03],
    [0.034, 0.064, 0.078, -0.06],
  ],
}
const guestHair = (head: Head) =>
  wisps(head, [
    [[-0.45, 0.95, 0], -0.17, 0.1],
    [[-0.22, 1, 0], -0.05, 0.12],
    [[0, 1, 0], 0.03, 0.12],
    [[0.24, 1, 0], 0.09, 0.12],
    [[0.46, 0.95, 0], 0.18, 0.08],
  ])

const DRIP = 0xcdeefa

/** Someone from out in the storm: a raincoat with its hood down, and boots. */
const guest = (isWet: boolean) => {
  const [coat, boots] = isWet ? [0x24504a, 0x8a3a30] : [0x3f7d73, 0xc05a48]
  const [dark, soaked] = [shade(coat, 0.6), shade(coat, isWet ? 0.55 : 0.88)]
  const gloss = isWet ? 1.5 : 0.15
  const shiny = (shapes: readonly BufferGeometry[]) =>
    shapes.map((shape) => cover(shape, "plain", gloss))
  const head = makeHead({
    ...GUEST_HEAD,
    skin: isWet ? 0xd9b83e : GUEST_HEAD.skin,
  })
  const drop = (at: Corner3, size = 1) =>
    lump(at, [0.011 * size, 0.021 * size, 0.01 * size], DRIP, {
      ...{ sides: 6, rings: 5 },
    })
  return join([
    ...withCoat([
      ...shiny([
        bodice(COAT, coat),
        ...SIDES.map((side) => pocket(COAT, signOf(side) * 0.8, 0.4, soaked)),
        // Where the water runs down to
        piece(
          COAT,
          [18, 2],
          (u, v) => [(2 * u - 1) * Math.PI, between(0.165, 0.25, v)],
          ...([0.005, soaked] as const),
        ),
        // The edge it is done up along
        piece(
          COAT,
          [1, 5],
          (u, v) => [between(-0.06, 0.24, u), between(0.17, 0.76, v)],
          ...([0.007, shade(coat, 0.82)] as const),
        ),
        // The collar, up, and the hood behind
        spindle(
          { x: 0, z: -0.004 },
          [
            [0.06, 0.725],
            [0.09, 0.75],
            [0.1, 0.785],
            [0.08, 0.795],
            [0.055, 0.76],
          ],
          ...([dark, 16] as const),
        ),
        lump([0, 0.71, -0.115], [0.105, 0.062, 0.062], dark, {
          ...{ sides: 10, rings: 7 },
        }),
      ]),
      ...buttons(COAT, [0.3, 0.42, 0.54, 0.66], 0.09),
      ...(isWet
        ? (
            [
              [0.6, 0.2],
              [-0.4, 0.27],
              [1.3, 0.22],
              [-1.1, 0.42],
              [0.75, 0.5],
              [2.6, 0.21],
            ] as const
          ).map(([round, y]) => drop(onCut(COAT, round, y, 0.004)))
        : []),
    ]),
    ...limbs(ARM, (x, sign) => [
      ...shiny([sleeve(x, 0.042, coat), cuff(x, 0.047, dark, 0.03)]),
      ...hand(x, sign, shade(GUEST_HEAD.skin, isWet ? 0.85 : 1)),
      ...(isWet ? [drop([x + sign * 0.03, HAND, 0.05])] : []),
    ]),
    ...trouserLegs(isWet ? 0x2b2a33 : LEGS),
    ...shoes(boots, isWet ? 1.2 : 0.5),
    ...withHead([
      ...head.shapes,
      ...brows(head, softBrow(0.2, 0.034), 0.0115),
      ...(isWet
        ? [
            // Stuck to it, down over the brow
            ...(
              [
                [-0.55, -0.16],
                [-0.2, -0.05],
                [0.15, 0.06],
                [0.5, 0.16],
              ] as const
            ).map(([from, aside]) => {
              const [top, over, end] = [
                head.on([from * 0.5, 1, -0.1], 0.004),
                head.on([from * 0.8, 0.85, 0.35], 0.012),
                head.on([from + aside, 0.75, 0.68], 0.004),
              ]
              return rod([top, over, end], 0.0105, 0x2a1f20, 6)
            }),
            drop(head.on([-0.75, 0.45, 0.55], 0.008), 1.3),
            drop(head.on([0.5, 0.85, 0.35], 0.008), 1.3),
            drop(head.on([0.75, -0.45, 0.6], 0.008), 1.3),
          ]
        : guestHair(head)),
    ]),
  ])
}

type Lodger = Readonly<{
  head: HeadLook
  /** Their brows, hair and whatever else they never take off. */
  top: (head: Head) => BufferGeometry[]
  /** Of their pyjamas. */
  night: number
  /** What they have on by day, from the neck to the shoes. */
  day: (skin: number) => BufferGeometry[]
}>

/** Pyjamas and socks of one cloth, buttoned down the front. */
const pyjamas = (cloth: number, skin: number) => {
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

/** A jumper or jacket over a shirt, trousers and shoes. */
const plainClothes =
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

/** Wide from its waist down, to over the knees. */
const DRESS: Cut = [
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
const spottedDress = (skin: number) => {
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

/**
 * Each guest but the walk-in from the storm: first those who sleep at the inn from the
 * start, and then who comes in later. The state says who has which: see `look` in
 * state.ts.
 */
const LODGERS: readonly Lodger[] = [
  {
    // An old gentleman in green, all brows and moustache
    head: {
      ...{ skin: 0x9fae58, size: [0.36, 0.335, 0.33], pear: 0.12 },
      lumps: [
        [1, -0.6, 0.2, 0.05, 0.07],
        [-1, -0.6, 0.2, 0.05, 0.07],
        [0.2, 1, 0.1, 0.05, 0.08],
        [0.3, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.158, pupil: 0.2 },
      mouth: { wide: 0.142, open: 0.13, hang: 0.05 },
      teeth: [[-0.03, 0.07, 0.055, 0.06]],
    },
    top: (head) => [
      ...brows(
        head,
        scratchyBrow.map((stroke) =>
          stroke.map(([x, up]) => [x, up + 0.03 - 0.12 * (x - 0.1)] as const),
        ),
        ...([0.01, 0xf1e8d6] as const),
      ),
      ...wisps(
        head,
        [
          [[-0.85, 0.6, -0.1], -0.035, 0.05],
          [[-0.75, 0.75, -0.2], -0.05, 0.07],
          [[0.85, 0.6, -0.1], 0.035, 0.05],
          [[0.75, 0.75, -0.2], 0.05, 0.07],
          [[0.05, 1, 0], 0.08, 0.1],
        ],
        0xf1e8d6,
      ),
      // Over the upper lip, along with its ends
      ...SIDES.map((side) => {
        const sign = signOf(side)
        const [x, y, z] = head.before(sign * 0.062, -0.138, 0.01)
        return lump([x, y, z], [0.084, 0.03, 0.028], 0xf1e8d6, {
          ...{ turn: sign * 0.35, tilt: sign * -0.2, sides: 10, rings: 7 },
        })
      }),
    ],
    night: 0x7d94ae,
    day: plainClothes(0x5b3a34, 0x4a453f, 0xf1e6cf),
  },
  {
    // A lady in coral, with lashes and pearls
    head: {
      ...{ skin: 0xe2685a, size: [0.37, 0.33, 0.33], pear: 0.05 },
      lumps: [
        [1, -0.3, 0.3, 0.055, 0.06],
        [-1, -0.45, 0.2, 0.06, 0.07],
        [-0.7, 0.75, 0, 0.04, 0.06],
        [0.7, 0.7, -0.2, 0.03, 0.06],
        [-0.3, 0, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.17, pupil: 0.2 },
      mouth: { wide: 0.155, open: 0.146, hang: 0.03 },
      teeth: [
        [-0.034, 0.06, 0.07, 0.03],
        [0.032, 0.062, 0.076, -0.04],
      ],
    },
    top: (head) => [
      ...brows(head, softBrow(0.21, 0.01), 0.0075),
      // Lashes, at the outer corners of her eyes
      ...strokes(
        head,
        [
          [
            [0.27, 0.14],
            [0.3, 0.175],
            [0.315, 0.22],
          ],
          [
            [0.23, 0.175],
            [0.255, 0.215],
            [0.262, 0.262],
          ],
          [
            [0.18, 0.2],
            [0.196, 0.243],
            [0.196, 0.29],
          ],
        ],
        0.0105,
      ),
      ...wisps(head, [
        [[-0.6, 0.85, 0], -0.13, 0.05],
        [[-0.4, 0.95, 0], -0.13, 0.09],
        [[0, 1, 0], -0.05, 0.12],
        [[0.3, 1, 0], 0.13, 0.11],
        [[0.45, 0.95, 0], 0.16, 0.06],
      ]),
    ],
    night: 0xe6c7a0,
    day: spottedDress,
  },
  {
    // Someone in lilac with round glasses, their hair up in a knot
    head: {
      ...{ skin: 0xa58cc4, size: [0.355, 0.335, 0.33], pear: -0.08 },
      lumps: [
        [0.9, 0.6, 0.2, 0.06, 0.07],
        [-0.9, 0.5, 0.2, 0.05, 0.07],
        [0.2, -1, 0.3, 0.05, 0.08],
        [0, 0.3, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.156, pupil: 0.21 },
      mouth: { wide: 0.125, open: 0.13, hang: 0.03 },
      teeth: [[0.0, 0.085, 0.06, 0.02]],
    },
    top: (head) => {
      const [x, y, z] = head.on([0.05, 1, -0.25])
      const hair = 0x4a2f3a
      const ring = (sign: number) =>
        polished(
          rod(
            Array.from({ length: 13 }, (_, i) => {
              const turn = (i / 12) * 2 * Math.PI
              return head.before(
                sign * 0.15 + 0.125 * Math.cos(turn),
                0.035 + 0.125 * Math.sin(turn),
                0.012,
              )
            }),
            ...([0.009, BRASS, 18] as const),
          ),
        )
      return [
        ...brows(head, softBrow(0.205, 0.012), 0.011),
        ring(1),
        ring(-1),
        lump([x, y + 0.035, z], [0.085, 0.066, 0.08], hair, {
          ...{ sides: 12, rings: 8 },
        }),
        lump([x, y - 0.012, z], [0.13, 0.04, 0.125], hair, {
          ...{ sides: 14, rings: 7 },
        }),
        ...wisps(
          head,
          [
            [[-0.35, 0.95, 0.1], -0.1, 0.06],
            [[0.4, 0.95, 0.1], 0.1, 0.05],
          ],
          hair,
        ),
      ]
    },
    night: 0x8fa57a,
    day: plainClothes(0xc9963c, 0x4b4a5c, 0xf1e6cf),
  },
  {
    // A tall mint one with a single curl
    head: {
      ...{ skin: 0x6fb3a0, size: [0.345, 0.345, 0.33], pear: 0.02 },
      lumps: [
        [0.5, 1, 0.1, 0.06, 0.08],
        [-1, -0.2, 0.2, 0.06, 0.06],
        [1, 0.1, 0, 0.04, 0.06],
        [0.7, -0.7, 0.3, 0.05, 0.07],
        [0.3, 0, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.164, pupil: 0.18 },
      mouth: { wide: 0.135, open: 0.15, hang: 0.025 },
      teeth: [
        [-0.045, 0.05, 0.06, 0.08],
        [0.04, 0.056, 0.072, -0.03],
      ],
    },
    top: (head) => {
      const [x, y, z] = head.on([0.05, 1, 0.1], -0.01)
      return [
        ...brows(head, softBrow(0.206, -0.02), 0.0145),
        rod(
          Array.from({ length: 9 }, (_, i) => {
            const turn = (i / 8) * 1.6 * Math.PI
            const far = 0.05 * (1 - 0.06 * i)
            return [
              x + 0.05 - far * Math.cos(turn),
              y + 0.045 * Math.min(1, i / 3) + far * Math.sin(turn),
              z + 0.004 * i,
            ] as const
          }),
          ...([0.013, 0x2a1f20, 18] as const),
        ),
      ]
    },
    night: 0xc98a7a,
    day: plainClothes(0x8a3340, 0x3f4a48, 0xe9d9b4),
  },
  {
    // Someone pink with ginger curls from ear to ear
    head: {
      ...{ skin: 0xe79aa6, size: [0.365, 0.33, 0.33], pear: 0.1 },
      lumps: [
        [1, -0.5, 0.2, 0.06, 0.07],
        [-1, -0.5, 0.2, 0.05, 0.06],
        [0.7, 0.6, 0.1, 0.035, 0.06],
        [0, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.166, pupil: 0.2 },
      mouth: { wide: 0.138, open: 0.136, hang: 0.035 },
      teeth: [[0.02, 0.08, 0.066, -0.04]],
    },
    top: (head) => [
      ...brows(head, softBrow(0.206, 0.022), 0.012),
      ...(
        [
          [-0.62, 0.8, 0.066],
          [-0.32, 0.97, 0.074],
          [0, 1, 0.08],
          [0.32, 0.97, 0.074],
          [0.62, 0.8, 0.066],
        ] as const
      ).map(([x, up, size], i) =>
        lump(
          head.on([x, up, -0.12], 0.004),
          [size, 0.75 * size, size],
          i % 2 ? 0xa8502a : 0xb95c30,
          { sides: 9, rings: 7 },
        ),
      ),
    ],
    night: 0x6f9a98,
    day: plainClothes(0x41607e, 0x4a3b3a, 0xf1e6cf),
  },
  {
    // A pale one with a black fringe, cut straight
    head: {
      ...{ skin: 0xe6d3b3, size: [0.35, 0.335, 0.325], pear: -0.04 },
      lumps: [
        [1, 0.2, 0.2, 0.04, 0.06],
        [-1, -0.4, 0.2, 0.055, 0.07],
        [0.3, -1, 0.2, 0.04, 0.08],
        [-0.2, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.16, pupil: 0.22 },
      mouth: { wide: 0.128, open: 0.14, hang: 0.03 },
      teeth: [
        [-0.03, 0.054, 0.06, 0.05],
        [0.03, 0.054, 0.066, -0.05],
      ],
    },
    top: (head) => [
      ...brows(head, softBrow(0.2, 0.004), 0.012),
      ...[-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6].map((x) =>
        rod(
          [
            head.on([0.6 * x, 1, -0.2], 0.004),
            head.on([0.9 * x, 0.95, 0.25], 0.012),
            head.on([x, 0.85, 0.55], 0.006),
          ],
          ...([0.034, 0x29232b, 7] as const),
        ),
      ),
    ],
    night: 0xb56a5c,
    day: plainClothes(0x6d7f4a, 0x3d3a44, 0xe9d9b4),
  },
  {
    // Someone brown with a grey beard and hardly any hair
    head: {
      ...{ skin: 0xa86f4c, size: [0.37, 0.33, 0.33], pear: 0.06 },
      lumps: [
        [1, -0.2, 0.2, 0.05, 0.06],
        [-1, 0.1, 0.2, 0.045, 0.06],
        [-0.5, 0.9, 0.1, 0.045, 0.07],
        [0.3, 0.1, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.162, pupil: 0.19 },
      mouth: { wide: 0.14, open: 0.126, hang: 0.045 },
      teeth: [[-0.036, 0.066, 0.06, 0.06]],
    },
    top: (head) => [
      ...brows(head, softBrow(0.206, -0.012), ...([0.0165, 0xd8d0c4] as const)),
      ...wisps(
        head,
        [
          [[-0.15, 1, 0], -0.05, 0.08],
          [[0.1, 1, 0], 0.05, 0.09],
        ],
        0xd8d0c4,
      ),
      // From ear to ear, under the mouth
      ...[-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((round) =>
        lump(
          head.on([0.8 * round, -0.62 - 0.38 * (1 - round * round), 0.6]),
          ...([[0.082, 0.066, 0.05], 0xd8d0c4] as const),
          { turn: 0.7 * round, sides: 8, rings: 6 },
        ),
      ),
    ],
    night: 0xc9b06a,
    day: plainClothes(0xb06a3a, 0x37454c, 0xf1e6cf),
  },
  {
    // A slate-grey one in a knitted hat
    head: {
      ...{ skin: 0x8794a3, size: [0.36, 0.335, 0.33], pear: 0.04 },
      lumps: [
        [1, -0.4, 0.2, 0.05, 0.07],
        [-1, -0.1, 0.2, 0.05, 0.06],
        [-0.4, -1, 0.2, 0.045, 0.08],
        [0, 0.1, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.168, pupil: 0.18 },
      mouth: { wide: 0.146, open: 0.144, hang: 0.025 },
      teeth: [
        [-0.04, 0.056, 0.07, -0.03],
        [0.036, 0.05, 0.058, 0.07],
      ],
    },
    top: (head) => {
      const [x, y, z] = head.on([0.04, 1, -0.1])
      const wool = 0xc79a3a
      return [
        ...brows(head, softBrow(0.206, 0.028), 0.0125),
        spindle(
          { x: 0, z: 0 },
          [
            [0.2, -0.045],
            [0.222, -0.03],
            [0.218, 0.012],
            [0.196, 0.02],
            [0.16, 0.058],
            [0.09, 0.085],
            [0, 0.092],
          ],
          ...([wool, 20] as const),
        ).translate(x, y - 0.02, z),
        lump([x, y + 0.074, z], [0.042, 0.034, 0.042], 0xf1e6cf, {
          ...{ sides: 9, rings: 7 },
        }),
      ]
    },
    night: 0x9a6f8c,
    day: plainClothes(0x7a4a68, 0x4a453f, 0xe9d9b4),
  },
]

/** A black dress to under her knees, with a white collar and a long apron. */
const maidsDress = (skin: number) => {
  const [cloth, white, tights] = [0x3a3a4c, 0xf3eee2, 0x8d7f78]
  const apron = shade(white, 0.97)
  return [
    ...withCoat([
      bodice(DRESS, cloth),
      // The apron, over the front of the skirt and up to its bib
      piece(
        DRESS,
        [8, 6],
        (u, v) => [(2 * u - 1) * 0.95, between(0.265, 0.49, v)],
        ...([0.012, apron] as const),
      ),
      piece(
        DRESS,
        [5, 3],
        (u, v) => [
          (2 * u - 1) * between(0.72, 0.62, v),
          between(0.48, 0.65, v),
        ],
        ...([0.01, apron] as const),
      ),
      // Its band, and the bow at the back
      piece(
        DRESS,
        [18, 1],
        (u, v) => [(2 * u - 1) * Math.PI, between(0.47, 0.5, v)],
        ...([0.015, shade(white, 0.86)] as const),
      ),
      ...SIDES.map((side) => {
        const [x, y, z] = onCut(DRESS, Math.PI + signOf(side) * 0.35, 0.485)
        return lump([x, y, z - 0.02], [0.05, 0.03, 0.02], white, {
          ...{ tilt: signOf(side) * 0.3, sides: 8, rings: 6 },
        })
      }),
      // A pocket, for her cigarettes
      piece(
        DRESS,
        [2, 1],
        (u, v) => [0.15 + 0.4 * u, between(0.34, 0.41, v)],
        ...([0.02, shade(white, 0.86)] as const),
      ),
      neckline(DRESS, 0.66, 0.735, 0.9, 0.01, white),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.038, cloth),
      cuff(x, 0.043, white),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(tights, 0.032),
    ...shoes(0x3a2d2a, 0.3, 0.92),
  ]
}

const SALLYS_HEAD: HeadLook = {
  ...{ skin: 0xdcae92, size: [0.35, 0.33, 0.33], pear: 0.14 },
  lumps: [
    // Her cheeks hang.
    [1, -0.65, 0.3, 0.06, 0.06],
    [-1, -0.65, 0.3, 0.06, 0.06],
    [0, -1, 0.5, 0.04, 0.05],
    [0.2, 0.3, -1, 0.05, 0.1],
  ],
  ...{ eye: 0.15, pupil: 0.19 },
  mouth: { wide: 0.12, open: 0.1, hang: 0.05 },
  teeth: [[0.03, 0.05, 0.05, 0.08]],
}

/** Sally, who is old: white hair, put up in a bun, and lines in her face. */
const sally = () => {
  const head = makeHead(SALLYS_HEAD)
  const [hair, strands] = [0xf2efe8, 0xd6d1c6]
  const [x, y, z] = head.on([0, 1, -0.45])
  const line = shade(SALLYS_HEAD.skin, 0.68)
  return join([
    ...maidsDress(SALLYS_HEAD.skin),
    ...withHead([
      ...head.shapes,
      ...brows(head, softBrow(0.196, -0.018), 0.0125, hair),
      // Bags under her eyes, and lines from her nose down
      ...strokes(
        head,
        [
          [
            [0.075, -0.115],
            [0.14, -0.135],
            [0.205, -0.112],
          ],
          [
            [0.12, -0.15],
            [0.15, -0.195],
            [0.155, -0.24],
          ],
        ],
        0.006,
        line,
      ),
      // Combed back all over, up to the bun
      ...[-0.86, -0.45, 0, 0.45, 0.86].map((from, i) =>
        rod(
          [
            head.on([from, 0.62 + 0.3 * (1 - from * from), 0.62], -0.006),
            head.on([0.86 * from, 1, 0.12], 0.008),
            head.on([0.4 * from, 1, -0.3], 0.004),
          ],
          ...([0.05, i % 2 ? strands : hair, 6] as const),
        ),
      ),
      // Down behind, and over the ears
      lump(head.on([0, 0.35, -1], -0.1), [0.3, 0.24, 0.14], hair, {
        ...{ sides: 12, rings: 7 },
      }),
      lump([x, y + 0.06, z], [0.108, 0.08, 0.104], hair, {
        ...{ sides: 12, rings: 7 },
      }),
      lump([x, y + 0.004, z], [0.082, 0.03, 0.08], shade(strands, 0.8), {
        ...{ sides: 12, rings: 5 },
      }),
      ...wisps(
        head,
        [
          [[-0.75, 0.8, 0.1], -0.09, 0.05],
          [[0.7, 0.85, 0.1], 0.1, 0.06],
          [[0.2, 1, -0.1], 0.09, 0.07],
        ],
        hair,
      ),
    ]),
  ])
}

const headOf = ({ head: look, top }: Pick<Lodger, "head" | "top">) => {
  const head = makeHead(look)
  return withHead([...head.shapes, ...top(head)])
}

/** Who has reserved a room: a tidy parent in a scarf, with a side parting. */
const visitor = () => {
  const hair = 0x6a3f2a
  const scarf = 0xd9573f
  const skin = 0xf0b48c
  return join([
    ...plainClothes(0xe0a03c, 0x3b4a63, 0xf4ead8)(skin),
    ...withBody([
      lump([0, 0.735, 0.012], [0.098, 0.036, 0.094], scarf, {
        ...{ sides: 14, rings: 7 },
      }),
      lump([0.05, 0.64, 0.108], [0.034, 0.1, 0.02], shade(scarf, 0.88), {
        ...{ tilt: 0.08, sides: 9, rings: 7 },
      }),
    ]),
    ...headOf({
      head: {
        ...{ skin, size: [0.355, 0.335, 0.33], pear: 0.04 },
        lumps: [
          [1, -0.45, 0.3, 0.045, 0.06],
          [-1, -0.45, 0.3, 0.045, 0.06],
          [0, 0.2, -1, 0.05, 0.1],
        ],
        ...{ eye: 0.166, pupil: 0.23 },
        mouth: { wide: 0.16, open: 0.12, hang: 0.02 },
        teeth: [
          [-0.036, 0.066, 0.06, 0.02],
          [0.034, 0.066, 0.06, -0.02],
        ],
      },
      top: (head) => [
        ...brows(head, softBrow(0.208, 0.026), ...([0.0125, hair] as const)),
        // Combed over from its parting
        ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((x) =>
          rod(
            [
              head.on([0.35, 1, -0.1], 0),
              head.on([0.35 + 0.5 * (x - 0.35), 1, 0.25], 0.012),
              head.on([x, 0.78, 0.5 - 0.2 * Math.abs(x)], 0.004),
            ],
            ...([0.05, x > 0.2 ? shade(hair, 1.12) : hair, 7] as const),
          ),
        ),
        // And down behind
        lump(head.on([0, 0.4, -1], -0.1), [0.31, 0.25, 0.15], hair, {
          ...{ sides: 12, rings: 7 },
        }),
      ],
    }),
  ])
}

export type PeopleShapes = Readonly<{
  /** One for each player in turn. With more players, they start again. */
  managers: readonly BufferGeometry[]
  /** One who came in from the storm, and in pyjamas once they are in bed. */
  guest: Readonly<{
    wet: BufferGeometry
    dry: BufferGeometry
    inBed: BufferGeometry
  }>
  /** All other guests in their pyjamas, each unlike the next. */
  sleepers: readonly BufferGeometry[]
  /** The same, dressed. */
  dressed: readonly BufferGeometry[]
  /** Sally, who cleans. */
  maid: BufferGeometry
  /** Who has reserved a room, in the ending of the first day. */
  visitor: BufferGeometry
}>

/** The one from the storm, once they are in bed. */
const guestInBed = () => {
  const head = makeHead(GUEST_HEAD)
  return join([
    ...pyjamas(0x8a77a8, GUEST_HEAD.skin),
    ...withHead([
      ...head.shapes,
      ...brows(head, softBrow(0.2, 0.034), 0.0115),
      ...guestHair(head),
    ]),
  ])
}

export const makePeopleShapes = (): PeopleShapes => ({
  managers: [firstManager(), secondManager()],
  maid: sally(),
  visitor: visitor(),
  guest: { wet: guest(true), dry: guest(false), inBed: guestInBed() },
  sleepers: LODGERS.map((each) =>
    join([...pyjamas(each.night, each.head.skin), ...headOf(each)]),
  ),
  dressed: LODGERS.map((each) =>
    join([...each.day(each.head.skin), ...headOf(each)]),
  ),
})
