/** In seconds, for a file that isn't known to be slow. With what it takes to load it. */
const USUAL = 3

type Seconds = Readonly<Record<string, number>>

const secondsOf = (file: string, slow: Seconds) => slow[file] ?? USUAL

/** A long one that starts last would go on alone, while the rest of the machine is idle. */
export const slowestFirst = (files: readonly string[], slow: Seconds) =>
  files
    .toSorted()
    .toSorted((one, other) => secondsOf(other, slow) - secondsOf(one, slow))

/**
 * Splits test files over so many machines that all are done at much the same time, going by
 * how many seconds the slow ones are known to take. Each machine works it out for itself, and
 * comes to the same.
 */
export const dealOut = (
  files: readonly string[],
  count: number,
  slow: Seconds,
): string[][] => {
  const machines = Array.from({ length: count }, () => ({
    files: [] as string[],
    seconds: 0,
  }))
  for (const file of slowestFirst(files, slow)) {
    const freest = machines.reduce((best, each) =>
      each.seconds < best.seconds ? each : best,
    )
    freest.files.push(file)
    freest.seconds += secondsOf(file, slow)
  }
  return machines.map((each) => each.files)
}
