import {
  lump,
  onCut,
  piece,
  shade,
  SUIT,
  withBody,
} from "@/src/shared/render/bodies"
import { buttons, plainClothes, softBrow } from "@/src/shared/render/clothes"
import { brows, type Head } from "@/src/shared/render/heads"
import {
  BRASS,
  glazed,
  polished,
  rod,
  spindle,
} from "@/src/shared/render/shapes"
import type { Lodger } from "./lodgers"

/* Five guests who come back as themselves, each with something on that nobody else has. */

/** A strap from one shoulder to the other hip, in front and at the back. */
const strap = (color: number, wide = 0.03) =>
  piece(
    SUIT,
    [28, 1],
    (u, v) => {
      const round = (2 * u - 1) * Math.PI
      return [round, 0.56 + 0.13 * Math.cos(round + 1.9) + (v - 0.5) * wide]
    },
    ...([0.016, color] as const),
  )

/** A tie from the neck down, with stripes across. */
const tie = (color: number, stripe: number) => [
  piece(
    SUIT,
    [2, 6],
    (u, v) => [
      (2 * u - 1) * (v > 0.9 ? 0.13 : 0.32 - 0.15 * v),
      0.43 + v * 0.27,
    ],
    ...([0.012, color] as const),
  ),
  ...[0.47, 0.54, 0.61].map((up) =>
    piece(
      SUIT,
      [2, 1],
      (u, v) => [(2 * u - 1) * 0.24, up + v * 0.022 + u * 0.02],
      ...([0.016, stripe] as const),
    ),
  ),
  lump([0, 0.706, 0.088], [0.026, 0.022, 0.018], shade(color, 0.8)),
]

/** Hair that lies flat, parted at one side, over the top of a head. */
const combed = (head: Head, color: number, part: number) => [
  lump(
    head.on([part * 0.25, 0.9, -0.4], -0.11),
    ...([[0.31, 0.17, 0.27], color] as const),
    { tilt: -part * 0.16, sides: 14, rings: 8 },
  ),
  lump(
    head.on([-part * 0.7, 0.72, 0.05], -0.03),
    ...([[0.13, 0.065, 0.2], color] as const),
    { tilt: part * 0.7, sides: 10, rings: 6 },
  ),
]

/** Silas Grieve, who keeps a lighthouse: a yellow hat for the rain, and a beard like a broom. */
const silas: Lodger = {
  head: {
    ...{ skin: 0xb9785c, size: [0.35, 0.345, 0.33], pear: 0.05 },
    lumps: [[0, -0.15, 1, 0.05, 0.05]],
    // He looks into the light, or for it.
    ...{ eye: 0.128, pupil: 0.24 },
    mouth: { wide: 0.13, open: 0.13, hang: 0.03 },
    teeth: [],
  },
  top: (head) => {
    const [x, y, z] = head.on([0, 1, -0.05])
    const [oilskin, beard] = [0xe2ad2f, 0xb9aa92]
    return [
      ...brows(head, softBrow(0.15, -0.03), ...([0.03, beard] as const)),
      ...[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((side, i) =>
        lump(
          head.on([side, -0.9 + 0.3 * side * side, 0.7], 0.012),
          [0.05, 0.13 + 0.02 * (i % 2), 0.05],
          i % 2 ? beard : shade(beard, 0.86),
          { tilt: side * 0.55, sides: 7, rings: 6 },
        ),
      ),
      // Its brim is longer at the back, for the rain to run off.
      spindle(
        { x: 0, z: 0 },
        [
          [0.215, -0.1],
          [0.32, -0.135],
          [0.325, -0.12],
          [0.225, -0.07],
          [0.205, 0.02],
          [0.15, 0.062],
          [0, 0.075],
        ],
        ...([oilskin, 22] as const),
      )
        .rotateX(-0.12)
        .translate(x, y, z - 0.03),
    ]
  },
  night: 0x5f7f94,
  day: (skin) => [
    ...plainClothes(0x2f4a63, 0x3f3b3a, 0x274056)(skin),
    ...withBody(
      // Knitted by somebody who had a whole winter for it
      [-0.75, -0.35, 0.35, 0.75].flatMap((round) =>
        [0.4, 0.45, 0.5, 0.55, 0.6].map((up, i) =>
          lump(
            onCut(SUIT, round + (i % 2 ? 0.05 : -0.05), up, 0.002),
            ...([[0.015, 0.03, 0.01], 0x44637f] as const),
            { turn: round, tilt: i % 2 ? 0.4 : -0.4, sides: 5, rings: 4 },
          ),
        ),
      ),
    ),
  ],
}

/** Kevin Strand, who sells clocks: a bright tie, and a case with some of them on it. */
const kevin: Lodger = {
  head: {
    ...{ skin: 0xe0b394, size: [0.355, 0.342, 0.325], pear: -0.02 },
    lumps: [
      [1, -0.05, 0, 0.05, 0.08],
      [-1, -0.05, 0, 0.05, 0.08],
    ],
    ...{ eye: 0.17, pupil: 0.15 },
    mouth: { wide: 0.17, open: 0.12, hang: -0.02 },
    teeth: [
      [-0.045, 0.05, 0.03, 0],
      [0.005, 0.05, 0.03, 0],
      [0.055, 0.045, 0.03, 0],
    ],
  },
  top: (head) => [
    ...brows(head, softBrow(0.225, 0.02), ...([0.013, 0x4a2f22] as const)),
    ...combed(head, 0x4a2f22, 1),
    // It wants to stand up, whatever he does.
    rod(
      [
        head.on([0.1, 1, -0.3], 0.04),
        head.on([0.14, 1, -0.4], 0.055),
        head.on([0.26, 1, -0.4], 0.075),
      ],
      ...([0.018, 0x4a2f22] as const),
    ),
  ],
  night: 0xd8a23a,
  day: (skin) => {
    const [x, z] = [0.155, 0.035]
    const clock = (up: number, along: number, hands: number) => [
      polished(
        lump(
          [x + 0.047, up, z + along],
          [0.012, 0.036, 0.036],
          ...([BRASS, { sides: 10, rings: 6 }] as const),
        ),
      ),
      lump([x + 0.054, up, z + along], [0.009, 0.028, 0.028], 0xfbf6e6, {
        ...{ sides: 10, rings: 6 },
      }),
      rod(
        [
          [
            x + 0.065,
            up + 0.02 * Math.cos(hands),
            z + along + 0.02 * Math.sin(hands),
          ],
          [x + 0.065, up, z + along],
          [x + 0.065, up + 0.012, z + along],
        ],
        ...([0.004, 0x2a2430] as const),
      ),
    ]
    return [
      ...plainClothes(0x8a8f98, 0x565a64, 0xf6f0e2)(skin),
      ...withBody([
        ...tie(0xe0552f, 0xf3c33c),
        strap(0x4e2f20),
        lump([x, 0.37, z], [0.05, 0.1, 0.13], 0x7a4a2c, {
          ...{ sides: 4, rings: 4, turn: 0 },
        }),
        lump([x, 0.37, z], [0.052, 0.082, 0.115], 0x8c5836, {
          ...{ sides: 12, rings: 8 },
        }),
        ...clock(0.385, 0.045, 2),
        ...clock(0.36, -0.045, 4),
      ]),
    ]
  },
}

/** Judith Sparrow, who travels with a plant: a raincoat, and Leonard in his pot in front of her. */
const judith: Lodger = {
  head: {
    ...{ skin: 0xa9bd92, size: [0.35, 0.325, 0.33], pear: 0.08 },
    lumps: [],
    ...{ eye: 0.166, pupil: 0.22 },
    mouth: { wide: 0.13, open: 0.13, hang: 0.03 },
    teeth: [],
  },
  top: (head) => {
    const hair = 0x8d8a92
    return [
      ...brows(head, softBrow(0.205, 0.035), ...([0.012, hair] as const)),
      lump(
        head.on([0, 0.85, -0.45], -0.11),
        ...([[0.325, 0.18, 0.27], hair] as const),
        { sides: 14, rings: 8 },
      ),
      // Two buns, for not one hair to fall on him
      ...[-1, 1].map((side) =>
        lump(
          head.on([side * 0.9, 0.5, -0.35], 0.045),
          ...([[0.085, 0.085, 0.08], shade(hair, 0.9)] as const),
          { sides: 10, rings: 8 },
        ),
      ),
    ]
  },
  night: 0x7fa3a0,
  day: (skin) => {
    const [coat, z] = [0x3f8f86, 0.185]
    const leaf = (turn: number, up: number, far: number) =>
      lump(
        [Math.sin(turn) * far, up, z + Math.cos(turn) * far * 0.6],
        ...([[0.036, 0.075, 0.014], turn > 0 ? 0x5c9a3e : 0x4a8436] as const),
        { turn, tilt: -Math.sin(turn) * 0.8, sides: 8, rings: 6 },
      )
    return [
      ...plainClothes(coat, 0x51485a, 0x337a72)(skin),
      ...withBody([
        ...buttons(SUIT, [0.38, 0.64]),
        strap(0xd8c9a2, 0.04),
        glazed(
          spindle(
            { x: 0, z },
            [
              [0, 0.42],
              [0.055, 0.42],
              [0.078, 0.51],
              [0.09, 0.512],
              [0.09, 0.535],
              [0.074, 0.536],
              [0, 0.53],
            ],
            ...([0xc8643c, 14] as const),
          ),
        ),
        rod(
          [
            [0, 0.52, z],
            [0.01, 0.58, z],
            [-0.005, 0.63, z + 0.01],
          ],
          ...([0.009, 0x5c7a3a] as const),
        ),
        ...[leaf(-1.2, 0.585, 0.055), leaf(1.2, 0.6, 0.055)],
        ...[leaf(-0.2, 0.61, 0.06), leaf(0.5, 0.64, 0.035)],
        // He isn't well: this one hangs.
        leaf(2.2, 0.555, 0.085),
      ]),
    ]
  },
}

/** Hugo Lamb, on his own for the first time: ironed all over, with his name on his chest. */
const hugo: Lodger = {
  head: {
    ...{ skin: 0xf0c6b4, size: [0.345, 0.33, 0.33], pear: 0.13 },
    lumps: [
      [1, 0, 0, 0.055, 0.075],
      [-1, 0, 0, 0.055, 0.075],
    ],
    ...{ eye: 0.17, pupil: 0.24 },
    mouth: { wide: 0.13, open: 0.13, hang: 0.03 },
    teeth: [],
  },
  top: (head) => [
    ...brows(head, softBrow(0.235, 0.045), ...([0.01, 0xc98f4a] as const)),
    ...combed(head, 0xd9a45c, -1),
  ],
  night: 0xa9c4e2,
  day: (skin) => [
    ...plainClothes(0x9fc0dc, 0x7a6a58, 0xfbf6e6)(skin),
    ...withBody([
      // Buttoned up to the top
      ...[0.42, 0.5, 0.58, 0.66].map((up) =>
        lump(onCut(SUIT, 0, up, 0.006), [0.012, 0.012, 0.008], 0xfbf6e6, {
          ...{ sides: 7, rings: 5 },
        }),
      ),
      // Sewn on by his mother
      piece(
        SUIT,
        [3, 1],
        (u, v) => [0.28 + u * 0.75, 0.56 + v * 0.055],
        ...([0.012, 0xfbf6e6] as const),
      ),
      ...[0.575, 0.592].map((up, i) =>
        piece(
          SUIT,
          [3, 1],
          (u, v) => [0.36 + u * (0.58 - 0.2 * i), up + v * 0.008],
          ...([0.016, 0xb03a26] as const),
        ),
      ),
      // A mitten on a string, so as not to lose it
      rod(
        [
          onCut(SUIT, -0.7, 0.7, 0.014),
          onCut(SUIT, -0.85, 0.56, 0.02),
          onCut(SUIT, -0.9, 0.46, 0.02),
        ],
        ...([0.005, 0xb03a26] as const),
      ),
      lump(onCut(SUIT, -0.9, 0.43, 0.028), [0.03, 0.04, 0.02], 0xb03a26, {
        ...{ turn: -0.9, sides: 9, rings: 7 },
      }),
    ]),
  ],
}

/** Stanley Ogg, who knows the owner: a wine-red blazer with the crest of a restaurant. */
const stanley: Lodger = {
  head: {
    ...{ skin: 0xd18a78, size: [0.385, 0.33, 0.345], pear: 0.14 },
    lumps: [
      [1, -0.1, 0.1, 0.05, 0.08],
      [-1, -0.1, 0.1, 0.05, 0.08],
      [0, -0.2, 1, 0.055, 0.06],
    ],
    ...{ eye: 0.142, pupil: 0.18 },
    mouth: { wide: 0.17, open: 0.13, hang: 0.01 },
    teeth: [[-0.04, 0.05, 0.05, 0]],
  },
  top: (head) => {
    const silver = 0xd9d4cc
    return [
      ...brows(head, softBrow(0.19, -0.02), ...([0.024, silver] as const)),
      // What there is of it goes all the way round, and is brought forward.
      ...[-1, 1].flatMap((side) =>
        [-0.75, -0.35, 0.02].map((z, i) =>
          lump(
            head.on([side, 0.3 - 0.06 * i, z], -0.004),
            ...([[0.05, 0.095, 0.085], silver] as const),
            { sides: 9, rings: 7 },
          ),
        ),
      ),
      ...[-0.2, 0, 0.2].map((z) =>
        rod(
          [
            head.on([-0.75, 0.75, z], 0.006),
            head.on([0, 1, z * 0.8], 0.008),
            head.on([0.6, 0.85, z + 0.05], 0.006),
          ],
          ...([0.014, silver] as const),
        ),
      ),
    ]
  },
  night: 0x7a2f42,
  day: (skin) => {
    const [cloth, lapel] = [0x8a2f45, 0x6b2234]
    return [
      ...plainClothes(cloth, 0xd8cbb0, 0xf6f0e2)(skin),
      ...withBody([
        ...[-1, 1].map((side) =>
          piece(
            SUIT,
            [2, 4],
            (u, v) => [side * (0.08 + v * 0.42 + u * 0.24), 0.48 + v * 0.22],
            ...([0.014, lapel] as const),
          ),
        ),
        ...buttons(SUIT, [0.38, 0.45], 0.1),
        // The crest: a fork and a knife under something like a crown
        polished(
          lump(
            onCut(SUIT, 0.72, 0.56, 0.014),
            ...([[0.032, 0.04, 0.008], BRASS] as const),
            { turn: 0.72, sides: 6, rings: 5 },
          ),
        ),
        lump(
          onCut(SUIT, 0.72, 0.56, 0.02),
          ...([[0.02, 0.026, 0.006], 0x2f4a63] as const),
          { turn: 0.72, sides: 6, rings: 5 },
        ),
        // And a handkerchief out of the other pocket
        lump(onCut(SUIT, -0.72, 0.585, 0.014), [0.03, 0.022, 0.01], 0xf6f0e2, {
          ...{ turn: -0.72, tilt: 0.3, sides: 5, rings: 4 },
        }),
      ]),
    ]
  },
}

/** In the order of `arrivals.ofTheirOwn` in the config. */
export const COMING_BACK = { silas, kevin, judith, hugo, stanley }
