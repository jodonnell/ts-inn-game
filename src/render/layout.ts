/*
 * Where each piece goes of what floors and walls are made of: boards, parquet
 * and panels. Only numbers, all in tiles, and the same every time.
 */

/** Random numbers from 0 to 1 that are the same every time. */
export const randomFrom = (seed: number) => {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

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

/** The remainder, above zero for numbers below it too. */
export const wrap = (value: number, by: number) => ((value % by) + by) % by

/**
 * The block of a herringbone floor that covers a cell, where cells are as wide
 * as a block and blocks `long` cells long: its first cell, and how many cells
 * along it this one is.
 */
export const parquetAt = (x: number, y: number, long: number) => {
  const turn = wrap(x - y, 2 * long)
  const isUpright = turn >= long
  const along = isUpright ? 2 * long - 1 - turn : turn
  return isUpright
    ? { x, y: y - along, along, isUpright }
    : { x: x - along, y, along, isUpright }
}

/** From one place to another along a wall. */
export type Span = Readonly<{ from: number; to: number }>

/** What is left of a wall between these, from its start to its end. */
export const stretches = (
  { from, to }: Span,
  gaps: readonly Span[],
): Span[] => {
  const free: Span[] = []
  let start = from
  for (const gap of gaps.toSorted((a, b) => a.from - b.from)) {
    if (gap.from > start) free.push({ from: start, to: Math.min(gap.from, to) })
    start = Math.max(start, gap.to)
  }
  if (start < to) free.push({ from: start, to })
  return free.filter((each) => each.from < each.to)
}

/** Panels side by side, all alike and about as wide as this. */
export const panelsAlong = ({ from, to }: Span, width: number): Span[] => {
  const count = Math.round((to - from) / width)
  const each = (to - from) / count
  return Array.from({ length: count }, (_, index) => ({
    from: from + index * each,
    to: index === count - 1 ? to : from + (index + 1) * each,
  }))
}
