/*
 * Where each piece goes of what walls are made of. Only numbers, all in tiles, and the
 * same every time.
 */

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
