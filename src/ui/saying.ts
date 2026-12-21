import type { Config } from "@/src/sim/config"
import { sentenceSteps } from "@/src/sim/talking"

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
  config: Config,
) => {
  let index = 0
  let start = 0
  while (index < lengths.length - 1) {
    const stays = sentenceSteps(lengths[index], config)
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

/** With this much heard or less, of 1, the words are only "· · ·". */
export const DOTS_FROM = 1 / 5
/** With less than this heard, the words fade and blur, box and all. */
export const FADES_FROM = 1 / 2
/** How small the words get, how faint, and how blurred in CSS pixels. */
const SMALLEST = 0.6
const FAINTEST = 0.4
const MOST_BLUR = 1.5
/** How faint "· · ·" is: clear, to see that someone talks, if not what. */
const DOTS_OPACITY = 0.8

/** How what is said looks and sounds to someone who hears so much of it. */
export type HeardLook = Readonly<{
  /** Of their full size. */
  scale: number
  opacity: number
  /** In CSS pixels. */
  blur: number
  /** Only "· · ·" for the words. */
  isDots: boolean
  /** Of the voice's full loudness. */
  loudness: number
}>

/** From 0 at `from` to 1 at `to`, and no further either way. */
const shareBetween = (from: number, to: number, at: number) =>
  Math.min(1, Math.max(0, (at - from) / (to - from)))

/**
 * How what is said looks to someone who hears so much of it, from 1, all, to
 * 0: smaller as it is heard less, and so long as it is clear to read, only
 * that. Past the middle of the way out of earshot it fades and blurs as well,
 * until it is only "· · ·", which is clear again. The voice is quieter all the
 * way out.
 */
export const lookHeard = (heard: number): HeardLook => {
  const smaller = shareBetween(1, DOTS_FROM, heard)
  const fainter = shareBetween(FADES_FROM, DOTS_FROM, heard)
  const scale = 1 - (1 - SMALLEST) * smaller
  if (heard <= DOTS_FROM) {
    return {
      scale,
      opacity: DOTS_OPACITY,
      blur: 0,
      isDots: true,
      loudness: heard,
    }
  }
  return {
    scale,
    opacity: 1 - (1 - FAINTEST) * fainter,
    blur: MOST_BLUR * fainter,
    isDots: false,
    loudness: heard,
  }
}
