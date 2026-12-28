import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { powerBack } from "@/src/sim/outage"
import { generatorIn, isOutOfFuel, isPowerOut, runDry } from "@/src/sim/power"
import { isInReach } from "@/src/sim/reach"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import { DAY } from "@/src/outside/town/sim/hours"
import { OWN_AIR } from "./events/numbers"
import type { Town, WholeState } from "./state"
import { handedOver, hasAtHand, packAtHome } from "./storeroom"
import { burntIn } from "./surge"

/*
 * The generator in the lean-to, which the power of the inn comes from. It burns by day, and
 * faster the more guests there are. At night it hardly has anything to do, so whoever is out for
 * fuel doesn't come home to a dark inn. Cans of fuel are poured in by hand, large and small ones. Once it is empty the
 * lights are out until somebody does: see power.ts.
 */

/** What it burns in a step, for the inn and for each guest who has a room. */
const BURNS = { inn: 4, guest: 1 }
/** The steps of a day in which it does. */
const DAYTIME = Math.round(stepsIn(DAY.evening - CONFIG.bedtime.wakeAt, CONFIG))
/** How many days a can lasts with so many guests. */
const LASTS = { days: 4, guests: 3 }
const CAN = LASTS.days * DAYTIME * (BURNS.inn + LASTS.guests * BURNS.guest)

/** How much is in a can, and in the tank at most. */
export const TANK = { can: CAN, small: CAN / 3, holds: 2 * CAN } as const
/** What can be poured in, the most first, and how much each has in it. */
const CANS = [
  { what: "fuel", has: TANK.can },
  { what: "littleFuel", has: TANK.small },
] as const
/** For so many days there is enough in it as a game begins. */
const BEGINS_WITH_DAYS = 2

const burnsPerStep = ({ guests }: Pick<WholeState, "guests">): number =>
  BURNS.inn + BURNS.guest * guests.filter(({ room }) => room !== null).length

/** So many times as much as it would, for what a guest has plugged in: see events/ownAir.ts. */
const forGuests = ({ town }: Pick<WholeState, "town">): number =>
  town?.events?.ownAir ? OWN_AIR.burns : 1

/** How much of it goes in a day with the guests who are here now. */
export const burnsInADay = (state: Pick<WholeState, "guests">): number =>
  DAYTIME * burnsPerStep(state)

/** How much more than that it burns today, for what a guest has plugged in. */
const extraToday = (
  state: Pick<WholeState, "guests" | "town" | "step">,
): number => {
  const minute = minutesIntoDay(timeOf(state, CONFIG), CONFIG)
  const left = Math.max(0, Math.min(OWN_AIR.until, DAY.evening) - minute)
  return (forGuests(state) - 1) * burnsPerStep(state) * stepsIn(left, CONFIG)
}

/** How many days it lasts with the guests who are here now. */
export const daysLeft = (
  state: Pick<WholeState, "guests" | "town" | "step">,
): number =>
  Math.max(0, (state.town?.tank ?? 0) - extraToday(state)) / burnsInADay(state)

/** What is in it as a game begins with these guests. */
export const tankAtFirst = (state: Pick<WholeState, "guests">): number =>
  Math.min(TANK.holds, BEGINS_WITH_DAYS * DAYTIME * burnsPerStep(state))

/** Whether somebody there can reach it. */
export const isAtGenerator = (
  world: World,
  from: Place,
  config: Config,
): boolean => {
  const found = generatorIn(world)
  return (
    found !== null &&
    roomAt(world, from) === roomAt(world, middleOf(found.area)) &&
    isInReach(from, found.area, config)
  )
}

/** Why this player can pour in no can now, or null if they can. */
export const lacksFor = (town: Town, id: string): "fuel" | "room" | null => {
  if (canFor(town, id)) return null
  const isAny = CANS.some(({ what }) => hasAtHand(town, id, what))
  return isAny || TANK.holds - town.tank < TANK.can ? "room" : "fuel"
}

/** The largest can that the tank has room for: of those they carry, or else of all at hand. */
const canFor = (town: Town, id: string) => {
  const fit = CANS.filter(
    ({ what, has }) =>
      hasAtHand(town, id, what) && town.tank + has <= TANK.holds,
  )
  const own = packAtHome(town, id).map(({ what }) => what)
  return fit.find(({ what }) => own.includes(what)) ?? fit[0]
}

/** The state once somebody has poured in a can, with the lights on again if they were out. */
export const refuel = (
  state: WholeState,
  id: string,
  config: Config,
): WholeState => {
  const { town } = state
  const can = town && canFor(town, id)
  const left = can && handedOver(town, id, can.what)
  if (!left) return state
  return {
    ...state,
    ...(isOutOfFuel(state) && powerBack(state, config)),
    town: { ...left, tank: left.tank + can.has },
  }
}

/** The state after so many steps in which it has run, if it did. */
export const stepGenerator = (
  state: WholeState,
  config: Config,
  steps = 1,
): WholeState => {
  const { town } = state
  if (!town) return state
  if (town.tank === 0) return runDry(state)
  const minute = minutesIntoDay(timeOf(state, config), config)
  const isDay = minute >= config.bedtime.wakeAt && minute < DAY.evening
  if (!isDay || isPowerOut(state)) return state
  const tank = Math.max(
    0,
    town.tank - burntIn(state, steps) * burnsPerStep(state) * forGuests(state),
  )
  const next = { ...state, town: { ...town, tank } }
  return tank === 0 ? runDry(next) : next
}
