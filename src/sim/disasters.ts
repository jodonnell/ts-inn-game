import { playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import { isGooseAbout } from "./goose"
import { isLoose } from "./mice"
import { isPowerOut } from "./power"
import type { GameState } from "./state"
import { isNewWithoutRoom } from "./talking"
import { hasBlown } from "./wind"

/*
 * How what goes wrong on the first day waits for each other, so that slow players still
 * get all of it, and quick ones don't get it all at once. What each does is in files of its
 * own, and when they come in firstDay.ts.
 */

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "mice" | "wind" | "guests" | "power")
  | ("goose" | "pileUp")
>

/** Whether each is going on now, and isn't dealt with yet. One more goes here too. */
const IS_OPEN = {
  mouse: ({ mice }: Around) => Object.values(mice).some(isLoose),
  // Its mud may lie about for longer.
  wind: (state: Around) => hasBlown(state) && state.wind?.over === undefined,
  // Who has been promised a room waits for it as long as it takes.
  crowd: ({ guests }: Around) =>
    guests.some((guest) => isNewWithoutRoom(guest) && guest.answer !== "given"),
  powerCut: (state: Around) => isPowerOut(state),
  goose: (state: Around) => isGooseAbout(state),
  // The one of the pile-up: its water may lie about for longer.
  flood: ({ pileUp, guests }: Around) =>
    pileUp !== undefined &&
    guests.some(({ wants }) => wants?.what === "toilet"),
} as const satisfies Record<string, (state: Around) => boolean>

export type DisasterId = keyof typeof IS_OPEN

const ALL = Object.keys(IS_OPEN) as readonly DisasterId[]

/** What is going wrong now. */
export const openDisasters = (state: Around): readonly DisasterId[] =>
  ALL.filter((id) => IS_OPEN[id](state))

/** So many go on at once, until everything may. */
const MOST_AT_ONCE = 2

/**
 * Whether one more may begin now, given from when on it does, in minutes after midnight,
 * and by when it waits no more for those before it to be dealt with.
 */
export const mayBegin = (
  state: Around,
  { from, by }: Readonly<{ from: number; by: number }>,
  config: Config,
): boolean => {
  const now = playStepAt(state)
  const isPast = (minute: number) =>
    now >= stepsIn(minute - config.startMinute, config)
  if (!isPast(from)) return false
  const open = openDisasters(state).length
  if (open === 0 || isPast(config.firstDay.pileUp)) return true
  return isPast(by) && open < MOST_AT_ONCE
}
