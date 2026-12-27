import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { powerBack } from "@/src/sim/outage"
import { generatorIn, isOutOfFuel, isPowerOut, runDry } from "@/src/sim/power"
import { isInReach } from "@/src/sim/reach"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import { DAY } from "@/src/outside/town/sim/hours"
import type { WholeState } from "./state"

/*
 * The generator in the lean-to, which the power of the inn comes from. It burns by day, and
 * faster the more guests there are. At night it hardly has anything to do, so whoever is out for
 * fuel doesn't come home to a dark inn. Cans of fuel are poured in by hand. Once it is empty the
 * lights are out until somebody does: see power.ts.
 */

/** What it burns in a step, for the inn and for each guest who has a room. */
const BURNS = { inn: 4, guest: 1 }
/** The steps of a day in which it does. */
const DAYTIME = Math.round(stepsIn(DAY.evening - CONFIG.bedtime.wakeAt, CONFIG))
/** How many days a can lasts with so many guests. */
const LASTS = { days: 3, guests: 3 }
const CAN = LASTS.days * DAYTIME * (BURNS.inn + LASTS.guests * BURNS.guest)

/** How much is in a can, and in the tank at most. */
export const TANK = { can: CAN, holds: 2 * CAN } as const
/** For so many days there is enough in it as a game begins. */
const BEGINS_WITH_DAYS = 2

const burnsPerStep = ({ guests }: Pick<WholeState, "guests">): number =>
  BURNS.inn + BURNS.guest * guests.filter(({ room }) => room !== null).length

/** How many days it lasts with the guests who are here now. */
export const daysLeft = (state: Pick<WholeState, "guests" | "town">): number =>
  (state.town?.tank ?? 0) / (burnsPerStep(state) * DAYTIME)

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

/** Why no can can be poured in now, or null if one can. */
export const lacksFor = ({
  town,
}: Pick<WholeState, "town">): "fuel" | "room" | null => {
  if (!town || town.tank + TANK.can > TANK.holds) return "room"
  return town.stock.fuel > 0 ? null : "fuel"
}

/** The state once somebody has poured in a can, with the lights on again if they were out. */
export const refuel = (state: WholeState, config: Config): WholeState => {
  const { town } = state
  if (!town || lacksFor(state) !== null) return state
  return {
    ...state,
    ...(isOutOfFuel(state) && powerBack(state, config)),
    town: {
      ...town,
      tank: town.tank + TANK.can,
      stock: { ...town.stock, fuel: town.stock.fuel - 1 },
    },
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
  const tank = Math.max(0, town.tank - steps * burnsPerStep(state))
  const next = { ...state, town: { ...town, tank } }
  return tank === 0 ? runDry(next) : next
}
