import type { Piece } from "./kinds"
import type { Row } from "./things"

/*
 * What one comes by on the ways through the forest of twisted.ts: small things, each left there by
 * somebody. They never move, so that two who talk can go by them: "I'm at the piano."
 */

/** From the corner that is towards the way: so far along it, and so far from it, up to 3 tiles. */
type Set = Readonly<{ long: number; deep: number; rows: readonly Row[] }>

/** Beside ways that go east. */
const EAST: readonly Set[] = [
  {
    ...{ long: 6.2, deep: 2.4 },
    rows: [
      ["car", 0, 0.3, 3.9, 1.9, "e"],
      ["suitcases", 4.8, 0.8, 1.4, 1],
    ],
  },
  {
    ...{ long: 5, deep: 1.6 },
    rows: [
      ["gravestone", 0, 0.2, 0.9, 0.4],
      ["gravestone", 1.7, 0.2, 0.9, 0.4],
      ["flowerbed", 3, 0.2, 2, 0.8],
    ],
  },
  {
    ...{ long: 6.8, deep: 2.4 },
    rows: [
      ["caravan", 0, 0, 4.4, 2.2, "s"],
      ["campfire", 5.6, 1, 1.1, 1.1],
    ],
  },
  {
    ...{ long: 5, deep: 1.8 },
    rows: [
      ["piano", 0, 0.2, 1.8, 0.8, "s"],
      ["crateSeat", 0.6, 1.6, 0.6, 0.6],
      ["suitcases", 3.6, 0.4, 1.4, 1],
    ],
  },
  {
    ...{ long: 5.4, deep: 1.4 },
    rows: [
      ["bench", 0, 0.4, 2, 0.7],
      ["booth", 2.8, 0, 1.1, 1.1],
      ["bin", 4.6, 0.2, 0.8, 0.8],
    ],
  },
  {
    ...{ long: 6.6, deep: 2.2 },
    rows: [
      ["van", 0, 0, 4.4, 2.2, "e"],
      ["barrels", 5.4, 0.6, 1.1, 1.1],
    ],
  },
  {
    ...{ long: 4.6, deep: 2 },
    rows: [
      ["sofa", 0, 0.2, 2.2, 0.8],
      ["table", 3.2, 0.4, 1, 1],
    ],
  },
  {
    ...{ long: 5.2, deep: 2.6 },
    rows: [
      ["kiosk", 0, 0, 2.6, 2.4],
      ["trolley", 3.6, 1, 1.4, 0.9],
    ],
  },
]
/** Beside ways that go south: here x is how far it is from the way. */
const SOUTH: readonly Set[] = [
  {
    ...{ long: 5.6, deep: 1.9 },
    rows: [
      ["car", 0, 0, 1.9, 3.9, "n"],
      ["suitcases", 0.4, 4.6, 1, 1],
    ],
  },
  {
    ...{ long: 4.6, deep: 1.6 },
    rows: [
      ["logPile", 0.2, 0, 1.2, 3.4, "e"],
      ["stump", 0.4, 3.8, 0.9, 0.9],
    ],
  },
  {
    ...{ long: 2, deep: 1.4 },
    rows: [["statue", 0.2, 0.4, 1, 1]],
  },
  {
    ...{ long: 6.4, deep: 2.2 },
    rows: [
      ["van", 0, 0, 2.2, 4.4, "n"],
      ["pram", 0.6, 5.6, 1, 0.7],
    ],
  },
  {
    ...{ long: 4.4, deep: 1.8 },
    rows: [
      ["campfire", 0.4, 0, 1.1, 1.1],
      ["crates", 0, 2.6, 1.8, 1.6],
    ],
  },
  {
    ...{ long: 4, deep: 1.4 },
    rows: [
      ["bench", 0.2, 0, 0.7, 2, "e"],
      ["postbox", 0.2, 3, 0.7, 0.7],
    ],
  },
]

/** They stand so far from the middle of a way, on either side. */
const OFF = 2.8

/** What stands beside the ways with these middles, `pitch` apart, in tiles of the forest. */
export const waysides = (
  lanes: readonly number[],
  pitch: number,
): Readonly<{ rows: readonly Row[]; areas: readonly Piece[] }> => {
  const [rows, areas]: [Row[], Piece[]] = [[], []]
  let i = 0
  for (const [n, lane] of lanes.entries())
    for (const [m, from] of lanes.slice(0, -1).entries())
      for (const isEast of [true, false]) {
        const all = isEast ? EAST : SOUTH
        const { long, deep, rows: own } = all[(n * 3 + m) % all.length]
        i += 1
        // In the first or in the second half, as the way into a slot is between them
        const along = from + (i % 4 < 2 ? 8 : pitch / 2 + 5)
        const across = lane + (i % 3 === 0 ? -OFF - deep : OFF)
        const [x, y] = isEast ? [along, across] : [across, along]
        areas.push({
          ...{ x, y },
          ...{ width: isEast ? long : deep, depth: isEast ? deep : long },
        })
        for (const [kind, byX, byY, ...rest] of own)
          rows.push([kind, x + byX, y + byY, ...rest])
      }
  return { rows, areas }
}
