import { randomFrom } from "./random"

/*
 * Where each board goes of a wooden floor. Only numbers, all in tiles, and the same every
 * time. The floors are drawn with them, and some of them are broken: see disrepair.ts.
 */

/** `look` is from 0 to 1, for its colour and grain. */
type Board = Readonly<{ from: number; to: number; look: number }>

/** How far an end is from any in the row beside it, in tiles. */
const APART = 0.2

/**
 * Rows of boards that can be repeated: the first board of each row starts where
 * the last one ends, `length` further on.
 */
export const layBoards = ({
  rows,
  length,
  shortest,
  longest,
}: Readonly<{
  rows: number
  length: number
  shortest: number
  longest: number
}>): Board[][] => {
  const random = randomFrom(11)
  const isClear = (ends: readonly number[], others: readonly number[]) =>
    ends.every((end) =>
      others.every((other) => {
        const apart = Math.abs(end - other) % length
        return Math.min(apart, length - apart) > APART
      }),
    )
  const layRow = (): number[] => {
    const start = random() * longest
    const ends = [start]
    for (;;) {
      const left = start + length - ends[ends.length - 1]
      if (left <= longest) return left >= shortest ? ends : layRow()
      ends.push(
        ends[ends.length - 1] + shortest + random() * (longest - shortest),
      )
    }
  }
  const laid: number[][] = []
  while (laid.length < rows) {
    const row = layRow()
    const beside = [laid.at(-1), laid.length === rows - 1 ? laid[0] : undefined]
    if (beside.every((ends) => !ends || isClear(row, ends))) laid.push(row)
  }
  return laid.map((row) =>
    row.map((from, index) => ({
      from,
      to: row[index + 1] ?? row[0] + length,
      look: random(),
    })),
  )
}

/** How wide a board is, and how far along a row its boards are laid again. */
export const BOARD = 0.2
export const LAID_AGAIN = 8

/** The boards of each row, which all go on again after `LAID_AGAIN` tiles. */
export const laidBoards = () =>
  layBoards({
    ...{ rows: LAID_AGAIN / 2 / BOARD, length: LAID_AGAIN },
    ...{ shortest: 1, longest: 2.7 },
  })

/** The remainder, above zero for numbers below it too. */
export const wrap = (value: number, by: number) => ((value % by) + by) % by
