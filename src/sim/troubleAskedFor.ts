import type { Config } from "./config"
import type { Troubles } from "./state"

/*
 * What can be asked for as a game begins, to try it out without waiting for the day on which
 * it is drawn: with `?trouble=hen` in a development build, and in tests.
 */

const TROUBLE_IDS = ["hen"] as const
export type TroubleId = (typeof TROUBLE_IDS)[number]

export const isTroubleId = (text: string | null): text is TroubleId =>
  TROUBLE_IDS.some((id) => id === text)

/** That it comes on the first day, a moment after play has begun. */
export const askedFor = (
  _: TroubleId,
  { startMinute, troubles }: Config,
): Pick<Troubles, "day" | "henAt"> => ({
  day: 0,
  henAt: startMinute + troubles.askedFor,
})
