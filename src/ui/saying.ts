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

/** The sentence being said, and how many steps it has been said for. */
const sentenceAt = (
  lengths: readonly number[],
  steps: number,
  { sentence }: Config,
) => {
  let index = 0
  let start = 0
  while (index < lengths.length - 1) {
    const stays = sentence.steps + sentence.stepsPerCharacter * lengths[index]
    if (steps < start + stays) break
    start += stays
    index += 1
  }
  return { index, into: steps - start }
}

/** How many characters show so many steps into a sentence, if it had no end. */
const typedIn = (into: number, { sentence }: Config) =>
  Math.max(0, Math.floor(into / sentence.stepsPerCharacter) + 1)

/**
 * How many characters of the sentence being said would show by now, if it had
 * no end: as they do, as long as it is typing out, and more after.
 */
export const typedAt = (
  lengths: readonly number[],
  steps: number,
  config: Config,
) => {
  const { index, into } = sentenceAt(lengths, steps, config)
  return { index, typed: typedIn(into, config) }
}

/**
 * How far a line of sentences this long is said, so many steps after it began.
 * Each stays as long as the config says, and then the next comes. The last, which
 * is the question, stays. With reduced motion, `isStill`, each shows whole.
 */
export const sayingAt = (
  lengths: readonly number[],
  steps: number,
  config: Config,
  isStill = false,
): Saying => {
  const { index, into } = sentenceAt(lengths, steps, config)
  const typed = typedIn(into, config)
  const length = lengths[index] ?? 0
  const gone = into / (GOING_SECONDS * config.stepsPerSecond)
  return {
    index,
    shown: isStill ? length : Math.min(length, typed),
    going: index > 0 && gone < 1 ? { index: index - 1, gone } : null,
  }
}
