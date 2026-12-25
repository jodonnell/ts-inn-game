import { type Claimant, claimantsOf, sittingIn } from "./claims"
import { minutesAt, MINUTES_PER_DAY, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { replaced } from "./shared"
import { isSaidBy } from "./speech"
import { isTalkedTo } from "./standing"
import type { GameState, Guest } from "./state"

/*
 * Who has booked a room and isn't given it sits down in front of the desk, and shouts at
 * everybody there until they have one, or until the evening. The same goes for both, if
 * nobody decides in time.
 */

/** What they shout, one after another. */
export const CHANTS = [
  ...(["chantsRoom", "chantsWhen"] as const),
  ...(["chantsFloor", "chantsKnees"] as const),
] as const satisfies readonly LineId[]

/** Whether anybody sits in. Who waits beside them loses patience faster. */
export const isSitIn = (guests: readonly Guest[]) =>
  guests.some(({ claims }) => claims?.sitsIn)

type Around = Pick<GameState, "step" | "playFrom" | "players" | "guests">

/** Whether one of the two has had enough of it, with no room to wait for: in the evening. */
export const isOverIt = (
  { claims, answer }: Guest,
  { step, playFrom }: Pick<GameState, "step" | "playFrom">,
  config: Config,
): boolean =>
  claims !== undefined &&
  (claims.sitsIn || answer !== "given") &&
  minutesAt(playStepAt({ step, playFrom }), config) % MINUTES_PER_DAY >=
    config.troubles.doubleBooked.sitsUntil

/** One of the two after another step in which nobody has decided, or talks to them. */
export const stepUndecided = (guest: Claimant, config: Config): Guest => {
  const kept = (guest.kept ?? 0) + 1
  const { decideMinutes } = config.troubles.doubleBooked
  return kept < stepsIn(decideMinutes, config)
    ? { ...guest, kept }
    : sittingIn(guest)
}

/** The guests at the end of a step, with what those who sit in shout next. */
export const stepSitIn = (
  { step, players, guests }: Around,
  config: Config,
): GameState["guests"] =>
  claimantsOf(guests).reduce<GameState["guests"]>((current, guest) => {
    const { claims, says } = guest
    if (!claims.sitsIn || isTalkedTo(players, guest.id)) return current
    const { breathSteps } = config.troubles.doubleBooked
    const isBreathing = says && !isSaidBy(says, step - breathSteps, config)
    if (isBreathing) return current
    const others = current.map((each) => each !== guest && each.says?.line)
    const at = CHANTS.findIndex((line) => line === says?.line)
    const inTurn = CHANTS.map((_, i) => CHANTS[(at + 1 + i) % CHANTS.length])
    const line = inTurn.find((each) => !others.includes(each)) ?? inTurn[0]
    const loud: Guest = { ...guest, says: { line, since: step } }
    return replaced(current, guest, loud)
  }, guests)
