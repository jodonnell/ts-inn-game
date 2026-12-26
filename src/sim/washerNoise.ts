import { isAsleep } from "./beds"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { hearsAtNight } from "./earplugs"
import { isSomebodyIn, toldToGetOut } from "./intruding"
import { isBusy, isLooking } from "./minding"
import { randomBelow } from "@/src/shared/sim/random"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { distance, roomAt, type World } from "./world"

/*
 * What guests make of a washer that bangs at a door: see walkingWasher.ts. Who sleeps
 * behind that may wake, sits up and shouts, and lies down again as who is woken by a
 * player does: see waking.ts. It costs a star, once a stay. Who is up in there takes it
 * for somebody who knocks, and who comes by in the hallway has advice. Neither minds.
 */

/** Somebody whom it wakes, who shouts at it, or at who is in their room. */
const wake = (
  guest: Guest,
  isSomebodyThere: boolean,
  since: number,
): Guest => ({
  ...{ ...guest, doing: { upset: 0 }, washerBanged: true },
  ...(guest.hungover && { wantedQuiet: true }),
  says: { line: isSomebodyThere ? toldToGetOut(guest) : "washerWakes", since },
})

/**
 * The guests, and the washer with its random numbers, in the step after it has begun to
 * bang at a door.
 */
export const stepWasherNoise = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "guests" | "walker"> => {
  const { step, players, walker } = state
  if (walker?.does !== "bangs" || walker.since !== step - 1)
    return { guests: state.guests, ...(walker && { walker }) }
  const { passesTiles } = config.washer
  const wakes = hearsAtNight(
    ...([state, config.washer.wakes, timeOf(state, config), config] as const),
  )
  let { random } = walker
  const here = roomAt(world, walker.place)
  const guests = state.guests.map((guest): Guest => {
    const room = roomAt(world, guest.place)
    if (room === walker.door && isAsleep(guest)) {
      const drawn = randomBelow(random, 100)
      random = drawn.random
      return drawn.value < wakes
        ? wake(guest, isSomebodyIn(world, players, room), step)
        : guest
    }
    if (!isLooking(world, state, guest) || isBusy(state, guest, config))
      return guest
    if (room === walker.door && guest.room === room)
      return { ...guest, says: { line: "washerKnocks", since: step } }
    const isNear =
      distance(guest.place, walker.place) <= passesTiles * config.unitsPerTile
    return room === here && isNear
      ? { ...guest, says: { line: "washerPasses", since: step } }
      : guest
  })
  return { guests: shared(state.guests, guests), walker: { ...walker, random } }
}
