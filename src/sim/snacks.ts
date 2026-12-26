import { dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { litterIn, thingOf } from "./litter"
import { isBusy } from "./minding"
import { withEarned } from "./money"
import { isOnAWalk } from "./passingBy"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { isNear } from "./reach"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import { spotOf } from "./upgradeSpots"
import { roomAt, type World } from "./world"
import { WRAPPERS } from "./wrappers"

export { WRAPPERS }

/*
 * The vending machine in the hallway. Once a day a guest who walks past it feels like a snack,
 * or doesn't. Who buys one eats it on the way, and drops the wrapper wherever they are by
 * then in the lobby or the hallway. Anywhere else they get rid of it. It is rubbish like any
 * other: see litter.ts. There are only so many wrappers, so that the floor is never full.
 */

/** What they say as they buy one. */
const BUYS = "buysSnack" satisfies LineId

type Snack = NonNullable<Guest["snack"]>
type Changed = Pick<GameState, "guests" | "litter" | "random" | "earned">

/** A guest who has got rid of what they ate, and which wrapper of it they have dropped. */
const eaten = (guest: Guest, { day }: Snack, left?: string): Guest => ({
  ...guest,
  snack: { day, ...(left !== undefined && { left }) },
})

/** Where a wrapper lies that somebody drops at their feet, if there is any left to drop. */
const dropped = (
  world: World,
  state: GameState,
  { place }: Guest,
  config: Config,
) => {
  const room = roomAt(world, place)
  if (room !== "lobby" && room !== "hallway") return null
  const id = WRAPPERS.find((each) => state.litter[each]?.kind === "putAway")
  if (id === undefined) return null
  const { width, height } = thingOf(world, id).thing
  const x = place.x - Math.floor(width / 2)
  const y = place.y - Math.floor(height / 2)
  // Not on another thing, where it couldn't be told from that
  const isFree = litterIn(world, state, room, config).every(
    (lying) => Math.abs(lying.x - x) + Math.abs(lying.y - y) > 0,
  )
  return isFree ? { id, at: { kind: "floor", x, y } as const } : null
}

/** What comes of the vending machine in a step. */
export const stepSnacks = (
  world: World,
  state: GameState,
  config: Config,
): Partial<Changed> => {
  if (!state.innOwns.includes("vendingMachine")) return {}
  const { sells, percent, withinTiles, eats } = config.innShop.vendingMachine
  const machine = spotOf(world, "vendingMachine", config)
  if (!machine) return {}
  const { step } = state
  const today = dayOf(timeOf(state, config), config)
  let { litter, random, earned } = state
  const guests = state.guests.map((each): Guest => {
    const guest = withoutSaid(each, [BUYS], step, config)
    const { snack } = guest
    if (snack?.dropsAt !== undefined) {
      // In a doorway it would be in the way.
      if (step < snack.dropsAt || guest.through) return guest
      const wrapper = dropped(world, { ...state, litter }, guest, config)
      if (!wrapper) return eaten(guest, snack)
      litter = { ...litter, [wrapper.id]: wrapper.at }
      return eaten(guest, snack, wrapper.id)
    }
    const isPassing =
      snack?.day !== today &&
      isOnAWalk(guest) &&
      roomAt(world, guest.place) === machine.room &&
      isNear(guest.place, machine.area, withinTiles * config.unitsPerTile)
    if (!isPassing) return guest
    const wants = randomBelow(random, 100)
    random = wants.random
    if (wants.value >= percent) return { ...guest, snack: { day: today } }
    const lasts = numberIn(eats, random)
    random = lasts.random
    earned = withEarned({ earned }, sells, today)
    return {
      ...{ ...guest, snack: { day: today, dropsAt: step + lasts.value } },
      ...(!isBusy(state, guest, config) && {
        says: { line: BUYS, since: step },
      }),
    }
  })
  return {
    ...{ guests: shared(state.guests, guests), litter, random },
    ...(earned && { earned }),
  }
}
