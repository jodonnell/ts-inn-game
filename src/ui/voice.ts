import type { Line } from "@/src/sim/dialogue"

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

type Note = Readonly<{ at: number; length: number }>

/**
 * How many milliseconds each phrase takes of the song in assets/sfx/song.wav, that
 * scripts/make-song.mjs makes: one after another there.
 */
export const PHRASE_MS = 3770
/** How many milliseconds each beat of it takes, and is silent at its end. */
const BEAT = 290
const GAP = 30

/** The notes of each of its phrases, from the start of that: the last is held. */
export const MELODY: readonly (readonly Note[])[] = Array.from(
  { length: 4 },
  () =>
    Array.from({ length: 12 }, (_, beat) => ({
      at: beat * BEAT,
      length: (beat === 11 ? 2 : 1) * BEAT - GAP,
    })),
)

/** Where a tune is played from: which sound, and which of its notes are its own. */
export type Tune = Readonly<{
  sound: "hum" | "song"
  notes: readonly Note[]
  /** Which note of the sound its first is. */
  first: number
}>

/** The tune of a line, or null if that is spoken. */
export const tuneOf = ({ isHummed, sung }: Line): Tune | null => {
  if (isHummed) return { sound: "hum", notes: TUNE, first: 0 }
  if (!sung) return null
  const before = MELODY.slice(0, sung.phrase)
  return {
    ...{ sound: "song", notes: MELODY[sung.phrase] },
    first: before.reduce((sum, { length }) => sum + length, 0),
  }
}

/** A note starts at most this many milliseconds late, or is left out. */
const NOTE_LATE = 100

/**
 * The note of a tune that starts after one moment and by another, by its place in
 * its sound, or null if none does, or did a while ago.
 */
export const noteHeard = (
  { notes, first }: Tune,
  before: number,
  now: number,
): number | null => {
  const latest = notes.findLastIndex(({ at }) => at > before && at <= now)
  return latest >= 0 && now - notes[latest].at <= NOTE_LATE
    ? first + latest
    : null
}

/** Someone who can speak. */
type Speaker = Readonly<{
  kind:
    | "guest"
    | "player"
    | "maid"
    | "handyman"
    | "cleaner"
    | "chef"
    | "valuer"
    | "inspector"
    | "visitor"
    | "parrot"
    | "rider"
  id: string
}>

/**
 * The pitches voices are spread over, as shares of the syllables' own. Guests
 * have the higher part and players the lower, so a player always sounds apart. Sally
 * is hoarse from smoking, and lower than all of them.
 */
const PITCHES = {
  player: [0.75, 0.92],
  guest: [0.98, 1.5],
  maid: [0.62, 0.62],
  // A drawl, between hers and theirs
  handyman: [0.69, 0.69],
  // Clear and low, as over a loudspeaker
  cleaner: [0.88, 0.88],
  // From deep in his chest
  chef: [0.8, 0.8],
  // Dry, through his nose
  valuer: [0.95, 0.95],
  // Dry, and through the nose
  inspector: [0.95, 0.95],
  rider: [0.98, 1.5],
  // Bright and polite
  visitor: [1.3, 1.3],
  // Shrill
  parrot: [1.8, 1.8],
} as const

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
