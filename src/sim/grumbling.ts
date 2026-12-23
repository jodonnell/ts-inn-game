import { minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import type { GameState, Maid, Player } from "./state"
import { bodyOf, isSaidBy } from "./talking"
import { roomAt, type Rect, type World } from "./world"

/*
 * What Sally says to a player beside her who says something kind, with empty hands
 * and nothing nearer to use. It is a grumble, by what she is up to, and changes nothing: she goes on
 * with that as she says it, and nobody can tell her what to do.
 */

/** What a tap next to Sally does. */
export type ChatTap = Readonly<{ kind: "chat" }>

export const GRUMBLES = {
  working: ["ohMyBack", "goesAsFastAsSheCan", "youShouldSeeWhatTheyLeave"],
  smoking: ["isOnHerBreak", "fiveMoreMinutes"],
  leaving: ["hasBusToCatch", "willBeDirtyTomorrow"],
} as const satisfies Record<string, readonly LineId[]>

/** Sally, if she is in a room, as something to tap there. */
export const maidIn = (
  world: World,
  { maid: { here } }: Pick<GameState, "maid">,
  room: string,
  config: Config,
): readonly (Rect & Readonly<{ tap: ChatTap }>)[] =>
  here && roomAt(world, here.place) === room
    ? [{ ...bodyOf(here, config), tap: { kind: "chat" } }]
    : []

/** Whether a player who taps gets an answer: nobody does while either still speaks. */
export const canChat = (
  { maid, step }: Pick<GameState, "maid" | "step">,
  { said }: Player,
  config: Config,
): boolean => {
  const says = maid.here?.says
  return !said && (!says || isSaidBy(says, step, config))
}

const grumblesNow = (
  state: GameState,
  { room, smokes }: NonNullable<Maid["here"]>,
  config: Config,
): readonly LineId[] => {
  if (typeof smokes === "number") return GRUMBLES.smoking
  const { shift } = state.maid
  const isLate =
    shift !== undefined && minutesAt(playStepAt(state), config) >= shift.until
  return isLate && room === undefined ? GRUMBLES.leaving : GRUMBLES.working
}

/**
 * Sally with her answer to what a player says from the step after this state on: not
 * the one she gave the last time, which she keeps for that once it is said.
 */
export const grumble = (state: GameState, maid: Maid, config: Config): Maid => {
  const { here } = maid
  if (!here) return maid
  const lines = grumblesNow(state, here, config).filter(
    (line) => line !== here.says?.line,
  )
  // As good as by chance, as nobody presses at a set step
  const line = lines[state.step % lines.length]
  const since = state.step + 1 + config.replySteps
  return { ...maid, here: { ...here, says: { line, since } } }
}
