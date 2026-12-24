import scored from "@/assets/music/score.json"

/*
 * The music of the first day as notes: Grieg's "In the Hall of the Mountain King",
 * which scripts/make-mountain-king.mjs writes. It goes round and round. How frantic it
 * is, from 0 to 1, says how fast it goes and how full each part of the band is.
 */

/**
 * The step it comes at, a step being a sixteenth note, its sound, how loud it is, for
 * how many seconds it is held at the speed of the score, where it is from left (-1) to
 * right (1), and how much it echoes.
 */
export type Note = readonly [
  ...[step: number, sound: number, loudness: number],
  ...[seconds: number, pan: number, echo: number],
]

/** Where it is in which file, in seconds, and whether it is held or just rings. */
type NoteSound = readonly [
  ...[file: "low" | "high", start: number, seconds: number],
  held: 0 | 1,
]

export type Part = Readonly<{
  name: string
  /** How frantic it is as the part begins to be heard, and as it is all there. */
  from: number
  to: number
  /** By which share all others give way at its loudest notes, if they do. */
  leads?: number
  /** In the order of their steps. */
  notes: readonly Note[]
}>

export type Score = Readonly<{
  /** The speed that the notes were made for, in beats a minute. */
  bpm: number
  /** How long it is until it goes round. */
  steps: number
  sounds: readonly NoteSound[]
  parts: readonly Part[]
  /** What is played on top as the whole band comes in at a sudden jump. */
  crash: readonly Note[]
}>

export const SCORE = scored as unknown as Score

/** In beats a minute. It picks up more and more. */
const SPEED = { calm: 86, frantic: 152, bend: 2 }
export const speedAt = (frenzy: number): number =>
  SPEED.calm + (SPEED.frantic - SPEED.calm) * frenzy ** SPEED.bend

/** How much of a part is heard, from 0 to 1, coming in gently. */
export const fullnessOf = (
  { from, to }: Pick<Part, "from" | "to">,
  frenzy: number,
): number => {
  const share = Math.min(1, Math.max(0, (frenzy - from) / (to - from)))
  return share * share * (3 - 2 * share)
}

/**
 * By how much it can change from one bar to the next: calm comes slowly, but by a share of
 * what is left while that is a lot.
 */
const RISES = 0.1
const FALLS = { least: 0.04, share: 0.2, most: 0.09 }
export const levelAfterBar = (level: number, goal: number): number => {
  if (goal > level) return Math.min(goal, level + RISES)
  const { least, share, most } = FALLS
  const falls = Math.min(most, Math.max(least, share * (level - goal)))
  return Math.max(goal, level - falls)
}

const loudest = new WeakMap<Part, number>()
/** How loud the loudest note of a part is. */
export const loudestOf = (part: Part): number => {
  const known = loudest.get(part)
  if (known !== undefined) return known
  const most = part.notes.reduce((max, [, , loud]) => Math.max(max, loud), 0)
  loudest.set(part, most)
  return most
}

/** The first of the notes that comes at a step or later. */
const firstFrom = (notes: readonly Note[], step: number): number => {
  let [low, high] = [0, notes.length]
  while (low < high) {
    const middle = (low + high) >> 1
    if (notes[middle][0] < step) low = middle + 1
    else high = middle
  }
  return low
}

/**
 * The notes of so many steps from one on, which counts on as it goes round, each with
 * how many steps after that one it comes.
 */
export const notesIn = (
  notes: readonly Note[],
  step: number,
  count: number,
  { steps }: Pick<Score, "steps"> = SCORE,
): readonly Readonly<{ note: Note; after: number }>[] => {
  const found: { note: Note; after: number }[] = []
  const end = step + count
  for (let round = Math.floor(step / steps); round * steps < end; round += 1) {
    const from = step - round * steps
    const until = end - round * steps
    for (let i = firstFrom(notes, from); i < notes.length; i += 1) {
      if (notes[i][0] >= until) break
      found.push({ note: notes[i], after: notes[i][0] - from })
    }
  }
  return found
}
