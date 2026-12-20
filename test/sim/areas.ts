import type { RoomMap } from "@/src/sim/world"

/** A quarter of a tile. */
const STEP = 800

/**
 * Asks about spots all over a room, a quarter of a tile apart, and tells where
 * each answer holds, in map pixels of 100 units: "y 176-184: x 72-184 328-440".
 * Spots without an answer are left out.
 */
export const areasOf = (
  { width, height }: RoomMap,
  ask: (x: number, y: number) => string | null,
) => {
  const bands: Record<string, { from: number; to: number; spans: string }[]> =
    {}
  for (let y = 0; y <= height; y += STEP) {
    const runs: { answer: string; from: number; to: number }[] = []
    for (let x = 0; x <= width; x += STEP) {
      const answer = ask(x, y)
      if (answer === null) continue
      const last = runs.at(-1)
      if (last?.answer === answer && last.to === x - STEP) last.to = x
      else runs.push({ answer, from: x, to: x })
    }
    for (const answer of new Set(runs.map((run) => run.answer))) {
      const spans = runs
        .filter((run) => run.answer === answer)
        .map(({ from, to }) => `${from / 100}-${to / 100}`)
        .join(" ")
      const its = (bands[answer] ??= [])
      const last = its.at(-1)
      if (last?.spans === spans && last.to === y - STEP) last.to = y
      else its.push({ from: y, to: y, spans })
    }
  }
  return Object.fromEntries(
    Object.entries(bands).map(([answer, its]) => [
      answer,
      its.map(
        ({ from, to, spans }) => `y ${from / 100}-${to / 100}: x ${spans}`,
      ),
    ]),
  )
}
