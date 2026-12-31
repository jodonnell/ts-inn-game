import { describe, expect, it } from "vitest"
import {
  ARROWS,
  BOARD,
  CLUES,
  digitsOf,
  freshPuzzle,
  MOST_IN_PILE,
  PUZZLES,
  SIGNS,
  WALK,
  type ClueKind,
  type Puzzle,
} from "@/src/game/sim/spotter/clues"

/* What the two clues are, and how they make a code together: another way for each two kinds. */

const [red, , , blue] = [0, 1, 2, 3]
const [up, right, down, left] = ARROWS.keys()
const puzzle = (
  kinds: readonly [ClueKind, ClueKind],
  shows: Puzzle["shows"],
  table: readonly number[],
): Puzzle => ({ kinds, shows, table })
/** 0 to so many, for each to be told by its place. */
const places = (many: number) => Array.from({ length: many }, (_, i) => i)

describe("each two kinds of clue", () => {
  it("have a way of their own, and all pairs are there", () => {
    const pairs = CLUES.flatMap((one, i) =>
      CLUES.slice(i + 1).map((other) => `${one} ${other}`),
    )
    expect(Object.keys(PUZZLES).toSorted()).toEqual(pairs.toSorted())
  })

  it("signs and colours: the digit of the sign in that colour", () => {
    const of = puzzle(
      ["signs", "colours"],
      [
        [0, 1, 2, 5],
        [red, blue, red, blue],
      ],
      places(24),
    )
    expect(digitsOf(of)).toEqual([0, 7, 8, 23])
  })

  it("signs and piles: what the sign is worth, and the pile on top", () => {
    const of = puzzle(
      ["signs", "piles"],
      [
        [0, 5, 2, 2],
        [1, 4, 2, 3],
      ],
      [1, 2, 3, 4, 5, 5],
    )
    expect(digitsOf(of)).toEqual([2, 9, 5, 6])
  })

  it("signs and arrows: the digit beside the sign", () => {
    const of = puzzle(
      ["signs", "arrows"],
      [
        [0, 0, 0, 5],
        [up, right, down, left],
      ],
      places(BOARD.width * BOARD.height),
    )
    // The first sign is one in from the corner, and the last one two rows and three columns.
    expect(digitsOf(of)).toEqual([1, 7, 11, 12])
  })

  it("colours and piles: so far along the strip of that colour", () => {
    const of = puzzle(
      ["colours", "piles"],
      [
        [red, blue, red, blue],
        [1, 1, 4, 4],
      ],
      places(16),
    )
    expect(digitsOf(of)).toEqual([0, 12, 3, 15])
  })

  it("colours and arrows: what the dial of that colour has on that side", () => {
    const of = puzzle(
      ["colours", "arrows"],
      [
        [red, blue, red, blue],
        [up, right, down, left],
      ],
      places(16),
    )
    expect(digitsOf(of)).toEqual([0, 13, 2, 15])
  })

  it("piles and arrows: a walk from the middle, with a digit at each stop", () => {
    const of = puzzle(
      ["piles", "arrows"],
      [
        [1, 2, 3, 1],
        [up, right, down, left],
      ],
      places(WALK * WALK),
    )
    expect(digitsOf(of)).toEqual([7, 9, 24, 23])
  })
})

describe("a new puzzle", () => {
  const all = Array.from({ length: 60 }, (_, seed) =>
    [1, 2, 3, 4, 5].map((day) => freshPuzzle(seed, 100, day)),
  )

  it("always has a code of four digits", () => {
    for (const each of all.flat())
      expect(digitsOf(each).join("")).toMatch(/^[1-9]{4}$/)
  })

  it("is of two kinds that no other day of the game has together", () => {
    for (const days of all) {
      const pairs = days.map(({ kinds }) => kinds.join(" "))
      expect(new Set(pairs).size).toBe(days.length)
    }
    const first = new Set(all.map(([{ kinds }]) => kinds.join(" ")))
    expect(first.size).toBe(6)
  })

  it("shows only what there is", () => {
    const most = { signs: SIGNS.length - 1, colours: 3, arrows: 3 }
    for (const { kinds, shows } of all.flat())
      kinds.forEach((kind, i) => {
        expect(shows[i]).toHaveLength(4)
        for (const each of shows[i])
          if (kind === "piles") {
            expect(each).toBeGreaterThanOrEqual(1)
            expect(each).toBeLessThanOrEqual(MOST_IN_PILE)
          } else expect(each).toBeLessThanOrEqual(most[kind])
      })
  })
})
