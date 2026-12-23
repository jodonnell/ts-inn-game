import { type BufferGeometry } from "three"
import { block, BRASS, cover, join, polished, rod, spindle } from "./shapes"
import { HEAD, onFace, SIDES, signOf } from "./stance"
import {
  shade,
  blend,
  lump,
  type Cut,
  onCut,
  bodice,
  piece,
  between,
  SUIT,
  face,
  mouth,
  withCorners,
  combed,
  headOfHair,
  lock,
  ARM,
  limbs,
  HAND,
  sleeve,
  hand,
  trouserLegs,
  shoes,
  withBody,
  withHead,
  withCoat,
  badge,
  neckline,
} from "./bodies"

/*
 * What people look like: big heads, small hands and feet, and clothes that tell
 * who is who from afar. They stand with their feet at the middle of the floor,
 * facing south, with their arms straight down.
 */

/** The flap over a pocket, so far round to their left and so high. */
const pocket = (cut: Cut, round: number, top: number, color: number) =>
  piece(
    cut,
    [2, 1],
    (u, v) => [round + (u - 0.5) * 0.5, between(top - 0.036, top, v)],
    0.01,
    color,
  )

/** The colours of the manager's suit. */
export const MANAGER_SUIT = { navy: 0x325292, lapel: 0x4a69ad, tie: 0xc9982f }

/** The manager: a moustache, a navy suit, and not a hair out of place. */
const firstManager = () => {
  const [skin, hair] = [0xf0bd95, 0x3d2619]
  const { navy, lapel, tie } = MANAGER_SUIT
  const shirt = 0xfdf8ee
  const lapels = SIDES.map((side) => {
    const sign = signOf(side)
    // Wide at the collar, and down to the button
    return piece(
      SUIT,
      [2, 5],
      (u, v) => {
        const inner = 0.02 + 0.5 * v
        const outer =
          inner + 0.06 + 0.34 * Math.sin(Math.PI * Math.min(1, v * 0.62))
        const round =
          sign > 0 ? between(inner, outer, u) : -between(outer, inner, u)
        return [round, between(0.475, 0.785, v)]
      },
      ...([0.012, lapel] as const),
    )
  })
  const moustache = SIDES.flatMap((side) => {
    const sign = signOf(side)
    return [
      lump(onFace(sign * 0.13, -0.3, 0.012), [0.062, 0.034, 0.03], hair, {
        turn: sign * 0.13,
        tilt: sign * -0.22,
      }),
      lump(onFace(sign * 0.33, -0.315, 0.012), [0.042, 0.022, 0.022], hair, {
        turn: sign * 0.33,
        tilt: sign * 0.5,
        sides: 8,
        rings: 6,
      }),
    ]
  })
  return join([
    ...withBody([
      bodice(SUIT, navy),
      neckline(SUIT, 0.49, 0.79, 0.56, 0.006, shirt),
      ...lapels,
      // The tie: a knot, and down into the jacket
      piece(
        SUIT,
        [2, 4],
        (u, v) => [
          (2 * u - 1) *
            (0.06 + 0.1 * Math.sin(Math.PI * Math.min(1, 1.15 * (1 - v)))),
          between(0.5, 0.765, v),
        ],
        ...([0.014, tie] as const),
      ),
      lump([0, 0.775, 0.125], [0.034, 0.028, 0.02], shade(tie, 0.85), {
        rings: 5,
      }),
      ...[0.45, 0.385].map((y) =>
        polished(
          lump(onCut(SUIT, 0, y, 0.004), [0.015, 0.015, 0.01], BRASS, {
            sides: 6,
            rings: 5,
          }),
        ),
      ),
      badge(SUIT),
      // Pockets, and a handkerchief in the one on the chest
      ...SIDES.map((side) =>
        pocket(SUIT, signOf(side) * 0.82, 0.425, shade(navy, 0.72)),
      ),
      piece(
        SUIT,
        [2, 1],
        (u, v) => [
          between(-0.76, -0.5, u),
          0.625 + v * (u === 0.5 ? 0.05 : 0.028),
        ],
        ...([0.016, shirt] as const),
      ),
      // The seam down the back, which opens at the hem
      piece(
        SUIT,
        [1, 4],
        (u, v) => [
          Math.PI + (u - 0.5) * between(0.13, 0.03, v),
          between(0.275, 0.7, v),
        ],
        ...([0.004, shade(navy, 0.66)] as const),
      ),
      // The collar
      ...SIDES.map((side) =>
        lump(
          [signOf(side) * 0.062, 0.808, 0.088],
          [0.055, 0.022, 0.03],
          shirt,
          {
            ...{
              turn: signOf(side) * 0.5,
              tilt: signOf(side) * 0.5,
              sides: 8,
              rings: 5,
            },
          },
        ),
      ),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.066, navy),
      // A shirt cuff
      spindle(
        { x, z: 0 },
        [
          [0.045, HAND + 0.03],
          [0.054, HAND + 0.034],
          [0.054, HAND + 0.06],
        ],
        shirt,
        10,
      ),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(shade(navy, 0.62)),
    ...shoes(0x2a1c1a, 0.8),
    ...withHead([
      ...face(skin, hair, 0.03),
      ...moustache.map((shape) => withCorners(shape, 0.1)),
      headOfHair(hair, {
        ...{ thick: 0.032, tip: 0.62, covers: 0.53 },
        ...{ locks: 18, deep: 0.02 },
      }),
      // Combed up and over to one side, from a parting
      ...(
        [
          [[0.5, 0.86], [0.02, 0.8], [-0.66, 0.5], 0.062, 0],
          [[0.42, 0.74], [-0.05, 0.68], [-0.8, 0.32], 0.058, 1],
          [[0.5, 0.98], [-0.2, 1], [-0.95, 0.58], 0.065, 1],
          [[0.48, 0.66], [0.1, 0.56], [-0.45, 0.42], 0.045, 2],
          [[0.55, 0.8], [0.8, 0.62], [1.12, 0.2], 0.052, 1],
          [[0.5, 0.68], [0.7, 0.52], [0.92, 0.3], 0.038, 0],
        ] as const
      ).map(([from, over, to, wide, tone]) =>
        lock(
          [
            [...from, -0.005],
            [...over, 0.026],
            [...to, 0],
          ],
          wide,
          shade(hair, [1, 1.35, 0.82][tone]),
        ),
      ),
      // In front of the ears
      ...SIDES.map((side) =>
        lump(
          onFace(signOf(side) * 1.22, -0.02, -0.004),
          [0.03, 0.075, 0.035],
          hair,
          { turn: signOf(side) * 1.22, sides: 7, rings: 5 },
        ),
      ),
    ]),
  ])
}

/** Only what shows of it over a waistcoat. */
const SHIRT: Cut = [[0.1, 0.4], ...SUIT.slice(4)]

/** The colleague: a red waistcoat, rolled up sleeves, and hair in a bun. */
const secondManager = () => {
  const [skin, hair] = [0xc98a5e, 0x7a2f16]
  const [red, shirt, dark] = [0xc23a34, 0xfaf3e6, 0x3a3340]
  return join([
    ...withBody([
      bodice(SHIRT, shirt),
      // Closed below a deep neckline, and open over the arms
      piece(
        SUIT,
        [18, 4],
        (u, v) => {
          const round = (2 * u - 1) * Math.PI
          const front = Math.max(0, 1 - Math.abs(round) / 0.62)
          return [round, between(0.268, 0.765 - 0.25 * front, v)]
        },
        ...([0.016, red] as const),
      ),
      // Its edge along the neckline
      rod(
        [-0.6, -0.3, 0, 0.3, 0.6].map((round) =>
          onCut(
            SUIT,
            round,
            0.765 - 0.25 * Math.max(0, 1 - Math.abs(round) / 0.62),
            0.014,
          ),
        ),
        ...([0.009, shade(red, 0.7), 8] as const),
      ),
      // A strap across its back, with a buckle
      piece(
        SUIT,
        [6, 1],
        (u, v) => [Math.PI + (u - 0.5) * 1.5, between(0.455, 0.49, v)],
        ...([0.022, shade(red, 0.66)] as const),
      ),
      polished(
        piece(
          SUIT,
          [1, 1],
          (u, v) => [Math.PI + (u - 0.5) * 0.22, between(0.448, 0.497, v)],
          ...([0.027, BRASS] as const),
        ),
      ),
      ...[0.47, 0.405, 0.34].map((y) =>
        polished(
          lump(onCut(SUIT, 0, y, 0.016), [0.015, 0.015, 0.01], BRASS, {
            sides: 6,
            rings: 5,
          }),
        ),
      ),
      badge(SUIT),
      // A bow tie
      ...SIDES.map((side) =>
        lump([signOf(side) * 0.042, 0.772, 0.13], [0.042, 0.03, 0.018], dark, {
          turn: signOf(side) * 0.3,
          sides: 8,
          rings: 5,
        }),
      ),
      lump([0, 0.772, 0.14], [0.016, 0.018, 0.014], shade(dark, 0.8), {
        sides: 6,
        rings: 5,
      }),
      ...SIDES.map((side) =>
        lump([signOf(side) * 0.062, 0.81, 0.085], [0.055, 0.022, 0.03], shirt, {
          ...{
            turn: signOf(side) * 0.5,
            tilt: signOf(side) * 0.5,
            sides: 8,
            rings: 5,
          },
        }),
      ),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.068, shirt, ARM.bends - 0.045),
      // Rolled up
      spindle(
        { x, z: 0 },
        [
          [0.05, ARM.bends - 0.06],
          [0.072, ARM.bends - 0.055],
          [0.072, ARM.bends - 0.02],
          [0.055, ARM.bends - 0.015],
        ],
        ...([shade(shirt, 0.88), 10] as const),
      ),
      spindle(
        { x, z: 0 },
        [
          [0.036, HAND + 0.02],
          [0.04, HAND + 0.06],
          [0.048, ARM.bends - 0.04],
        ],
        skin,
        8,
      ),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(dark),
    ...shoes(0x4a2a1e, 0.8),
    ...withHead([
      ...face(skin, shade(hair, 0.7), -0.02),
      ...mouth(skin, 0.1),
      // All of it goes up to the bun.
      headOfHair(hair, {
        ...{ thick: 0.034, tip: 0.7, covers: 0.57 },
        ...{ locks: 20, deep: 0.02 },
      }),
      // A fringe swept to one side
      ...(
        [
          [[0.62, 0.9], [0.1, 0.72], [-0.72, 0.4], 0.062, 0],
          [[0.55, 0.78], [0.1, 0.56], [-0.45, 0.34], 0.052, 1],
          [[0.6, 1.02], [-0.2, 0.9], [-1, 0.42], 0.062, 1],
          [[0.6, 0.86], [0.85, 0.6], [1.08, 0.16], 0.05, 0],
        ] as const
      ).map(([from, over, to, wide, tone]) =>
        lock(
          [
            [...from, 0],
            [...over, 0.024],
            [...to, 0.004],
          ],
          wide,
          shade(hair, [1, 1.3][tone]),
        ),
      ),
      // A lock on each side, down to the jaw
      ...SIDES.map((side) =>
        lump(
          onFace(signOf(side) * 1.08, -0.16, -0.005),
          [0.034, 0.12, 0.05],
          hair,
          { turn: signOf(side) * 1.08, sides: 8, rings: 6 },
        ),
      ),
      // The bun, high at the back
      combed(blend(hair, 0xc0603a, 0.15), {
        ...{ radius: 0.125, covers: 1, locks: 9, deep: 0.022 },
        ...{ swirl: 2.4, rows: 7 },
      })
        .rotateX(-0.6)
        .translate(0, HEAD.y + 0.235, -0.2),
      lump([0, HEAD.y + 0.185, -0.165], [0.1, 0.06, 0.1], red, {
        sides: 10,
        rings: 6,
      }),
    ]),
  ])
}

const COAT: Cut = [
  [0, 0.17],
  [0.215, 0.15],
  [0.238, 0.16],
  [0.226, 0.26],
  [0.208, 0.4],
  [0.2, 0.55],
  [0.196, 0.67],
  [0.165, 0.745],
  [0.11, 0.8],
  [0.08, 0.85],
]

/** The skin and hair of someone from out in the storm, once they are dry. */
const GUEST = { skin: 0xedc4a6, hair: 0x4b3a30 } as const

/** Someone from out in the storm: a raincoat with its hood down, and boots. */
const guest = (isWet: boolean) => {
  const skin = isWet ? 0xe6c6b4 : GUEST.skin
  const [hair, coat, boots] = isWet
    ? [0x2a1d18, 0xba871c, 0x1f4038]
    : [GUEST.hair, 0xf4c84c, 0x2f5f52]
  const [dark, soaked] = [shade(coat, 0.6), shade(coat, isWet ? 0.5 : 0.9)]
  const gloss = isWet ? 1.5 : 0.15
  const shiny = (shapes: readonly BufferGeometry[]) =>
    shapes.map((shape) => cover(shape, "plain", gloss))
  /** Locks stuck to the forehead when it is wet, and a loose fringe otherwise. */
  const fringe = isWet
    ? (
        [
          [-0.84, 0.3, 0.12, 0.3],
          [-0.56, 0.52, 0.1, 0.2],
          [-0.26, 0.5, 0.13, -0.12],
          [0.04, 0.6, 0.1, 0.15],
          [0.3, 0.52, 0.115, -0.2],
          [0.6, 0.56, 0.09, 0.1],
          [0.86, 0.3, 0.12, -0.3],
        ] as const
      ).map(([turn, up, long, tilt]) =>
        lump(onFace(turn, up, -0.006), [0.04, long, 0.022], hair, {
          turn,
          tilt,
          back: up,
          sides: 7,
        }),
      )
    : (
        [
          [-0.1, -0.95, 0.24, 0.055],
          [0.0, -0.5, 0.36, 0.058],
          [0.1, -0.12, 0.44, 0.05],
          [0.15, 0.3, 0.36, 0.056],
          [0.2, 0.72, 0.38, 0.055],
          [0.3, 1.08, 0.2, 0.05],
        ] as const
      ).map(([from, to, down, wide], i) =>
        lock(
          [
            [from, 1.05, 0],
            [between(from, to, 0.6), 0.78, 0.034],
            [to, down, 0.012],
          ],
          wide,
          shade(hair, i % 2 ? 1.3 : 1),
        ),
      )
  const drips = (
    [
      [0.6, 0.2],
      [-0.4, 0.27],
      [1.3, 0.22],
      [-1.1, 0.42],
      [0.75, 0.5],
      [2.6, 0.21],
    ] as const
  ).map(([round, y]) =>
    lump(onCut(COAT, round, y, 0.004), [0.011, 0.02, 0.009], 0xbfe6f5, {
      turn: round,
      sides: 6,
      rings: 5,
    }),
  )
  return join([
    ...withCoat([
      ...shiny([
        bodice(COAT, coat),
        // Flaps over its pockets
        ...SIDES.map((side) => pocket(COAT, signOf(side) * 0.85, 0.4, soaked)),
        // Where the water runs down to
        piece(
          COAT,
          [18, 2],
          (u, v) => [(2 * u - 1) * Math.PI, between(0.16, 0.255, v)],
          0.007,
          soaked,
        ),
        // Over the shoulders, soaked first
        piece(
          COAT,
          [20, 3],
          (u, v) => {
            const round = (2 * u - 1) * Math.PI
            return [round, between(0.63 + 0.04 * Math.cos(5 * round), 0.8, v)]
          },
          ...([0.013, soaked] as const),
        ),
        // The edge it is done up along, with its toggles
        piece(
          COAT,
          [1, 5],
          (u, v) => [between(-0.03, 0.16, u), between(0.165, 0.79, v)],
          0.008,
          shade(coat, 0.86),
        ),
        // The collar, up, and the hood behind
        spindle(
          { x: 0, z: -0.005 },
          [
            [0.1, 0.77],
            [0.135, 0.8],
            [0.145, 0.85],
            [0.12, 0.865],
            [0.09, 0.82],
          ],
          dark,
          18,
        ),
        lump([0, 0.775, -0.165], [0.15, 0.075, 0.085], dark, {
          sides: 10,
          rings: 7,
        }),
      ]),
      ...[0.3, 0.42, 0.54, 0.66].map((y) =>
        block(
          { x: -0.026, z: -0.01, width: 0.052, depth: 0.02 },
          -0.01,
          0.02,
          0x3a2a1c,
          0,
        ).translate(...onCut(COAT, 0.06, y, 0.014)),
      ),
      ...(isWet ? drips : []),
    ]),
    ...limbs(ARM, (x, sign) => [
      ...shiny([
        sleeve(x, 0.074, coat),
        spindle(
          { x, z: 0 },
          [
            [0.06, HAND + 0.042],
            [0.073, HAND + 0.045],
            [0.073, HAND + 0.085],
            [0.06, HAND + 0.088],
          ],
          dark,
          10,
        ),
      ]),
      ...hand(x, sign, skin),
      ...(isWet
        ? [
            lump(
              [x + sign * 0.02, HAND + 0.025, 0.05],
              [0.011, 0.02, 0.011],
              0xbfe6f5,
              { sides: 6, rings: 5 },
            ),
          ]
        : []),
    ]),
    ...trouserLegs(isWet ? 0x2b2f3a : 0x444a5a, 0.068),
    ...shoes(boots, isWet ? 1.2 : 0.5, 1.06),
    ...withHead([
      ...face(skin, shade(hair, isWet ? 1 : 0.7), 0.05),
      ...mouth(skin, -0.02),
      ...shiny([
        headOfHair(hair, {
          ...(isWet
            ? { thick: 0.03, locks: 20, deep: 0.016 }
            : { thick: 0.044, locks: 14, deep: 0.03, swirl: 0.7 }),
          ...{ tip: 0.6, covers: 0.56 },
        }),
        ...fringe,
        // Down the neck, and before the ears
        ...SIDES.map((side) =>
          lump(
            onFace(signOf(side) * 1.15, -0.12, -0.012),
            [0.035, 0.14, 0.05],
            hair,
            { turn: signOf(side) * 1.15, sides: 8, rings: 6 },
          ),
        ),
      ]),
      ...(isWet
        ? [
            lump(onFace(-0.36, 0.12, 0.018), [0.011, 0.02, 0.01], 0xbfe6f5, {
              sides: 6,
              rings: 5,
            }),
          ]
        : []),
    ]),
  ])
}

type Lodger = Readonly<{ skin: number; hair: number; isLong: boolean }>
/** What they have on, of these colours. */
type Outfit = Readonly<{
  top: number
  trousers: number
  shoes: number
  /** Of the shoes. */
  gloss: number
  /** Buttons for pyjamas, or the collar of a shirt under a jumper. */
  trim: number
  isDressed: boolean
}>

/** Pyjamas and socks of one cloth. */
const pyjamas = (cloth: number): Outfit => ({
  ...{ top: cloth, trousers: cloth, isDressed: false },
  ...{ shoes: shade(cloth, 1.25), gloss: 0, trim: shade(cloth, 1.25) },
})
const clothes = (top: number, trousers: number, shoes: number): Outfit => ({
  ...{ top, trousers, shoes, isDressed: true },
  ...{ gloss: 0.6, trim: 0xf3ead8 },
})

/**
 * What each guest but the walk-in from the storm looks like, in bed and by day: first
 * those who sleep at the inn from the start, and then who comes in later. The state
 * says who has which: see `look` in state.ts.
 */
const LODGERS: readonly (Lodger & Readonly<{ inBed: Outfit; up: Outfit }>)[] = [
  {
    ...{ skin: 0xf0c6a0, hair: 0x8c8378, isLong: false },
    ...{
      inBed: pyjamas(0x7f9cc4),
      up: clothes(0x2f5d50, 0x5a4a3c, 0x3a2418),
    },
  },
  {
    ...{ skin: 0xa86a44, hair: 0x261a18, isLong: true },
    ...{
      inBed: pyjamas(0xd98c8c),
      up: clothes(0xc8862c, 0x33415c, 0x4a2a1c),
    },
  },
  {
    ...{ skin: 0xf3cfb2, hair: 0xb5652e, isLong: true },
    ...{
      inBed: pyjamas(0x86a87c),
      up: clothes(0x3f6c9c, 0x40404a, 0x2a2020),
    },
  },
  {
    ...{ skin: 0x7d4c30, hair: 0x1d1715, isLong: false },
    ...{
      inBed: pyjamas(0xd9c48a),
      up: clothes(0xa8453a, 0x3c4a44, 0x2c1c14),
    },
  },
  {
    ...{ skin: 0xf6d6bf, hair: 0xd8b26a, isLong: true },
    ...{
      inBed: pyjamas(0x6fb0ad),
      up: clothes(0x6b4a7c, 0x2f3a4a, 0x2a1a16),
    },
  },
  {
    ...{ skin: 0xc98f63, hair: 0x15120f, isLong: false },
    ...{
      inBed: pyjamas(0xe0a06a),
      up: clothes(0xd8cbb0, 0x6a5238, 0x3a2418),
    },
  },
  {
    ...{ skin: 0xe8b890, hair: 0xcfcac2, isLong: true },
    ...{
      inBed: pyjamas(0xa9a9b5),
      up: clothes(0x2f8a8a, 0x3a3340, 0x4a2a1c),
    },
  },
  {
    ...{ skin: 0x8f5a3a, hair: 0x7a2e1c, isLong: false },
    ...{
      inBed: pyjamas(0xa85f7a),
      up: clothes(0xc9798a, 0x4a5568, 0x2a2020),
    },
  },
]

/** Someone who stays at the inn, in their pyjamas or dressed. */
const lodger = ({ skin, hair, isLong }: Lodger, outfit: Outfit) => {
  const { top, trousers, trim, isDressed } = outfit
  return join([
    ...withBody([
      bodice(SUIT, top),
      ...(isDressed
        ? [
            neckline(SUIT, 0.64, 0.8, 0.62, 0.006, trim),
            neckline(SUIT, 0.7, 0.81, 0.36, 0.01, skin),
          ]
        : [
            neckline(SUIT, 0.62, 0.79, 0.4, 0.006, skin),
            ...[0.56, 0.47, 0.38].map((y) =>
              lump(onCut(SUIT, 0, y, 0.004), [0.014, 0.014, 0.01], trim, {
                ...{ sides: 6, rings: 5 },
              }),
            ),
          ]),
    ]),
    ...limbs(ARM, (x, sign) => [sleeve(x, 0.066, top), ...hand(x, sign, skin)]),
    ...trouserLegs(trousers),
    ...shoes(outfit.shoes, outfit.gloss),
    ...withHead([
      ...face(skin, shade(hair, 0.8), 0.02),
      ...mouth(skin, 0),
      headOfHair(hair, {
        ...{ thick: 0.034, locks: 14, deep: 0.026, swirl: 0.5 },
        ...{ tip: 0.6, covers: isLong ? 0.58 : 0.5 },
      }),
      // A fringe, fallen to one side
      ...(
        [
          [-0.05, -0.8, 0.32, 0.055],
          [0.05, -0.35, 0.42, 0.056],
          [0.15, 0.15, 0.44, 0.055],
          [0.2, 0.65, 0.36, 0.055],
        ] as const
      ).map(([from, to, down, wide], i) =>
        lock(
          [
            [from, 1.05, 0],
            [between(from, to, 0.6), 0.78, 0.03],
            [to, down, 0.012],
          ],
          wide,
          shade(hair, i % 2 ? 1.25 : 1),
        ),
      ),
      ...(isLong
        ? SIDES.map((side) =>
            lump(
              onFace(signOf(side) * 1.15, -0.2, -0.01),
              ...([[0.045, 0.17, 0.07], hair] as const),
              { turn: signOf(side) * 1.15, sides: 8, rings: 6 },
            ),
          )
        : []),
    ]),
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
}>

export const makePeopleShapes = (): PeopleShapes => ({
  managers: [firstManager(), secondManager()],
  guest: {
    ...{ wet: guest(true), dry: guest(false) },
    inBed: lodger({ ...GUEST, isLong: false }, pyjamas(0x9a7fb0)),
  },
  sleepers: LODGERS.map((each) => lodger(each, each.inBed)),
  dressed: LODGERS.map((each) => lodger(each, each.up)),
})
