import { isAsleep } from "@/src/sim/beds"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import {
  HELP_THEMSELVES,
  todays,
  type Breakfast,
} from "@/src/game/sim/breakfast"
import { isFed, portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"

/* What is to be shown of the breakfast, worked out from the state. */

export type BreakfastHud = Readonly<{
  /** What this player has in hand of it. */
  carries: "box" | "rest" | null
  /** It is to be set out now. */
  isDue: boolean
  isToClear: boolean
  /** There is an open box in the larder. */
  hasHalf: boolean
  /** Which guest says something about it, and which of all that there is to say. */
  says: Readonly<{
    guest: string
    how: NonNullable<Breakfast["set"]>["how"]
    i: number
  }> | null
}>

/** How often somebody says something, and for how long, in steps: 15 and 5 seconds. */
const SAYS = { every: 300, lasts: 100 }

const saysOf = (
  { guests, step }: WholeState,
  { day, set, had, isOver }: Breakfast,
): BreakfastHud["says"] => {
  if (!set) return null
  const { how, since } = set
  const isAlone = how === "alone"
  if (isAlone ? step - since >= 2 * SAYS.lasts : isOver) return null
  const turn = Math.floor((step - since) / SAYS.every)
  if (!isAlone && (step - since) % SAYS.every >= SAYS.lasts) return null
  const able = guests.filter((guest) =>
    isAlone
      ? guest.room !== null && guest.plan !== "out" && !isAsleep(guest)
      : had.includes(guest.id) &&
        (guest.plan === "sit" || guest.plan === "stand"),
  )
  return able.length === 0
    ? null
    : {
        guest: able[turn % able.length].id,
        ...{ how, i: isAlone ? day : turn },
      }
}

export const breakfastHudOf = (
  state: WholeState,
  id: string,
  config: Config,
): BreakfastHud => {
  const town = state.town!
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  const breakfast = todays(town, dayOf(now, config))
  const { carries, set, day } = breakfast
  return {
    carries: carries === id ? (set ? "rest" : "box") : null,
    isDue:
      carries === undefined &&
      !isFed(town, day) &&
      portionsOf(town) > 0 &&
      minute >= config.bedtime.wakeAt &&
      minute < HELP_THEMSELVES,
    isToClear: town.dishes === true && (!set || breakfast.isOver === true),
    hasHalf: town.opened !== undefined,
    says: saysOf(state, breakfast),
  }
}
