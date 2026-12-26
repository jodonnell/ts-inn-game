import { roomsFreeOn } from "../arrivals"
import { MINUTES_PER_DAY, timeOf, todayOf } from "../clock"
import type { Config } from "../config"
import type { GameState } from "../state"
import { endBeat, underWay } from "./deeds"
import type { BeatId } from "./memory"
import type { Inn, StoryBeat } from "./story"

/*
 * What the beats of several stories go by: whether a day suits them, and when they are over.
 */

/** Whether so many more could have a room that night. */
export const hasRooms =
  (count: number): StoryBeat["needs"] =>
  ({ world, state, day, config }: Inn): boolean =>
    roomsFreeOn(world, state, day, config).length >= count

/** The events that bring too many, or decide who gets which room. */
export const CROWDS = [
  ...["ostranders", "reservation", "double-booked", "vanished"],
  ...["nap-convention", "tour-bus"],
]

/** Whether a step is the first after so many minutes from midnight of the day it is on. */
export const isJust = (
  state: Pick<GameState, "step" | "playFrom">,
  minutes: number,
  config: Config,
): boolean => {
  const { step, playFrom } = state
  const at = todayOf(state, config) * MINUTES_PER_DAY + minutes
  const before = timeOf({ step: step - 1, playFrom }, config)
  return before < at && timeOf(state, config) >= at
}

/** Whether it is time for somebody who comes every so many days after a day. */
export const isVisitTime = (
  state: Pick<GameState, "step" | "playFrom">,
  since: number,
  { comes, every }: Readonly<{ comes: number; every: number }>,
  config: Config,
): boolean => {
  const days = todayOf(state, config) - since
  return days > 0 && days % every === 0 && isJust(state, comes, config)
}

/** The end of a beat at noon of the day after it began, whoever is still there. */
export const overNextDay = (
  state: GameState,
  id: BeatId,
  config: Config,
  settled: (state: GameState) => GameState = (same) => same,
): GameState => {
  const beat = underWay(state, id)
  const { over } = config.stories.affair.helen
  return beat &&
    timeOf(state, config) >= (beat.day + 1) * MINUTES_PER_DAY + over
    ? endBeat(settled(state), id)
    : state
}
