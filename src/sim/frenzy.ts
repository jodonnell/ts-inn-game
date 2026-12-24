import { isNight } from "./bedtime"
import { dayOf, minutesAt, playStepAt, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { blackoutOf } from "./blackout"
import { openDisasters } from "./disasters"
import { endingAt, isEndingOver, isFrom } from "./ending"
import { isGooseAbout } from "./goose"
import { isPowerOut } from "./power"
import { isLoose } from "./mice"
import { isNewWithoutRoom } from "./talking"
import type { GameState } from "./state"
import { hasBlown, isBlownIn } from "./wind"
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
  // It stops as somebody goes to get the kids, for good but for them.
  if (isEndingOver(state, config)) return null
  const ending = endingAt(state, 0, config)
  if (isFrom(ending, "goesOut")) return ending?.part === "children" ? 1 : null
  const goingOut = blackoutOf(state, config)
  if (goingOut === "black") return null
  const { frenzy, firstDay, startMinute } = config
  const isEvening =
    playStepAt(state) >= stepsIn(firstDay.quiet - startMinute, config)
  if (isEvening && openDisasters(state).length === 0) return frenzy.quiet
  const mice = Object.values(state.mice)
  const isWindOver = state.wind?.over !== undefined
  // Who has left the room they slept in has come by the desk.
  const bedrooms = world.playerStarts.map((place) => roomAt(world, place))
  const isUnmet = state.guests.some(
    ({ wasHere, cameLater, waited }) =>
      !wasHere && !cameLater && waited === null,
  )
  const isSeen =
    !isUnmet ||
    state.players.some(({ place }) => !bedrooms.includes(roomAt(world, place)))
  // The worst of all that goes on, and of what is over: it gets no calmer before that.
  return Math.max(
    0,
    isSeen ? frenzy.guestSeen : 0,
    mice.some(isLoose) ? frenzy.mouseLoose : 0,
    mice.includes("gone") ? frenzy.mouseGone : 0,
    hasBlown(state) ? frenzy.windSwept : 0,
    hasBlown(state) && (!isWindOver || state.mud.some(isBlownIn))
      ? frenzy.windy
      : 0,
    state.guests.some(isNewWithoutRoom) ? frenzy.crowd : 0,
    state.arrivals.came > 0 ? frenzy.crowdGone : 0,
    // While the lamps only fail, it goes on as it was.
    state.power && !goingOut ? frenzy.powerBack : 0,
    isPowerOut(state) && !goingOut ? frenzy.powerOut : 0,
    state.goose === "gone" ? frenzy.gooseGone : 0,
    isGooseAbout(state) ? frenzy.goose : 0,
  )
}
