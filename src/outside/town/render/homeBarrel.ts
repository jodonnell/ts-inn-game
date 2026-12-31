import { PAINT } from "./building"
import type { Make } from "./streetThings"

/*
 * The barrel beside the front door, under the gutter of the manager's room. It has always stood
 * there. Once it is built up there is a pipe from the gutter to it, and water in it.
 */

const P = PAINT
/** How high it is, and how wide at its top. */
const [HIGH, WIDE] = [0.95, 0.31]
/** Where the water is at the least, and at the most. */
const WATER = { low: 0.45, high: 0.9 }

/** Without its lid, so that one sees into it from above. */
export const rainBarrel: Make = ({ m }) => {
  m.with({ layer: "planks" }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [WIDE - 0.01, 0],
        [WIDE + 0.05, HIGH / 2],
        [WIDE, HIGH],
        [WIDE - 0.05, HIGH],
        [WIDE - 0.05, WATER.low - 0.05],
      ],
      ...([0x8a5f38, 14] as const),
    )
    m.lathe(
      [0, WATER.low - 0.05, 0],
      [
        [WIDE - 0.05, 0],
        [0, 0.001],
      ],
      ...([P.dark, 14] as const),
    )
  })
  m.with({ gloss: 0.6 }, () => {
    for (const y of [0.16, 0.7])
      m.lathe(
        [0, y, 0],
        [
          [WIDE + 0.035, 0],
          [WIDE + 0.03, 0.07],
        ],
        ...([P.iron, 14] as const),
      )
  })
}
