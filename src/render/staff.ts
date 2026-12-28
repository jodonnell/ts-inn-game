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
} from "@/src/shared/render/bodies"
import {
  bowTie,
  buttons,
  DRESS,
  plainClothes,
  pocket,
  softBrow,
} from "@/src/shared/render/clothes"
import { lerp } from "@/src/shared/render/easing"
import {
  brows,
  strokes,
  wisps,
  type Head,
  type HeadLook,
} from "@/src/shared/render/heads"
import type { Lodger } from "./lodgers"
import { join, rod, spindle, type Corner3 } from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * What those who work at the inn look like: as guests are drawn, for who lives here to be the
 * same in the street, at work and in bed.
 */

/** A black dress to under her knees, with a white collar and a long apron. */
const maidsDress = (skin: number, cloth = 0x3a3a4c) => {
  const [white, tights] = [0xf3eee2, 0x8d7f78]
  const apron = shade(white, 0.97)
  return [
    ...withCoat([
      bodice(DRESS, cloth),
      // The apron, over the front of the skirt and up to its bib
      piece(
        DRESS,
        [8, 6],
        (u, v) => [(2 * u - 1) * 0.95, lerp(0.265, 0.49, v)],
        ...([0.012, apron] as const),
      ),
      piece(
        DRESS,
        [5, 3],
        (u, v) => [(2 * u - 1) * lerp(0.72, 0.62, v), lerp(0.48, 0.65, v)],
        ...([0.01, apron] as const),
      ),
      // Its band, and the bow at the back
      piece(
        DRESS,
        [18, 1],
        (u, v) => [(2 * u - 1) * Math.PI, lerp(0.47, 0.5, v)],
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
        (u, v) => [0.15 + 0.4 * u, lerp(0.34, 0.41, v)],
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
export const SALLY: Lodger = {
  head: SALLYS_HEAD,
  top: (head) => {
    const [hair, strands] = [0xf2efe8, 0xd6d1c6]
    const [x, y, z] = head.on([0, 1, -0.45])
    const line = shade(SALLYS_HEAD.skin, 0.68)
    return [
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
    ]
  },
  night: 0xb9a2c4,
  day: (skin) => maidsDress(skin),
}

/** Dungarees over a checked shirt with its sleeves rolled up, and a belt of tools. */
const workClothes = (skin: number) => {
  const [denim, shirt, leather] = [0x3f5f86, 0xc8683a, 0x6b4226]
  const seam = shade(denim, 0.72)
  return [
    ...withBody([
      bodice(SUIT, shirt),
      neckline(SUIT, 0.69, 0.76, 0.3, 0.008, skin),
      // Up to his waist all round, and the bib
      piece(
        SUIT,
        [14, 1],
        (u, v) => [(2 * u - 1) * Math.PI, lerp(0.325, 0.47, v)],
        ...([0.007, denim] as const),
      ),
      piece(
        SUIT,
        [5, 3],
        (u, v) => [(2 * u - 1) * lerp(0.95, 0.72, v), lerp(0.46, 0.65, v)],
        ...([0.009, denim] as const),
      ),
      pocket(SUIT, 0, 0.6, seam),
      // The straps, over his shoulders and crossed behind
      ...SIDES.flatMap((side) => {
        const sign = signOf(side)
        const strap = (from: number, to: number, low: number) =>
          piece(
            SUIT,
            [1, 4],
            (u, v) => [
              sign * lerp(from, to, v) + (u - 0.5) * 0.3,
              lerp(low, 0.735, v),
            ],
            ...([0.011, seam] as const),
          )
        return [
          strap(0.55, 0.62, 0.64),
          strap(Math.PI - 0.1, Math.PI - 0.75, 0.46),
        ]
      }),
      ...[-0.55, 0.55].flatMap((by) => buttons(SUIT, [0.635], by)),
      // What he has on his belt
      piece(
        SUIT,
        [14, 1],
        (u, v) => [(2 * u - 1) * Math.PI, lerp(0.4, 0.432, v)],
        ...([0.016, leather] as const),
      ),
      ...[1.35, -1.35].map((round) =>
        lump(onCut(SUIT, round, 0.375, 0.02), [0.036, 0.05, 0.03], leather, {
          ...{ turn: round, sides: 8, rings: 6 },
        }),
      ),
    ]),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.042, shirt),
      cuff(x, 0.046, shade(shirt, 0.75), 0.034),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(denim, 0.044),
    ...shoes(0x8a5a2a, 0.3, 1.06),
  ]
}

/** A cap put on back to front, down to his brows. */
const workCap = ({ on }: Head) => {
  const [x, y, z] = on([0, 1, -0.05])
  const cloth = 0x2f6b4f
  return [
    lump([x, y - 0.05, z], [0.255, 0.125, 0.25], cloth, {
      ...{ sides: 13, rings: 6 },
    }),
    lump([x, y - 0.1, z - 0.24], [0.15, 0.022, 0.13], shade(cloth, 0.8), {
      ...{ sides: 9, rings: 4 },
    }),
    lump([x, y + 0.072, z], [0.02, 0.014, 0.02], shade(cloth, 0.8), {
      ...{ sides: 7, rings: 5 },
    }),
  ]
}

/** Lyle, who is late and has his reasons: unshaven, with sleepy brows. */
export const LYLE: Lodger = (() => {
  const skin = 0xd99a6c
  const stubble = shade(skin, 0.72)
  return {
    head: {
      ...{ skin, size: [0.345, 0.35, 0.325], pear: 0.1 },
      lumps: [
        [1, -0.55, 0.3, 0.05, 0.06],
        [-1, -0.55, 0.3, 0.05, 0.06],
        [0, -1, 0.6, 0.06, 0.05],
        [0.1, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.152, pupil: 0.21 },
      mouth: { wide: 0.165, open: 0.1, hang: 0.02 },
      teeth: [
        [-0.045, 0.05, 0.05, 0.05],
        [0.03, 0.062, 0.055, -0.03],
      ],
    },
    top: (head) => [
      ...brows(head, softBrow(0.186, -0.004), ...([0.014, 0x5a3a26] as const)),
      ...strokes(
        head,
        [-0.27, -0.24].flatMap((up, row) =>
          [0.05, 0.11, 0.17].map(
            (side) =>
              [
                [side + 0.012 * row, up + side * 0.35],
                [side + 0.012 * row + 0.004, up + side * 0.35 - 0.016],
              ] as const,
          ),
        ),
        ...([0.0045, stubble] as const),
      ),
      ...workCap(head),
    ],
    night: 0x6f86a6,
    day: workClothes,
  }
})()

/** Ramona, who has run cruise ships: in green, her dark curls up in a yellow scarf, with red lips and firm brows. */
export const RAMONA: Lodger = (() => {
  const [skin, hair, scarf] = [0xa86f4c, 0x2b1d1a, 0xe3a72f]
  return {
    head: {
      ...{ skin, size: [0.325, 0.36, 0.315], pear: 0.06 },
      lumps: [
        [1, -0.3, 0.45, 0.04, 0.05],
        [-1, -0.3, 0.45, 0.04, 0.05],
        [0, -1, 0.6, 0.045, 0.05],
      ],
      ...{ eye: 0.145, pupil: 0.24 },
      mouth: { wide: 0.12, open: 0.07, hang: -0.015 },
      teeth: [[0, 0.09, 0.03, 0]],
    },
    top: (head) => {
      const [x, y, z] = head.on([0, 1, -0.1])
      const curl = (at: Corner3, size: number, i: number) =>
        lump(at, [size, size, size], i % 2 ? hair : shade(hair, 1.25), {
          ...{ sides: 8, rings: 6 },
        })
      return [
        ...brows(head, softBrow(0.19, 0.022), ...([0.016, hair] as const)),
        // The scarf, around her head and knotted in front
        lump([x, y - 0.1, z], [0.3, 0.13, 0.285], scarf, {
          ...{ back: 0.25, sides: 16, rings: 8 },
        }),
        ...SIDES.map((side) =>
          lump(
            [x + signOf(side) * 0.055, y + 0.01, z + 0.235],
            ...([[0.06, 0.03, 0.028], shade(scarf, 0.85)] as const),
            { tilt: signOf(side) * 0.6, sides: 8, rings: 6 },
          ),
        ),
        // What comes out of it on top
        ...[0, 1, 2, 3, 4, 5].map((i) => {
          const turn = (i / 6) * 2 * Math.PI
          return curl(
            [
              x + 0.1 * Math.cos(turn),
              y + 0.06,
              z - 0.03 + 0.09 * Math.sin(turn),
            ],
            ...([0.075, i] as const),
          )
        }),
        curl([x, y + 0.12, z - 0.03], 0.085, 1),
        // Gold hoops
        ...SIDES.map((side) =>
          lump(
            head.on([signOf(side), -0.25, -0.1], 0.012),
            ...([[0.012, 0.034, 0.03], 0xe8c14d] as const),
          ),
        ),
      ]
    },
    night: 0xc4574f,
    day: (skin) => [...maidsDress(skin, 0x1f6b63)],
  }
})()

/**
 * Mortimer, who has worked in a morgue: long and pale, in a black suit that fits nobody, with
 * heavy lids and gray hair combed over.
 */
export const MORTIMER: Lodger = (() => {
  const [skin, hair, black] = [0xdcc9b6, 0x8b8a88, 0x26262c]
  return {
    head: {
      ...{ skin, size: [0.285, 0.41, 0.3], pear: -0.03 },
      lumps: [
        [1, 0.05, 0.6, 0.035, 0.05],
        [-1, 0.05, 0.6, 0.035, 0.05],
        [0, -1, 0.55, 0.055, 0.05],
      ],
      ...{ eye: 0.135, pupil: 0.18 },
      mouth: { wide: 0.12, open: 0.02, hang: 0.035 },
      teeth: [],
    },
    top: (head) => [
      ...brows(head, softBrow(0.17, -0.03), ...([0.017, hair] as const)),
      // Over his ears, and what is left across the top
      ...SIDES.map((side) =>
        lump(
          head.on([signOf(side), 0.15, -0.35], 0.004),
          ...([[0.045, 0.12, 0.13], hair] as const),
          { sides: 9, rings: 7 },
        ),
      ),
      ...[-0.3, -0.12, 0.06, 0.24].map((back) =>
        rod(
          [-0.75, -0.3, 0.2, 0.7].map((side) =>
            head.on([side, 0.95 - 0.5 * side * side, back], 0.004),
          ),
          ...([0.011, hair, 5] as const),
        ),
      ),
    ],
    night: 0x55555f,
    day: (skin) => [...plainClothes(black, 0x1f1f24, 0xf0ede4)(skin)],
  }
})()

/** Auguste, the chef: all in white but for a red scarf, with a hat as high as he can carry, and a waxed moustache. */
export const AUGUSTE: Lodger = (() => {
  const [skin, hair, white] = [0xeab38c, 0x2a1c18, 0xf7f4ec]
  const fold = shade(white, 0.86)
  return {
    head: {
      ...{ skin, size: [0.35, 0.345, 0.325], pear: 0.08 },
      lumps: [
        [1, -0.45, 0.35, 0.05, 0.07],
        [-1, -0.45, 0.35, 0.05, 0.07],
        [0, -1, 0.55, 0.055, 0.05],
        [0, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.145, pupil: 0.19 },
      mouth: { wide: 0.1, open: 0.06, hang: 0.02 },
      teeth: [],
    },
    top: (head) => {
      const [x, y, z] = head.on([0, 1, -0.05])
      return [
        ...brows(head, softBrow(0.205, 0.03), ...([0.018, hair] as const)),
        // The moustache: full in the middle, and waxed up into a curl at each end
        ...SIDES.map((side) => {
          const at = (across: number, up: number, out: number) =>
            head.before(signOf(side) * across, up, out)
          return join([
            lump(
              at(0.045, -0.115, 0.012),
              ...([[0.055, 0.024, 0.026], hair] as const),
              { tilt: signOf(side) * -0.15, sides: 10, rings: 7 },
            ),
            rod(
              [
                at(0.07, -0.118, 0.014),
                at(0.13, -0.112, 0.014),
                at(0.175, -0.07, 0.016),
                at(0.16, -0.035, 0.022),
                at(0.14, -0.05, 0.024),
              ],
              ...([0.011, hair] as const),
            ),
          ])
        }),
        // Before his ears
        ...SIDES.map((side) =>
          lump(
            head.on([signOf(side), 0.1, 0.12], -0.012),
            ...([[0.025, 0.085, 0.032], hair] as const),
          ),
        ),
        // The hat: a stiff band, and all that is puffed up out of it
        spindle(
          { x, z },
          [
            [0.232, y - 0.1],
            [0.236, y + 0.1],
            [0.2, y + 0.11],
            [0, y + 0.11],
          ],
          ...([white, 24] as const),
        ),
        ...Array.from({ length: 9 }, (_, i) => {
          const turn = (i / 9) * 2 * Math.PI
          return lump(
            [
              x + 0.165 * Math.sin(turn),
              y + 0.19 + 0.02 * (i % 2),
              z + 0.165 * Math.cos(turn),
            ],
            ...([[0.115, 0.115, 0.115], i % 2 ? white : fold] as const),
            { sides: 10, rings: 8 },
          )
        }),
        lump([x + 0.02, y + 0.25, z], [0.2, 0.1, 0.19], white, {
          ...{ sides: 16, rings: 8 },
        }),
      ]
    },
    night: 0xd9cfc0,
    day: (skin) => [
      ...plainClothes(white, 0x4b5866, white)(skin),
      ...withBody([
        // The apron, over a round belly, and the ends of its string
        lump([0, 0.44, 0.045], [0.128, 0.13, 0.112], white, {
          ...{ sides: 16, rings: 10 },
        }),
        lump([0, 0.335, 0.045], [0.135, 0.075, 0.105], fold, {
          ...{ sides: 16, rings: 8 },
        }),
        lump([0, 0.41, 0.045], [0.131, 0.016, 0.115], 0xc8342c, {
          ...{ sides: 16, rings: 5 },
        }),
        // Two rows of buttons
        ...[0.55, 0.61, 0.67].flatMap((y) =>
          SIDES.map((side) =>
            lump(
              [signOf(side) * 0.036, y, 0.112 - 0.32 * (y - 0.55)],
              ...([[0.012, 0.012, 0.009], hair] as const),
              { sides: 7, rings: 5 },
            ),
          ),
        ),
        ...bowTie(0xc8342c),
      ]),
    ],
  }
})()
