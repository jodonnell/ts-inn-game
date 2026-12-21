import type { Config } from "@/src/sim/config"

/** How far a line is said, at some moment. */
export type Saying = Readonly<{
  /** The sentence being said, by its place in the line. */
  index: number
  /** How many of its characters show. The others are still to type out. */
  shown: number
  /** The one before it, as it rises and fades: from 0 as it starts, to 1. */
  going: Readonly<{ index: number; gone: number }> | null
}>

/** How long a sentence takes to rise and fade, as the next types out. */
export const GOING_SECONDS = 0.4

/**
 * How far a line of sentences this long is said, so many steps after it began.
 * Each stays as long as the config says, and then the next comes. The last, which
 * is the question, stays. With reduced motion, `isStill`, each shows whole.
 */
export const sayingAt = (
  lengths: readonly number[],
  steps: number,
  { sentence, stepsPerSecond }: Config,
  isStill = false,
): Saying => {
  const { stepsPerCharacter } = sentence
  let index = 0
  let start = 0
  while (index < lengths.length - 1) {
    const stays = sentence.steps + stepsPerCharacter * lengths[index]
    if (steps < start + stays) break
    start += stays
    index += 1
  }
  const into = steps - start
  const length = lengths[index] ?? 0
  const typed = Math.floor(into / stepsPerCharacter) + 1
  const gone = into / (GOING_SECONDS * stepsPerSecond)
  return {
    index,
    shown: isStill ? length : Math.max(0, Math.min(length, typed)),
    going: index > 0 && gone < 1 ? { index: index - 1, gone } : null,
  }
}
