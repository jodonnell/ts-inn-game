import type { Config } from "./config"
import { isHeldBy } from "./loose"
import { numberIn, randomBelow, seedRandom } from "@/src/shared/sim/random"
import type { GameState } from "./state"

/*
 * The luggage of guests: what each piece is, by its id alone. It says how big the piece is,
 * whose, and which of theirs. So there is never a second one, and one is only there for as
 * long as its guest is. Where it goes and what comes of that is in bringing.ts.
 */

/** A big one, which takes both hands, and a small one, carried like other things. */
export type LuggageKind = "suitcase" | "holdall"

export type Piece = Readonly<{
  kind: LuggageKind
  /** Which of its guest's it is, from 1. */
  number: number
  /** The id of its guest. */
  owner: string
}>

const idOf = ({ kind, number, owner }: Piece) => `${kind}-${number}-${owner}`

const PIECE = /^(suitcase|holdall)-([1-9]\d*)-(.+)$/s

/** What a piece of luggage is, by its id, or null if that is no such id. */
export const pieceOf = (id: string): Piece | null => {
  const [, kind, number, owner] = PIECE.exec(id) ?? []
  if (kind === undefined || number === undefined || owner === undefined)
    return null
  return { kind: kind as LuggageKind, number: Number(number), owner }
}

/** The same for one that is known to be luggage. */
export const luggageKindOf = (id: string): LuggageKind =>
  pieceOf(id)?.kind ?? "holdall"

/** How wide and deep it is, by its id. */
export const luggageSizeOf = (id: string, { luggage }: Config) =>
  luggage.sizes[luggageKindOf(id)]

/** Whether somebody has a big one in hand, which leaves no hand free, not even for a key. */
export const hasSuitcase = (
  { luggage }: Pick<GameState, "luggage">,
  playerId: string,
): boolean =>
  Object.entries(luggage).some(
    ([id, at]) => isHeldBy(at, playerId) && luggageKindOf(id) === "suitcase",
  )

/** Whether a guest has any of their luggage in hand. */
export const hasLuggageInHand = (
  { luggage }: Pick<GameState, "luggage">,
  guestId: string,
): boolean => Object.values(luggage).some((at) => isHeldBy(at, guestId))

/**
 * What somebody new has in hand as they come. It is drawn apart from all else, from the
 * same number, so that the rest of a game is as it would be without.
 */
export const arrivingLuggage = (
  owner: string,
  drawnBefore: number,
  { luggage }: Config,
): GameState["luggage"] => {
  const { pieces, bigPercent } = luggage
  const count = numberIn(pieces, seedRandom(drawnBefore ^ 0x1a66a6e))
  let { random } = count
  return Object.fromEntries(
    Array.from({ length: count.value }, (_, i) => {
      const drawn = randomBelow(random, 100)
      random = drawn.random
      const kind = drawn.value < bigPercent ? "suitcase" : "holdall"
      const id = idOf({ kind, number: i + 1, owner })
      return [id, { kind: "carried", by: owner }] as const
    }),
  )
}
