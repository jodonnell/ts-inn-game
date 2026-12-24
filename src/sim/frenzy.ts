import { isNight } from "./bedtime"
import { dayOf, minutesAt, playStepAt } from "./clock"
import { CONFIG, type Config } from "./config"
import { blackoutOf } from "./blackout"
import { isBlownIn } from "./firstDay"
import { endingAt, isLookingOn } from "./ending"
import { isPowerOut } from "./power"
import { isLoose } from "./mice"
import { isNewWithoutRoom } from "./talking"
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
  const goingOut = blackoutOf(state, config)
  if (goingOut === "black") return null
  const { frenzy } = config
  const mice = Object.values(state.mice)
  const lobby = roomAt(world, world.desk)
  const hasBlown = state.wind !== null && state.step >= state.wind.blows
  const isSeen = state.players.some(
    ({ place }) => roomAt(world, place) === lobby,
  )
  // The worst of all that goes on, and of what is over: it never gets calm again.
  return Math.max(
    0,
    isSeen ? frenzy.guestSeen : 0,
    mice.some(isLoose) ? frenzy.mouseLoose : 0,
    mice.includes("gone") ? frenzy.mouseGone : 0,
    hasBlown ? frenzy.windSwept : 0,
    state.mud.some(isBlownIn) ? frenzy.windy : 0,
    state.guests.some(isNewWithoutRoom) ? frenzy.crowd : 0,
    state.arrivals.came > 0 ? frenzy.crowdGone : 0,
    // While the lamps only fail, it goes on as it was.
    state.power && !goingOut ? frenzy.powerBack : 0,
    isPowerOut(state) && !goingOut ? frenzy.powerOut : 0,
  )
}
