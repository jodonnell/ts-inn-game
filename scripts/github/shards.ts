/** In seconds, for a file that isn't known to be slow. With what it takes to load it. */
const USUAL = 3

/**
 * Splits test files over so many machines that all are done at much the same time, going by
 * how many seconds the slow ones are known to take. Each machine works it out for itself, and
 * comes to the same.
 */
export const dealOut = (
  files: readonly string[],
  count: number,
  slow: Readonly<Record<string, number>>,
): string[][] => {
  const machines = Array.from({ length: count }, () => ({
    files: [] as string[],
    seconds: 0,
  }))
  const secondsOf = (file: string) => slow[file] ?? USUAL
  const slowestFirst = files
    .toSorted()
    .toSorted((one, other) => secondsOf(other) - secondsOf(one))
  for (const file of slowestFirst) {
    const freest = machines.reduce((best, each) =>
      each.seconds < best.seconds ? each : best,
    )
    freest.files.push(file)
    freest.seconds += secondsOf(file)
  }
  return machines.map((each) => each.files)
}
