import { chance } from "@/src/outside/combat/sim/yard/chance"

/*
 * What the code of the diner's door is made of. Two clues stand in the town, each of four things in a
 * row, and only who walks sees them. Of what kinds they are is another pair on each day, and each pair is solved
 * in a way of its own, with something that only the pilot has.
 */

/** Painted signs, coloured boxes, piles of crates and painted arrows: in this order in each pair. */
export const CLUES = ["signs", "colours", "piles", "arrows"] as const
export type ClueKind = (typeof CLUES)[number]

export const SIGNS = ["eye", "moon", "hook", "waves", "fork", "star"] as const
export const COLOURS = ["red", "yellow", "green", "blue"] as const
/** As who looks sees them, by the clock */
export const ARROWS = ["up", "right", "down", "left"] as const
export const MOST_IN_PILE = 4
const STEPS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const
const DIGITS = 9
export const LONG = 4

/** The board that the signs stand on, with digits also around them. */
export const BOARD = { width: 5, height: 4, signsAcross: 3 } as const
export const placeOfSign = (sign: number) => ({
  x: 1 + (sign % BOARD.signsAcross),
  y: 1 + Math.floor(sign / BOARD.signsAcross),
})
/** How wide and high the board is that one walks on. */
export const WALK = 5
const MIDDLE = { x: (WALK - 1) / 2, y: (WALK - 1) / 2 }

export type Puzzle = Readonly<{
  kinds: readonly [ClueKind, ClueKind]
  /** The four of each. Signs, colours and arrows go by their number, and piles by how many are in them. */
  shows: readonly [readonly number[], readonly number[]]
  /** The digits that the pilot has. */
  table: readonly number[]
}>

type Way = Readonly<{
  /** How many digits there are, and up to which. */
  digits: number
  most?: number
  /** So many of them in a row are all different. */
  apart?: number
  solve: (
    one: readonly number[],
    other: readonly number[],
    table: readonly number[],
  ) => readonly number[]
}>
const each =
  (at: (one: number, other: number, table: readonly number[]) => number) =>
  (
    one: readonly number[],
    other: readonly number[],
    table: readonly number[],
  ) =>
    one.map((first, i) => at(first, other[i], table))

/** Where a walk stops, or null if it leaves the board. */
const stopsOf = (
  piles: readonly number[],
  arrows: readonly number[],
): readonly Readonly<{ x: number; y: number }>[] => {
  let at = MIDDLE
  return piles.map((many, i) => {
    const [x, y] = STEPS[arrows[i]]
    return (at = { x: at.x + x * many, y: at.y + y * many })
  })
}
const isOnWalk = ({ x, y }: Readonly<{ x: number; y: number }>) =>
  x >= 0 && y >= 0 && x < WALK && y < WALK

export type PairId =
  | "signs colours"
  | "signs piles"
  | "signs arrows"
  | "colours piles"
  | "colours arrows"
  | "piles arrows"
export const PUZZLES: Readonly<Record<PairId, Way>> = {
  "signs colours": {
    ...{ digits: SIGNS.length * COLOURS.length, apart: COLOURS.length },
    solve: each((sign, colour, table) => table[sign * COLOURS.length + colour]),
  },
  "signs piles": {
    ...{ digits: SIGNS.length, most: DIGITS - MOST_IN_PILE },
    solve: each((sign, many, table) => table[sign] + many),
  },
  "signs arrows": {
    digits: BOARD.width * BOARD.height,
    solve: each((sign, arrow, table) => {
      const { x, y } = placeOfSign(sign)
      const [right, down] = STEPS[arrow]
      return table[(y + down) * BOARD.width + x + right]
    }),
  },
  "colours piles": {
    ...{ digits: COLOURS.length * MOST_IN_PILE, apart: MOST_IN_PILE },
    solve: each(
      (colour, many, table) => table[colour * MOST_IN_PILE + many - 1],
    ),
  },
  "colours arrows": {
    ...{ digits: COLOURS.length * ARROWS.length, apart: ARROWS.length },
    solve: each(
      (colour, arrow, table) => table[colour * ARROWS.length + arrow],
    ),
  },
  "piles arrows": {
    digits: WALK * WALK,
    solve: (piles, arrows, table) =>
      stopsOf(piles, arrows).map(({ x, y }) => table[y * WALK + x]),
  },
}
const PAIRS = Object.keys(PUZZLES) as readonly PairId[]
export const pairOf = ({ kinds }: Pick<Puzzle, "kinds">): PairId =>
  `${kinds[0]} ${kinds[1]}` as PairId
/** Whether there is a way for these two, in this order. */
export const isPair = (kinds: readonly string[]): boolean =>
  Object.hasOwn(PUZZLES, kinds.join(" "))

export const digitsOf = (puzzle: Puzzle): readonly number[] =>
  PUZZLES[pairOf(puzzle)].solve(...puzzle.shows, puzzle.table)

/** So many of the numbers below that, by chance, each no more than once. */
export const drawn = (
  seed: number,
  what: string,
  now: number,
  most: number,
) => {
  const left = Array.from({ length: most }, (_, i) => i)
  return (many: number) =>
    Array.from(
      { length: many },
      (_, i) =>
        left.splice(chance(seed, `${what} ${i}`, now, left.length), 1)[0],
    )
}

export const freshPuzzle = (seed: number, now: number, day: number): Puzzle => {
  // All pairs in some order, one for each day
  const order = drawn(seed, "pair", 0, PAIRS.length)(PAIRS.length)
  const pair = PAIRS[order[(day - 1) % PAIRS.length]]
  const kinds = pair.split(" ") as unknown as Puzzle["kinds"]
  const { digits, most = DIGITS, apart = 1 } = PUZZLES[pair]
  const table = Array.from({ length: digits / apart }, (_, row) =>
    drawn(seed, `digit ${row}`, now, most)(apart).map((digit) => digit + 1),
  ).flat()
  const any = (what: string, from: number) =>
    Array.from({ length: LONG }, (_, i) =>
      chance(seed, `${what} ${i}`, now, from),
    )
  if (pair === "piles arrows") {
    const piles: number[] = []
    const arrows: number[] = []
    for (let i = 0; i < LONG; i += 1) {
      // Only such ways as stay on the board
      const ways = ARROWS.flatMap((_, arrow) =>
        Array.from({ length: MOST_IN_PILE }, (__, one) => ({
          ...{ arrow, many: one + 1 },
        })),
      ).filter(({ arrow, many }) =>
        isOnWalk(stopsOf([...piles, many], [...arrows, arrow]).at(-1)!),
      )
      const { arrow, many } = ways[chance(seed, `way ${i}`, now, ways.length)]
      piles.push(many)
      arrows.push(arrow)
    }
    return { kinds, shows: [piles, arrows], table }
  }
  const rowOf = (kind: ClueKind): readonly number[] => {
    if (kind === "signs") return drawn(seed, "sign", now, SIGNS.length)(LONG)
    if (kind === "piles")
      return any("pile", MOST_IN_PILE).map((many) => many + 1)
    return any(kind, kind === "colours" ? COLOURS.length : ARROWS.length)
  }
  return { kinds, shows: [rowOf(kinds[0]), rowOf(kinds[1])], table }
}
