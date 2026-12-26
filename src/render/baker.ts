import { lump, withBody } from "./bodies"
import { buttons, COAT, plainClothes, softBrow } from "./clothes"
import { brows } from "./heads"
import type { Lodger } from "./lodgers"
import { spindle } from "./shapes"

const LINEN = 0xf6f0e2

/** Basil Crumb, the baker of the town: all in white, with flour in the moustache. */
export const BAKER: Lodger = {
  head: {
    ...{ skin: 0xeab391, size: [0.375, 0.325, 0.345], pear: 0.1 },
    lumps: [],
    ...{ eye: 0.156, pupil: 0.2 },
    mouth: { wide: 0.12, open: 0.11, hang: 0.03 },
    teeth: [],
  },
  top: (head) => {
    const { x, y, z } = (([x, y, z]) => ({ x, y, z }))(head.on([0, 1, -0.05]))
    return [
      ...brows(head, softBrow(0.2, 0.02), ...([0.016, 0x8a6a4a] as const)),
      // A moustache with flour in it
      ...[-1, 1].map((side) =>
        lump(
          head.on([side * 0.22, -0.2, 1], 0.03),
          ...([[0.09, 0.034, 0.035], 0xb89a78] as const),
          { tilt: -side * 0.35, sides: 10, rings: 6 },
        ),
      ),
      // A cap as high as they are proud of it
      spindle(
        { x, z },
        [
          [0.2, y - 0.06],
          [0.205, y + 0.05],
          [0.26, y + 0.09],
          [0.27, y + 0.17],
          [0.19, y + 0.23],
          [0, y + 0.24],
        ],
        ...([LINEN, 18] as const),
      ),
    ]
  },
  night: 0xd8dfe6,
  day: (skin) => [
    ...plainClothes(LINEN, 0x6f7a8c, 0xc9463c)(skin),
    ...withBody(buttons(COAT, [0.46, 0.55, 0.64])),
  ],
}
