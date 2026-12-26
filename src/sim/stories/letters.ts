import type { Config } from "../config"
import { eveningsShort } from "../money"
import type { GameState } from "../state"
import { beatOf, hasDone } from "./deeds"

/*
 * What the bank writes on an evening. Prudence Tull does it, by what she was told of her style:
 * see bank.ts. It is as rude as there have been evenings in a row on which it wasn't paid.
 */

/** How she writes, or, once she is gone, a machine. */
export const LETTER_KINDS = [
  ...(["plain", "gentle", "cruel", "long", "printed"] as const),
] as const
export type LetterKind = (typeof LETTER_KINDS)[number]

export type LetterId =
  | `${LetterKind}${1 | 2 | 3}`
  | `${Exclude<LetterKind, "printed">}Visit`
  | ("afterCovered" | "afterNamed" | "afterBooks" | "afterNothing")

export type BankLetter = Readonly<{
  id: LetterId
  /** The day that it lets slip. */
  day?: number
  /** She may put her name to it. */
  isSigned?: true
}>

type Has = Pick<GameState, "stories">

/** How the bank writes to who has told her what they think of it. */
const styleOf = (state: Has): Exclude<LetterKind, "printed"> => {
  if (hasDone(state, "bank-1", "hurt")) return "gentle"
  if (hasDone(state, "bank-1", "mild")) return "cruel"
  return hasDone(state, "bank-1", "coops") ? "long" : "plain"
}

/** What it writes on the evening after its director was there, however that went. */
const afterwards = (state: Has): LetterId => {
  if (hasDone(state, "bank-3", "covered")) return "afterCovered"
  if (hasDone(state, "bank-3", "named")) return "afterNamed"
  return hasDone(state, "bank-3", "booksRight") ? "afterBooks" : "afterNothing"
}

/** What there is on the evening of a day, if anything. */
export const letterOn = (
  state: Parameters<typeof eveningsShort>[0],
  day: number,
  config: Config,
): BankLetter | null => {
  const style = styleOf(state)
  if (beatOf(state, "bank-2")?.day === day)
    return { id: `${style}Visit`, day: day + config.stories.bank.comesIn }
  if (beatOf(state, "bank-3")?.day === day - 1) return { id: afterwards(state) }
  const evenings = eveningsShort(state, day, config)
  if (evenings === 0) return null
  // Once she has left, nobody has a style any more.
  const isPrinted = (["named", "covered"] as const).some((how) =>
    hasDone(state, "bank-3", how),
  )
  const rude = Math.min(evenings, 3) as 1 | 2 | 3
  return {
    id: `${isPrinted ? "printed" : style}${rude}`,
    ...(hasDone(state, "bank-3", "booksRight") && { isSigned: true }),
  }
}
