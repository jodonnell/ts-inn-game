import { MINUTES_PER_DAY, stepsIn } from "./clock"
import type { Config } from "./config"
import { eruptionIn } from "./erupting"
import type { GameState, Guest } from "./state"

/*
 * The bathroom that a toilet of the late first afternoon has run over in: see pileUp.ts.
 * All of its floor is under water. Holding interact anywhere in it plunges the toilet
 * and has the water go down, and once it is gone the toilet works. How deep it is
 * follows from how far that job is, so the state keeps nothing else of it.
 *
 * One that erupts on a later day floods it as well: see geyser.ts.
 */

/**
 * Whether the toilet of a guest has run over, and isn't only blocked: that one has been
 * so since late on the first day, on which nobody calls about any other.
 */
export const isFlooded = (
  { playFrom }: Pick<GameState, "playFrom">,
  { wants }: Pick<Guest, "wants">,
  config: Config,
): boolean => {
  if (wants?.what !== "toilet" || playFrom === null) return false
  const since = wants.since - playFrom
  const stepOf = (minute: number) =>
    stepsIn(minute - config.startMinute, config)
  return (
    since >= stepOf(config.firstDay.pileUp) && since < stepOf(MINUTES_PER_DAY)
  )
}

/** How many steps one person takes to have the toilet of this guest work again. */
export const stepsToUnblock = (
  state: Pick<GameState, "playFrom">,
  guest: Pick<Guest, "wants">,
  config: Config,
): number =>
  isFlooded(state, guest, config)
    ? config.toilet.floodSteps
    : config.toilet.workSteps

/** How deep the water in the bathroom of a guest room is, from 1 down to 0 for none. */
export const floodIn = (
  state: Pick<GameState, "playFrom" | "guests" | "geyser">,
  room: string,
  config: Config,
): number => {
  const eruption = eruptionIn(state, room)
  if (eruption) return 1 - eruption.work / config.geyser.plungeSteps
  const guest = state.guests.find(
    (each) => each.room === room && isFlooded(state, each, config),
  )
  return guest ? 1 - (guest.wants?.work ?? 0) / config.toilet.floodSteps : 0
}
