import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { numberIn } from "./random"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import { minutesToWalk } from "./ways"
import type { World } from "./world"

/*
 * The train that all who leave on some later days want to be on. It is one of the events
 * in laterEvents.ts, and the report of the evening before warns of it.
 */

/** Who takes the train of a day, if there is one: none if too few leave for that. */
export const takingTrain = (
  { guests }: Pick<GameState, "guests">,
  day: number,
  { troubles }: Config,
): readonly Guest[] => {
  const leaving = guests.filter(
    (guest) => isStayingOn(guest) && guest.checksOut <= day,
  )
  return leaving.length < troubles.train.atLeast ? [] : leaving
}

/** All who leave today have a train to catch, from before any of them is up. */
export const startTrain = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const day = dayOf(timeOf(state, config), config)
  const all = takingTrain(state, day, config)
  if (all.length === 0) return state
  const trainAt = day * MINUTES_PER_DAY + config.troubles.train.leaves
  return {
    ...state,
    guests: state.guests.map((guest) =>
      all.includes(guest) ? { ...guest, trainAt } : guest,
    ),
  }
}

/** The same guests, but all of them leave on the day that is drawn: to try the train out. */
export const allLeaveByTrain = (_: World, state: GameState): GameState => ({
  ...state,
  guests: state.guests.map((guest) => {
    const checksOut = state.troubles.day
    const later = (checksOut - guest.checksOut) * MINUTES_PER_DAY
    const { alarm } = guest
    return {
      ...{ ...guest, checksOut },
      ...(alarm !== undefined && { alarm: alarm + later }),
    }
  }),
})

/**
 * When somebody goes down for the train of a day. It goes by how far they have to the
 * desk, so that all are there at nearly the same time.
 */
export const drawTrain = (
  { desk }: World,
  { place }: Guest,
  day: number,
  config: Config,
  drawnBefore: number,
): Readonly<{ at: number; random: number }> => {
  const { train } = config.troubles
  const { value, random } = numberIn(train.early, drawnBefore)
  const walk = minutesToWalk(place, desk, config, train.speed)
  const at = day * MINUTES_PER_DAY + train.linesUp - value - walk
  return { at, random }
}

/** Whether a guest who takes a train has to go for it now, or has missed it. */
export const isTrainDue = ({ trainAt }: Guest, now: number): boolean =>
  trainAt !== undefined && now >= trainAt

/** A guest who has missed it before they were at the desk, and has time from then on. */
export const withoutTrain = ({ trainAt: _, ...guest }: Guest): Guest => {
  void _
  return guest
}
