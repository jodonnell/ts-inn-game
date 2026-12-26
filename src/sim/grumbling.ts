import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { hasExtraOn, holdsOn } from "./extras"
import { daysOfTell, isJustLetGo, type TellId } from "./hiring"
import { isTruckToCome } from "./garbage"
import { isAtCoffee } from "./pot"
import { isSilent } from "./stories/joan"
import type { GameState, Maid, Player } from "./state"
import { roomAt, type Rect, type World } from "./world"
import { isSaidBy } from "./speech"
import { bodyOf } from "./standing"

/*
 * What Sally says to a player beside her who says something kind, with empty hands
 * and nothing nearer to use. It is a grumble, by what she is up to, and changes nothing: she goes on
 * with that as she says it, and nobody can tell her what to do.
 *
 * Once something that she is paid more for has changed (see extras.ts), she first has
 * something to say about that, for which she stops: to who speaks to her, or as she comes
 * in, see maid.ts.
 */

/** What a tap next to Sally does. */
export type ChatTap = Readonly<{ kind: "chat" }>

export const GRUMBLES = {
  working: ["ohMyBack", "goesAsFastAsSheCan", "youShouldSeeWhatTheyLeave"],
  smoking: ["isOnHerBreak", "fiveMoreMinutes"],
  leaving: ["hasBusToCatch", "willBeDirtyTomorrow"],
  garbageDay: ["isGarbageDay"],
} as const satisfies Record<string, readonly LineId[]>

/** What she thinks of each such thing once she has it, and once she has it no more. */
export const OF_EXTRAS = {
  fullDays: { given: "worksFullDays", taken: "worksShortDays" },
  coffeeBreaks: { given: "mayHaveCoffee", taken: "losesCoffee" },
  gum: { given: "chewsGum", taken: "losesGum" },
  // Whom she can't stand: see handyman.ts
  lyle: { given: "hiredLyle", taken: "gotRidOfLyle" },
} as const satisfies Record<TellId, Record<"given" | "taken", LineId>>

/** What she goes on about all morning once he is let go. */
export const GLOATS = [
  ...(["toldYouSo", "hearsNoLyle", "wouldHaveSatAbout"] as const),
] as const satisfies readonly LineId[]

/** What she says besides on a day with gum, whatever she is up to. */
export const GUM = [
  ...(["gumSticks", "gumIsNoCigarette"] as const),
] as const satisfies readonly LineId[]

/** What she says in front of an empty coffee machine: see pickMeUp.ts. */
export const NOBODY_MADE_ANY = [
  ...(["noCoffeeNoHurry", "wontMakeAny"] as const),
] as const satisfies readonly LineId[]

/** Sally as she says so of the first of these from a step on, and has the others left to say. */
export const tellOf = (
  state: Pick<GameState, "extras" | "handyman">,
  [first, ...others]: readonly TellId[],
  { tells: _, ...before }: Maid,
  here: NonNullable<Maid["here"]>,
  since: number,
): Maid => {
  void _
  const maid = { ...before, ...(others.length > 0 && { tells: others }) }
  const { given, taken } = OF_EXTRAS[first]
  const line = holdsOn(daysOfTell(state, first), maid.day) ? given : taken
  return { ...maid, here: { ...here, says: { line, since } } }
}

/**
 * Sally, if she is in a room, as something to tap there: but not while she is at the
 * coffee machine, where she would be in the way of who pours some, or makes more.
 */
export const maidIn = (
  world: World,
  { maid: { here }, stories }: Pick<GameState, "maid" | "stories">,
  room: string,
  config: Config,
): readonly (Rect & Readonly<{ tap: ChatTap }>)[] =>
  // She has something else to say: see stories/staff.ts.
  here &&
  !stories?.tells?.sally &&
  !isAtCoffee(world, here) &&
  roomAt(world, here.place) === room
    ? [{ ...bodyOf(here, config), tap: { kind: "chat" } }]
    : []

/** Whether a player who taps gets an answer: nobody does while either still speaks. */
export const canChat = (
  state: Pick<GameState, "maid" | "step" | "playFrom" | "stories">,
  { said }: Player,
  config: Config,
): boolean => {
  const { maid, step } = state
  const says = maid.here?.says
  return (
    !said && !isSilent(state, config) && (!says || isSaidBy(says, step, config))
  )
}

/** Whether it is the morning on which Lyle is let go, and she speaks of nothing else. */
const isGloating = (state: GameState, config: Config): boolean => {
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  return (
    isJustLetGo(state, day) &&
    now < day * MINUTES_PER_DAY + config.handyman.gloatsUntil
  )
}

/**
 * Sally as she says so once more to who is there, if it has been a while since she last
 * said anything. She goes on with what she does.
 */
export const gloat = (
  state: GameState,
  here: NonNullable<Maid["here"]>,
  config: Config,
): NonNullable<Maid["here"]> => {
  const { step } = state
  const { says } = here
  const { gloatEvery } = config.handyman
  const isTooSoon =
    says !== undefined && !isSaidBy(says, step - gloatEvery, config)
  if (isTooSoon || !isGloating(state, config)) return here
  const lines = GLOATS.filter((line) => line !== says?.line)
  // As good as by chance, as she meets nobody at a set step
  return { ...here, says: { line: lines[step % lines.length], since: step } }
}

const grumblesNow = (
  state: GameState,
  { room, smokes }: NonNullable<Maid["here"]>,
  config: Config,
): readonly LineId[] => {
  if (isGloating(state, config)) return GLOATS
  if (typeof smokes === "number") return GRUMBLES.smoking
  const { shift } = state.maid
  const { says } = state.maid.here ?? {}
  // Once in a while, as there is only one way to say so
  if (isTruckToCome(state, config) && says?.line !== GRUMBLES.garbageDay[0])
    return GRUMBLES.garbageDay
  const isLate = shift !== undefined && timeOf(state, config) >= shift.until
  return isLate && room === undefined ? GRUMBLES.leaving : GRUMBLES.working
}

/**
 * Sally with her answer to what a player says from the step after this state on: not
 * the one she gave the last time, which she keeps for that once it is said.
 */
export const grumble = (state: GameState, maid: Maid, config: Config): Maid => {
  const { here } = maid
  const since = state.step + 1 + config.replySteps
  // Another may have spoken to her in the same step: she answers both at once.
  if (!here || here.says?.since === since) return maid
  if (maid.tells) return tellOf(state, maid.tells, maid, here, since)
  const ofGum = hasExtraOn(state, "gum", maid.day) ? GUM : []
  const lines = [...grumblesNow(state, here, config), ...ofGum].filter(
    (line) => line !== here.says?.line,
  )
  // As good as by chance, as nobody presses at a set step
  const line = lines[state.step % lines.length]
  return { ...maid, here: { ...here, says: { line, since } } }
}
