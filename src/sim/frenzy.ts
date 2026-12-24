import { isNight } from "./bedtime"
import { dayOf, minutesAt, playStepAt } from "./clock"
import { CONFIG, type Config } from "./config"
import { endingAt, isLookingOn } from "./ending"
import { isLoose } from "./mice"
import { isPowerOut } from "./power"
import type { GameState } from "./state"
import { roomAt, type World } from "./world"

/*
 * The first day gets more and more frantic, and its music with it. How much follows
 * from the state alone, so it is the same for every player, and after loading.
 */

/**
 * How frantic it is, from 0 to 1, or null for when there is no music at all: in the
 * opening scene, at night, on every later day, and at the end of the first but for
 * when the children run about.
 */
export const frenzyOf = (
  world: World,
  state: GameState,
  config: Config = CONFIG,
): number | null => {
  const day = dayOf(minutesAt(playStepAt(state), config), config)
  if (state.playFrom === null || day > 0 || isNight(state)) return null
  if (isLookingOn(state, config))
    return endingAt(state, 0, config)?.part === "children" ? 1 : null
  const { guestSeen, mouseLoose, mouseGone, powerOut, powerBack } =
    config.frenzy
  if (state.power) return isPowerOut(state) ? powerOut : powerBack
  const mice = Object.values(state.mice)
  if (mice.some(isLoose)) return mouseLoose
  if (mice.includes("gone")) return mouseGone
  const lobby = roomAt(world, world.desk)
  const isSeen = state.players.some(
    ({ place }) => roomAt(world, place) === lobby,
  )
  return isSeen ? guestSeen : 0
}
