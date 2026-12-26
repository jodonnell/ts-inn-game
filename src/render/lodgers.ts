import type { BufferGeometry } from "three"
import { lump, withBody, withCoat } from "@/src/shared/render/bodies"
import {
  bowTie,
  dressingGown,
  longCoat,
  plainClothes,
  STAGE_RED,
  scratchyBrow,
  softBrow,
  spottedDress,
} from "@/src/shared/render/clothes"
import {
  brows,
  strokes,
  wisps,
  type Head,
  type HeadLook,
} from "@/src/shared/render/heads"
import { BRASS, polished, rod, spindle } from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"
import { BAKER } from "./baker"
import { STORY_LODGERS } from "./storyLodgers"
import { TOWN_LODGERS } from "./townLodgers"

/*
 * The guests who look like nobody else, by the number of their look.
 */

export type Lodger = Readonly<{
  head: HeadLook
  /** Their brows, hair and whatever else they never take off. */
  top: (head: Head) => BufferGeometry[]
  /** Of their pyjamas. */
  night: number
  /** What they have on by day, from the neck to the shoes. */
  day: (skin: number) => BufferGeometry[]
}>

const FELT = 0x26232c

/**
 * Each guest but the walk-in from the storm: first those who sleep at the inn from the
 * start, then who comes in later, those with a name, in config/named.ts, and last people from
 * the town, who are no guests. The state says who has which: see `look` in
 * state.ts.
 */
export const LODGERS: readonly Lodger[] = [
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
  {
    // Percy Vale, the magician, in a tailcoat and a hat that somebody has sat on
    head: {
      ...{ skin: 0xd9b48a, size: [0.345, 0.306, 0.325], pear: 0.02 },
      lumps: [
        [1, -0.3, 0.2, 0.045, 0.06],
        [-1, -0.2, 0.2, 0.045, 0.06],
        [0, 0.1, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.164, pupil: 0.21 },
      mouth: { wide: 0.14, open: 0.13, hang: 0.03 },
      teeth: [[0.03, 0.054, 0.062, 0.04]],
    },
    top: (head) => {
      const [x, y, z] = head.on([0.12, 1, -0.05])
      const hat = [
        spindle(
          { x: 0, z: 0 },
          [
            [0, 0],
            [0.225, 0],
            [0.23, 0.014],
            [0.135, 0.022],
            [0.13, 0.07],
            [0.142, 0.15],
            [0.134, 0.158],
            [0, 0.16],
          ],
          ...([FELT, 20] as const),
        ),
        // Its band, of the same red as the bow ties of the two
        spindle(
          { x: 0, z: 0 },
          [
            [0.133, 0.024],
            [0.139, 0.028],
            [0.137, 0.058],
            [0.13, 0.062],
          ],
          ...([STAGE_RED, 20] as const),
        ),
      ]
      return [
        ...brows(head, softBrow(0.206, 0.024), ...([0.014, FELT] as const)),
        ...hat.map((shape) => shape.rotateZ(-0.16).translate(x, y - 0.05, z)),
        // A thin moustache, turned up at its ends
        ...SIDES.map((side) =>
          rod(
            [
              head.on([signOf(side) * 0.06, -0.12, 1], 0.012),
              head.on([signOf(side) * 0.3, -0.16, 0.95], 0.014),
              head.on([signOf(side) * 0.5, 0.02, 0.85], 0.02),
            ],
            ...([0.013, FELT, 6] as const),
          ),
        ),
      ]
    },
    night: 0x5a4a86,
    day: (skin) => [
      ...plainClothes(0x33303c, 0x3a3740, 0xf4ead8)(skin),
      ...withBody(bowTie(STAGE_RED)),
      // Its tails, down behind the knees
      ...withCoat(
        SIDES.map((side) =>
          lump(
            [signOf(side) * 0.05, 0.27, -0.085],
            [0.046, 0.14, 0.02],
            0x33303c,
            {
              ...{ sides: 9, rings: 7 },
            },
          ),
        ),
      ),
    ],
  },
  {
    // Edgar, the night porter: bags under his eyes, hair parted with water, a neat moustache
    head: {
      ...{ skin: 0xc9b7a6, size: [0.36, 0.335, 0.33], pear: 0.09 },
      lumps: [
        [1, -0.55, 0.3, 0.05, 0.06],
        [-1, -0.55, 0.3, 0.05, 0.06],
        [0, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.152, pupil: 0.21 },
      mouth: { wide: 0.13, open: 0.12, hang: 0.03 },
      teeth: [[0.0, 0.07, 0.055, 0.02]],
    },
    top: (head) => {
      const [hair, bags] = [0x7d7f88, 0x96867a]
      return [
        ...brows(head, softBrow(0.204, 0.024), ...([0.0125, hair] as const)),
        ...strokes(
          head,
          [
            [
              [0.075, -0.115],
              [0.14, -0.14],
              [0.205, -0.112],
            ],
          ],
          ...([0.007, bags] as const),
        ),
        ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) =>
          rod(
            [
              head.on([0.5, 1, -0.15], 0),
              head.on([0.5 + 0.5 * (x - 0.5), 1, 0.15], 0.008),
              head.on([x, 0.88, 0.35], 0.003),
            ],
            ...([0.034, hair, 6] as const),
          ),
        ),
        ...SIDES.map((side) => {
          const sign = signOf(side)
          return lump(
            head.before(sign * 0.036, -0.128, 0.008),
            ...([[0.044, 0.016, 0.02], hair] as const),
            { tilt: sign * -0.15, sides: 9, rings: 6 },
          )
        }),
      ]
    },
    night: 0xb9c4d6,
    day: dressingGown(0x5a2f4e, 0xb9c4d6),
  },
  // Those with a name, in the order of `CONFIG.named` in src/sim
  {
    // Neil Ostrander: a haircut that is too new, and a coat that is too old
    head: {
      ...{ skin: 0xd9b08c, size: [0.355, 0.34, 0.33], pear: 0.08 },
      lumps: [
        [1, -0.5, 0.2, 0.05, 0.07],
        [-1, -0.5, 0.2, 0.05, 0.07],
        [0.2, -1, 0.3, 0.05, 0.08],
        [0, 0.1, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.16, pupil: 0.2 },
      mouth: { wide: 0.13, open: 0.126, hang: 0.05 },
      teeth: [[0.0, 0.08, 0.06, 0.03]],
    },
    top: (head) => [
      // Worried, up in the middle
      ...brows(head, softBrow(0.206, 0.034), 0.015),
      // Flat on top, and shaved at the sides
      ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) =>
        rod(
          [
            head.on([x, 0.9, -0.5], 0.01),
            head.on([x, 1, -0.05], 0.026),
            head.on([x, 0.92, 0.36], 0.022),
          ],
          ...([0.034, 0x5a4636, 8] as const),
        ),
      ),
    ],
    night: 0x7a8a9c,
    day: longCoat(0x6f6248, 0x4a4640, 0x4a2f26),
  },
  {
    // Carla Ostrander: all in red, with her hair set for it
    head: {
      ...{ skin: 0xf0bfa4, size: [0.35, 0.335, 0.325], pear: -0.02 },
      lumps: [
        [1, -0.3, 0.3, 0.05, 0.06],
        [-1, -0.3, 0.3, 0.05, 0.06],
        [0, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.166, pupil: 0.21 },
      mouth: { wide: 0.15, open: 0.13, hang: 0.03 },
      teeth: [
        [-0.034, 0.06, 0.06, 0.02],
        [0.034, 0.06, 0.06, -0.02],
      ],
    },
    top: (head) => [
      // Down in the middle, as she is not amused
      ...brows(head, softBrow(0.206, -0.024), 0.012),
      // Round her head, from one cheek to the other
      ...(
        [
          [-0.96, 0.0, 0.075],
          [-0.93, 0.45, 0.08],
          [-0.65, 0.85, 0.1],
          [-0.2, 1, 0.1],
          [0.25, 1, 0.105],
          [0.68, 0.83, 0.1],
          [0.93, 0.45, 0.08],
          [0.96, 0.0, 0.075],
        ] as const
      ).map(([x, up, size]) =>
        lump(
          head.on([x, up, -0.15], 0.004),
          ...([[size, 0.85 * size, size], 0x33232b] as const),
          { sides: 10, rings: 7 },
        ),
      ),
    ],
    night: 0xc9a0a8,
    day: longCoat(0xc42f2f, 0x2f2a33, 0x2d292d),
  },
  {
    // Priscilla Oake, magnificent, with white curls, a lily and excellent color: only for
    // her, see `look` in config/keepsakes.ts
    head: {
      ...{ skin: 0xf0a08c, size: [0.355, 0.335, 0.33], pear: 0.06 },
      lumps: [
        [1, -0.4, 0.3, 0.05, 0.06],
        [-1, -0.4, 0.3, 0.05, 0.06],
        [0.2, 0.2, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.16, pupil: 0.21 },
      mouth: { wide: 0.146, open: 0.13, hang: 0.03 },
      teeth: [[-0.02, 0.07, 0.062, 0.03]],
    },
    top: (head) => {
      const [x, y, z] = head.on([0.8, 0.62, 0.35], 0.03)
      const white = 0xf4efe6
      return [
        ...brows(head, softBrow(0.215, 0.03), ...([0.009, 0xb9aa9c] as const)),
        // Piled high, and none out of place
        ...(
          [
            [-0.72, 0.72, 0, 0.075],
            [-0.42, 0.93, 0.12, 0.085],
            [0, 1, 0.16, 0.095],
            [0.42, 0.93, 0.12, 0.085],
            [0.72, 0.72, 0, 0.075],
            [-0.3, 1, -0.3, 0.1],
            [0.3, 1, -0.3, 0.1],
          ] as const
        ).map(([aside, up, out, size]) =>
          lump(
            head.on([aside, up, out], 0.012),
            ...([[size, 0.85 * size, size], white] as const),
            { sides: 8, rings: 6 },
          ),
        ),
        // The lily
        ...Array.from({ length: 6 }, (_, i) => {
          const turn = (i / 6) * 2 * Math.PI
          return lump(
            [x + 0.045 * Math.cos(turn), y + 0.045 * Math.sin(turn), z + 0.02],
            ...([[0.05, 0.02, 0.014], 0xfffdf6] as const),
            { tilt: turn, sides: 6, rings: 4 },
          )
        }),
        lump([x, y, z + 0.034], [0.016, 0.016, 0.03], 0xe8b23c),
      ]
    },
    night: 0xe9dcc8,
    day: spottedDress,
  },
  ...STORY_LODGERS,
  ...TOWN_LODGERS,
  BAKER,
]
