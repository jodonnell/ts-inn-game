import type { GameState, Whereabouts } from "./state"

/*
 * What can be in somebody's hands or lie about: the things that lay on a floor at first, and
 * bags, towels, cups and linen, which come and go. The state keeps each kind by itself, by
 * their ids. What a tap does with them is in litter.ts, towels.ts, cups.ts and linen.ts.
 */

/** Where all that can be carried is. */
export type Carriables = Pick<
  GameState,
  "litter" | "bags" | "towels" | "cups" | "linen"
>

/** The same with the old keys, which are no rubbish to anybody: see oldKeys.ts. */
export type InHand = Carriables & Pick<GameState, "oldKeys">

type ById<T> = Readonly<Record<string, T>>

/** Whether something is in the hands of a player, or of Sally. */
export const isHeldBy = (at: Whereabouts, playerId: string): boolean =>
  at.kind === "carried" && at.by === playerId

/** The first of these that a player has in hand, if any, with its id. */
export const heldOf = <T extends Whereabouts>(
  all: ById<T>,
  playerId: string,
): readonly [string, T] | undefined =>
  Object.entries(all).find(([, at]) => isHeldBy(at, playerId))

/** All of these but the one with this id. */
export const without = <T>(all: ById<T>, id: string | undefined): ById<T> =>
  Object.fromEntries(Object.entries(all).filter(([each]) => each !== id))

/** The first of these ids that nothing has yet. */
export const firstFree = (
  ids: readonly string[],
  all: ById<unknown>,
): string | undefined => ids.find((id) => !Object.hasOwn(all, id))
