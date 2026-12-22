/**
 * The syllables in assets/sfx/voice.wav, that scripts/make-voice.mjs makes: how
 * many, how many milliseconds apart they start, and how long each is.
 */
export const SYLLABLES = { count: 6, every: 150, length: 90 } as const

/** How many milliseconds the tune in assets/sfx/hum.wav takes. */
export const TUNE_MS = 3360

/**
 * The notes of that tune, that scripts/make-hum.mjs makes: at how many
 * milliseconds each starts, and how long it is.
 */
export const TUNE = [
  { at: 0, length: 220 },
  { at: 240, length: 220 },
  { at: 480, length: 820 },
  { at: 1440, length: 220 },
  { at: 1680, length: 460 },
  { at: 2160, length: 220 },
  { at: 2400, length: 460 },
  { at: 2880, length: 460 },
] as const

/** A note starts at most this many milliseconds late, or is left out. */
const NOTE_LATE = 100

/**
 * The note of the tune that starts after one moment and by another, by its
 * place in it, or null if none does, or did a while ago.
 */
export const noteHeard = (before: number, now: number): number | null => {
  const latest = TUNE.findLastIndex(({ at }) => at > before && at <= now)
  return latest >= 0 && now - TUNE[latest].at <= NOTE_LATE ? latest : null
}

/** Someone who can speak. */
type Speaker = Readonly<{ kind: "guest" | "player"; id: string }>

/**
 * The pitches voices are spread over, as shares of the syllables' own. Guests
 * have the higher part and players the lower, so a player always sounds apart.
 */
const PITCHES = { player: [0.75, 0.92], guest: [0.98, 1.5] } as const

/** From 0 to 1, the same for the same text everywhere (FNV-1a). */
const shareOf = (text: string) => {
  let hash = 0x811c9dc5
  for (const each of text) {
    hash ^= each.codePointAt(0)!
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  // Mixed once more, as ids often differ only in their last letter.
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 0
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39) >>> 0
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32
}

/** Someone's pitch, from their id: the same all game, for every player. */
export const pitchOf = ({ kind, id }: Speaker) => {
  const [low, high] = PITCHES[kind]
  return low + (high - low) * shareOf(id)
}

/** A blip of a voice, at a character of a sentence, and which syllable it is. */
export type Blip = Readonly<{ at: number; syllable: number }>

/** A blip comes every this many letters. */
export const BLIP_EVERY = 3
/** After a full stop or a comma, the next comes this many letters later. */
const REST = 2
/** With the words shown whole, the voice is only this many blips. */
export const BABBLE = 3

const LETTER = /[\p{L}\p{N}]/u
const STOP = /[.,;:!?…]/u

/** The blips of a sentence, as it types out, the same each time. */
export const blipsOf = (sentence: string): Blip[] => {
  const characters = [...sentence]
  const blips: Blip[] = []
  let count = 0
  characters.forEach((each, at) => {
    if (STOP.test(each)) count = -REST
    if (!LETTER.test(each)) return
    if (count >= 0 && count % BLIP_EVERY === 0) {
      const sounds = characters.slice(at, at + BLIP_EVERY).join("")
      // Any but the one before, so that it never sounds stuck.
      const others = blips.length === 0 ? 0 : 1
      const pick = Math.floor(
        shareOf(sounds.toLowerCase()) * (SYLLABLES.count - others),
      )
      const after = blips.at(-1)?.syllable ?? -1
      const syllable = (after + 1 + pick) % SYLLABLES.count
      blips.push({ at, syllable })
    }
    count += 1
  })
  return blips
}

/**
 * What is heard as a sentence types out from `before` characters shown to
 * `now`: the blip of the latest letter among them, unless that showed a while
 * ago. With the words shown whole, `isStill`, only the first few are heard.
 */
export const blipHeard = (
  sentence: string,
  before: number,
  now: number,
  isStill = false,
): Blip | null => {
  const blips = blipsOf(sentence).slice(0, isStill ? BABBLE : undefined)
  const latest = blips.findLast(({ at }) => at >= before && at < now)
  return latest && now - 1 - latest.at < BLIP_EVERY ? latest : null
}
