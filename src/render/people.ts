import type { CleanerId } from "@/src/sim/config"
import type { BufferGeometry } from "three"
import {
  ARM,
  badge,
  bodice,
  cuff,
  hand,
  HAND,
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
} from "@/src/shared/render/bodies"
import {
  bowTie,
  buttons,
  COAT,
  DRESS,
  GLOVE,
  GOLD,
  LEGS,
  MANAGER_SUIT,
  plainClothes,
  pocket,
  pyjamas,
  scratchyBrow,
  SHOE,
  softBrow,
} from "@/src/shared/render/clothes"
import { lerp } from "@/src/shared/render/easing"
import {
  brows,
  makeHead,
  strokes,
  wisps,
  type Head,
  type HeadLook,
} from "@/src/shared/render/heads"
import { LODGERS, type Lodger } from "./lodgers"
import {
  ball,
  block,
  cover,
  join,
  polished,
  rod,
  spindle,
  type Corner3,
} from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * What people look like: great lumpy heads of clay, each its own colour, on thin
 * little bodies whose clothes tell who is who from afar. They stand with their
 * feet at the middle of the floor, facing south, with their arms straight down.
 */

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
        (u, v) => [lerp(-0.12, 0.3, u), lerp(0.335, 0.74, v)],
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
        (u, v) => [Math.PI + (u - 0.5) * 0.16, lerp(0.335, 0.44, v)],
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
              sign > 0 ? lerp(inner, outer, u) : -lerp(outer, inner, u),
              lerp(0.48, 0.745, v),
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
            const wide = lerp(0.16, 1.25, Math.min(1, v * 1.5) ** 0.8)
            const from = Math.PI - sign * 0.04
            const to = from - sign * wide
            return [
              sign > 0 ? lerp(to, from, u) : lerp(from, to, u),
              lerp(0.15, 0.46, v),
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
          (u, v) => [(2 * u - 1) * Math.PI, lerp(0.165, 0.25, v)],
          ...([0.005, soaked] as const),
        ),
        // The edge it is done up along
        piece(
          COAT,
          [1, 5],
          (u, v) => [lerp(-0.06, 0.24, u), lerp(0.17, 0.76, v)],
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
const lyle = () => {
  const skin = 0xd99a6c
  const stubble = shade(skin, 0.72)
  return join([
    ...workClothes(skin),
    ...headOf({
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
        ...brows(
          head,
          softBrow(0.186, -0.004),
          ...([0.014, 0x5a3a26] as const),
        ),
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
    }),
  ])
}

/** Ramona, who has run cruise ships: in green, her dark curls up in a yellow scarf, with red lips and firm brows. */
const ramona = () => {
  const [skin, hair, scarf] = [0xa86f4c, 0x2b1d1a, 0xe3a72f]
  return join([
    ...maidsDress(skin, 0x1f6b63),
    ...headOf({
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
    }),
  ])
}

/**
 * Mortimer, who has worked in a morgue: long and pale, in a black suit that fits nobody, with
 * heavy lids and gray hair combed over.
 */
const mortimer = () => {
  const [skin, hair, black] = [0xdcc9b6, 0x8b8a88, 0x26262c]
  return join([
    ...plainClothes(black, 0x1f1f24, 0xf0ede4)(skin),
    ...headOf({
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
    }),
  ])
}

/** Auguste, the chef: all in white but for a red scarf, with a hat as high as he can carry, and a waxed moustache. */
const auguste = () => {
  const [skin, hair, white] = [0xeab38c, 0x2a1c18, 0xf7f4ec]
  const fold = shade(white, 0.86)
  return join([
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
    ...headOf({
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
    }),
  ])
}

/** A plumber, real or not: in a cap and blue dungarees, with a moustache to be trusted. */
const plumber = () => {
  const [skin, blue, hair] = [0xd99a72, 0x3f6489, 0x4a3226]
  return join([
    ...plainClothes(0xd8c49a, blue, 0xf4ead8)(skin),
    ...withBody([
      // The bib, and its straps
      lump([0, 0.55, 0.1], [0.078, 0.085, 0.03], blue, {
        ...{ sides: 10, rings: 7 },
      }),
      ...[-1, 1].map((sign) =>
        rod(
          [
            [sign * 0.055, 0.6, 0.118],
            [sign * 0.062, 0.69, 0.092],
            [sign * 0.06, 0.745, 0.03],
          ],
          ...([0.013, shade(blue, 0.8), 6] as const),
        ),
      ),
    ]),
    ...headOf({
      head: {
        ...{ skin, size: [0.365, 0.33, 0.335], pear: 0.09 },
        lumps: [
          [1, -0.4, 0.3, 0.05, 0.07],
          [-1, -0.5, 0.3, 0.05, 0.07],
          [0, 0.2, -1, 0.05, 0.1],
        ],
        ...{ eye: 0.155, pupil: 0.22 },
        mouth: { wide: 0.14, open: 0.12, hang: 0.03 },
        teeth: [[0.02, 0.07, 0.06, 0.03]],
      },
      top: (head) => {
        const [x, y, z] = head.on([0, 1, -0.05])
        return [
          ...brows(head, softBrow(0.2, 0.02), ...([0.014, hair] as const)),
          ...[-1, 1].map((sign) =>
            lump(
              head.before(sign * 0.05, -0.132, 0.01),
              ...([[0.07, 0.026, 0.028], hair] as const),
              { tilt: sign * -0.2, sides: 10, rings: 7 },
            ),
          ),
          // His cap, and its peak
          lump([x, y - 0.01, z], [0.21, 0.085, 0.2], blue, {
            ...{ sides: 16, rings: 8 },
          }),
          lump([x, y - 0.035, z + 0.2], [0.13, 0.016, 0.1], shade(blue, 0.8), {
            ...{ sides: 12, rings: 6 },
          }),
        ]
      },
    }),
  ])
}

/** The bank's valuer: all in black, with a bowler hat and a thin moustache. */
const valuer = () => {
  const [skin, felt, hair] = [0xe8c3a4, 0x24262c, 0x3a3230]
  return join([
    ...plainClothes(0x33363f, 0x24262c, 0xf4f1ea)(skin),
    ...headOf({
      head: {
        ...{ skin, size: [0.32, 0.37, 0.32], pear: 0.02 },
        lumps: [
          [0, -1, 0.5, 0.05, 0.05],
          [0, 0.2, -1, 0.05, 0.1],
        ],
        ...{ eye: 0.14, pupil: 0.17 },
        mouth: { wide: 0.1, open: 0.06, hang: 0.03 },
        teeth: [],
      },
      top: (head) => {
        const [x, y, z] = head.on([0, 1, 0])
        return [
          ...brows(head, softBrow(0.2, -0.01), ...([0.012, hair] as const)),
          rod(
            [
              head.on([-0.32, -0.3, 1], 0.004),
              head.on([0, -0.24, 1], 0.008),
              head.on([0.32, -0.3, 1], 0.004),
            ],
            ...([0.011, hair, 6] as const),
          ),
          // The brim, and what is over it
          lump([x, y - 0.045, z], [0.235, 0.018, 0.235], felt, {
            ...{ sides: 20, rings: 5 },
          }),
          lump([x, y + 0.02, z], [0.165, 0.125, 0.165], felt, {
            ...{ sides: 18, rings: 9 },
          }),
          lump([x, y - 0.018, z], [0.169, 0.024, 0.169], 0x6d2430, {
            ...{ sides: 18, rings: 5 },
          }),
        ]
      },
    }),
  ])
}

/** The health inspector: gray all over, with a flat hat, and a clipboard held to the chest. */
const inspector = () => {
  const [cloth, skin, hat] = [0x77808a, 0xe6b594, 0x4b535c]
  const [board, paper] = [0x9a6a3c, 0xfbf6e6]
  return join([
    ...plainClothes(cloth, 0x3c4148, 0xf1efe8)(skin),
    ...withBody([
      ...bowTie(0x2f6d63),
      block(
        { x: -0.12, z: 0.135, width: 0.21, depth: 0.014 },
        ...([0.4, 0.28, board] as const),
      ),
      block(
        { x: -0.105, z: 0.147, width: 0.18, depth: 0.006 },
        ...([0.415, 0.235, paper, 0] as const),
      ),
      polished(
        block(
          { x: -0.05, z: 0.147, width: 0.07, depth: 0.014 },
          ...([0.65, 0.03, 0xb9bdc2] as const),
        ),
      ),
    ]),
    ...headOf({
      head: {
        ...{ skin, size: [0.3, 0.36, 0.31], pear: -0.02 },
        lumps: [
          [0, -1, 0.45, 0.05, 0.05],
          [0, 0.2, -1, 0.05, 0.1],
        ],
        ...{ eye: 0.13, pupil: 0.16 },
        mouth: { wide: 0.09, open: 0.03, hang: 0.03 },
        teeth: [],
      },
      top: (head) => {
        const [x, y, z] = head.on([0, 1, 0])
        return [
          ...brows(head, softBrow(0.2, -0.02), 0.0125, 0x57504a),
          spindle(
            { x, z },
            [
              [0.31, y - 0.06],
              [0.32, y - 0.045],
              [0.235, y - 0.03],
              [0.225, y + 0.1],
              [0.17, y + 0.125],
              [0, y + 0.115],
            ],
            ...([hat, 22] as const),
          ),
        ]
      },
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
  /** Lyle, who sweeps cobwebs and repairs floorboards. */
  handyman: BufferGeometry
  /** Each who cleans a wing. */
  cleaners: Readonly<Record<CleanerId, BufferGeometry>>
  /** Auguste, who cooks. */
  chef: BufferGeometry
  /** Who has reserved a room, in the ending of the first day. */
  visitor: BufferGeometry
  /** A plumber, real or not. */
  plumber: BufferGeometry
  /** The bank's valuer. */
  valuer: BufferGeometry
  /** The health inspector. */
  inspector: BufferGeometry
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

/** Of the players alone. */
export const makeManagers = () => [firstManager(), secondManager()]

export const makePeopleShapes = (): PeopleShapes => ({
  managers: makeManagers(),
  maid: sally(),
  visitor: visitor(),
  handyman: lyle(),
  cleaners: { ramona: ramona(), mortimer: mortimer() },
  chef: auguste(),
  plumber: plumber(),
  valuer: valuer(),
  inspector: inspector(),
  guest: { wet: guest(true), dry: guest(false), inBed: guestInBed() },
  sleepers: LODGERS.map((each) =>
    join([...pyjamas(each.night, each.head.skin), ...headOf(each)]),
  ),
  dressed: LODGERS.map((each) =>
    join([...each.day(each.head.skin), ...headOf(each)]),
  ),
})
