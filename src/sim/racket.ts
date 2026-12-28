import { bedOf, isAsleep } from "./beds"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { hearsAtNight } from "./earplugs"
import { isSomebodyIn } from "./intruding"
import { isRunning } from "./laundry"
import { randomBelow } from "@/src/shared/sim/random"
import { distanceSquared } from "./reach"
import { shared } from "./shared"
import { wokenBy } from "./singing"
import type { GameState } from "./state"
import { middleOf, type Place, type World } from "./world"

/*
 * The faster washer, which is loud, and wakes who sleeps near it: through the walls, so only how
 * far their bed is from it counts. They shout from bed as at who comes home singing, and lie
 * down again as they do then.
 */

/** Where the washer is, while it is loud. */
const loudAt = (
  { rooms }: World,
  state: GameState,
  config: Config,
): Place | undefined => {
  // Mostly it isn't, and nobody looks for where it would be.
  if (!state.innOwns.includes("fasterWasher")) return undefined
  if (!isRunning(state, "washer", config)) return undefined
  const washer = Object.values(rooms)
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === "washer")
  return washer && middleOf(washer)
}

/**
 * The guests at the end of a step, some of them woken by the washer, and the random
 * numbers after those drawn. Each who sleeps near it draws one every few minutes.
 */
export const stepRacket = (
  world: World,
  state: GameState,
  config: Config,
): Partial<Pick<GameState, "guests" | "random">> => {
  const { withinTiles, every, percent: loud } = config.innShop.fasterWasher.loud
  const { step, players } = state
  const at = loudAt(world, state, config)
  if (!at || step % stepsIn(every, config) !== 0) return {}
  const percent = hearsAtNight(state, loud, timeOf(state, config), config)
  const within = (withinTiles * config.unitsPerTile) ** 2
  let { random } = state
  const guests = state.guests.map((guest) => {
    const { room } = guest
    const bed = room === null ? undefined : bedOf(world, room)
    if (!bed || room === null || !isAsleep(guest)) return guest
    if (distanceSquared(middleOf(bed), at) > within) return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    return drawn.value < percent
      ? wokenBy("heardWasher", guest, isSomebodyIn(world, players, room), step)
      : guest
  })
  return { guests: shared(state.guests, guests), random }
}
