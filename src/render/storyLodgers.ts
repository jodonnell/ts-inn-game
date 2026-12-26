import { lump } from "@/src/shared/render/bodies"
import {
  longCoat,
  plainClothes,
  scratchyBrow,
  softBrow,
} from "@/src/shared/render/clothes"
import { brows } from "@/src/shared/render/heads"
import type { Lodger } from "./lodgers"
import { BRASS, rod } from "@/src/shared/render/shapes"

/*
 * Those who come for the stories that go on over many days, in the order of `STORY_LOOKS` in
 * config/storyPeople.ts.
 */

export const STORY_LODGERS: readonly Lodger[] = [
  {
    // Gordon Pell: a tan, a moustache, and three hairs that he combs across
    head: {
      ...{ skin: 0xe09a62, size: [0.365, 0.325, 0.34], pear: 0.14 },
      lumps: [
        [1, -0.6, 0.3, 0.06, 0.08],
        [-1, -0.6, 0.3, 0.06, 0.08],
        [0, 0.1, -1, 0.05, 0.1],
      ],
      ...{ eye: 0.156, pupil: 0.2 },
      mouth: { wide: 0.15, open: 0.12, hang: 0.04 },
      teeth: [[0.02, 0.09, 0.06, 0.02]],
    },
    top: (head) => [
      ...brows(head, scratchyBrow, 0.016),
      ...[-0.1, 0.1, 0.3].map((z) =>
        rod(
          [
            head.on([-0.8, 0.62, z], 0.008),
            head.on([-0.2, 1, z], 0.016),
            head.on([0.7, 0.72, z], 0.01),
          ],
          ...([0.014, 0x3a2a20, 6] as const),
        ),
      ),
      ...[-1, 1].map((side) =>
        lump(
          head.on([0.17 * side, -0.24, 1], 0.012),
          ...([[0.062, 0.022, 0.024], 0x3a2a20] as const),
          { tilt: -0.3 * side, sides: 8, rings: 5 },
        ),
      ),
    ],
    night: 0x8c2f4a,
    day: longCoat(0xb99a5e, 0x4a4038, 0x2f2320),
  },
  {
    // Bianca: a sharp black bob, a trouser suit, and Helen's earrings
    head: {
      ...{ skin: 0xc98f6b, size: [0.34, 0.345, 0.32], pear: -0.04 },
      lumps: [
        [1, -0.3, 0.3, 0.04, 0.06],
        [-1, -0.3, 0.3, 0.04, 0.06],
      ],
      ...{ eye: 0.166, pupil: 0.2 },
      mouth: { wide: 0.12, open: 0.12, hang: 0.02 },
      teeth: [[0, 0.09, 0.05, 0]],
    },
    top: (head) => [
      ...brows(head, softBrow(0.2, -0.01), 0.011),
      ...(
        [
          [-0.98, -0.35, 0.07],
          [-0.98, 0.1, 0.085],
          [-0.8, 0.65, 0.105],
          [-0.3, 0.98, 0.11],
          [0.3, 0.98, 0.11],
          [0.8, 0.65, 0.105],
          [0.98, 0.1, 0.085],
          [0.98, -0.35, 0.07],
        ] as const
      ).map(([x, up, size]) =>
        lump(
          head.on([x, up, -0.05], 0.004),
          ...([[0.8 * size, size, size], 0x17141c] as const),
          { sides: 10, rings: 7 },
        ),
      ),
      ...[-1, 1].map((side) =>
        lump(
          head.on([0.93 * side, -0.62, 0.42], 0.03),
          ...([[0.026, 0.034, 0.026], BRASS] as const),
          { sides: 8, rings: 6 },
        ),
      ),
    ],
    night: 0x4f6f7a,
    day: plainClothes(0x2b2a3a, 0x24232f, 0xf1ede4),
  },
  {
    // Helen Pell: a grey bun, a good coat, and nothing in her ears
    head: {
      ...{ skin: 0xf0c8ac, size: [0.35, 0.335, 0.325], pear: 0.04 },
      lumps: [
        [1, -0.45, 0.3, 0.05, 0.06],
        [-1, -0.45, 0.3, 0.05, 0.06],
      ],
      ...{ eye: 0.156, pupil: 0.19 },
      mouth: { wide: 0.125, open: 0.126, hang: 0.03 },
      teeth: [[0, 0.09, 0.05, 0]],
    },
    top: (head) => [
      ...brows(head, softBrow(0.204, 0.014), 0.011),
      ...(
        [
          [-0.8, 0.6, 0, 0.09],
          [-0.35, 0.95, 0, 0.1],
          [0.35, 0.95, 0, 0.1],
          [0.8, 0.6, 0, 0.09],
          [0, 1, -0.45, 0.13],
        ] as const
      ).map(([x, up, z, size]) =>
        lump(
          head.on([x, up, z], 0.008),
          ...([[size, 0.8 * size, size], 0xa9a4a6] as const),
          { sides: 10, rings: 7 },
        ),
      ),
    ],
    night: 0xb8c4d8,
    day: longCoat(0x4d6a63, 0x3a3a40, 0x33262a),
  },
  {
    // Ida Thripp: white wisps, a hat that isn't hers, round glasses, and one coat over another
    head: {
      ...{ skin: 0xe8bfa6, size: [0.355, 0.32, 0.33], pear: 0.1 },
      lumps: [
        [1, -0.5, 0.3, 0.06, 0.07],
        [-1, -0.5, 0.3, 0.06, 0.07],
      ],
      ...{ eye: 0.17, pupil: 0.18 },
      mouth: { wide: 0.115, open: 0.12, hang: 0.045 },
      teeth: [[0.03, 0.07, 0.05, 0]],
    },
    top: (head) => [
      ...brows(head, softBrow(0.22, 0.02), 0.01),
      ...(
        [
          [-0.95, 0.25, 0.1, 0.09],
          [-0.85, 0.62, -0.1, 0.08],
          [0.95, 0.25, 0.1, 0.09],
          [0.85, 0.62, -0.1, 0.08],
          [0, 0.4, -1, 0.13],
        ] as const
      ).map(([x, up, z, size]) =>
        lump(
          head.on([x, up, z], 0.006),
          ...([[size, 0.85 * size, size], 0xf1efe9] as const),
          { sides: 9, rings: 6 },
        ),
      ),
      lump(
        head.on([0.1, 1, 0], 0.01),
        ...([[0.27, 0.035, 0.25], 0x7a3f5c] as const),
        { tilt: -0.12, sides: 16, rings: 6 },
      ),
      lump(
        head.on([0.1, 1, 0], 0.035),
        ...([[0.16, 0.07, 0.15], 0x8c4a6a] as const),
        { tilt: -0.12, sides: 14, rings: 8 },
      ),
    ],
    night: 0xe6d9ea,
    day: longCoat(0x7d6a8f, 0xb98a3e, 0x4a3a2c),
  },
  {
    // Prudence Tull: red hair in a tight knot with two pens in it, and everything buttoned up
    head: {
      ...{ skin: 0xf3d3bf, size: [0.35, 0.335, 0.32], pear: -0.02 },
      lumps: [
        [1, -0.4, 0.3, 0.03, 0.05],
        [-1, -0.4, 0.3, 0.03, 0.05],
      ],
      ...{ eye: 0.162, pupil: 0.17 },
      mouth: { wide: 0.12, open: 0.122, hang: 0.02 },
      teeth: [[0, 0.09, 0.05, 0]],
    },
    top: (head) => [
      ...brows(head, softBrow(0.226, -0.02), 0.012),
      ...(
        [
          [-0.85, 0.55, 0, 0.085],
          [-0.35, 0.95, 0, 0.09],
          [0.35, 0.95, 0, 0.09],
          [0.85, 0.55, 0, 0.085],
          [0, 0.95, -0.55, 0.13],
        ] as const
      ).map(([x, up, z, size]) =>
        lump(
          head.on([x, up, z], 0.004),
          ...([[size, 0.8 * size, size], 0x9c3f24] as const),
          { sides: 10, rings: 7 },
        ),
      ),
      ...[-1, 1].map((side) =>
        rod(
          [
            head.on([-0.5 * side, 0.9, -0.55], 0.16),
            head.on([0.5 * side, 0.9, -0.55], 0.1),
          ],
          ...([0.012, side > 0 ? 0x2f5aa8 : 0xe8c33c, 6] as const),
        ),
      ),
    ],
    night: 0xc9d6c0,
    day: plainClothes(0x3c4f45, 0x2c3a33, 0xe9e2d0),
  },
  {
    // Mr. Crewe: tall, bald and pale, with a chain that a watch hangs on
    head: {
      ...{ skin: 0xdcc7b4, size: [0.355, 0.348, 0.325], pear: 0.02 },
      lumps: [
        [1, -0.65, 0.2, 0.05, 0.07],
        [-1, -0.65, 0.2, 0.05, 0.07],
      ],
      ...{ eye: 0.142, pupil: 0.15 },
      mouth: { wide: 0.13, open: 0.125, hang: 0.045 },
      teeth: [[0, 0.08, 0.05, 0]],
    },
    top: (head) => [
      ...brows(head, scratchyBrow, 0.02),
      ...[-1, 1].map((side) =>
        lump(
          head.on([0.98 * side, -0.05, -0.1], 0.006),
          ...([[0.05, 0.1, 0.09], 0x8f8c88] as const),
          { sides: 8, rings: 6 },
        ),
      ),
    ],
    night: 0x777b88,
    day: longCoat(0x23242b, 0x1b1c22, 0x111114),
  },
  {
    // Dot Marsh: short gray curls under a flat cap, a red nose, and a coat for all weathers
    head: {
      ...{ skin: 0xd99a80, size: [0.36, 0.32, 0.33], pear: 0.08 },
      lumps: [
        [1, -0.5, 0.3, 0.06, 0.08],
        [-1, -0.5, 0.3, 0.06, 0.08],
      ],
      ...{ eye: 0.15, pupil: 0.2 },
      mouth: { wide: 0.146, open: 0.13, hang: 0.03 },
      teeth: [[0.02, 0.09, 0.06, 0]],
    },
    top: (head) => [
      ...brows(head, scratchyBrow, 0.014),
      ...(
        [
          [-0.95, 0.3, 0.1, 0.075],
          [-0.9, 0.55, -0.2, 0.08],
          [0.95, 0.3, 0.1, 0.075],
          [0.9, 0.55, -0.2, 0.08],
          [0, 0.4, -1, 0.11],
        ] as const
      ).map(([x, up, z, size]) =>
        lump(
          head.on([x, up, z], 0.006),
          ...([[size, 0.85 * size, size], 0x8d8f94] as const),
          { sides: 9, rings: 6 },
        ),
      ),
      lump(
        head.on([0, 1, 0], 0.02),
        ...([[0.25, 0.06, 0.24], 0x4b5a3c] as const),
        { sides: 14, rings: 7 },
      ),
      lump(
        head.on([0, 0.86, 0.75], 0.02),
        ...([[0.17, 0.018, 0.1], 0x3c4930] as const),
        { sides: 12, rings: 5 },
      ),
    ],
    night: 0xd8c48a,
    day: longCoat(0x5c6b4a, 0x3b3a34, 0x2c241e),
  },
]
