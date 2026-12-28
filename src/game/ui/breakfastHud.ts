import { isAsleep } from "@/src/sim/beds"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { findRoom, type World } from "@/src/sim/world"
import {
  HELP_THEMSELVES,
  isForSomebody,
  setOutOf,
  todays,
  type Breakfast,
} from "@/src/game/sim/breakfast"
import { headsOf, isFed, portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"

/* What is to be shown of the breakfast, worked out from the state. */

export type BreakfastHud = Readonly<{
  /** What this player has in hand of it. */
  carries: "box" | "rest" | null
  /** It is to be set out now. */
  isDue: boolean
  isToClear: boolean
  /** What is left makes no more than a thin one. */
  isLast: boolean
  /** How many portions go on the table at first, and then to make it a proper one. */
  thin: number
  more: number
  /** How many portions there are, and for how many. */
  left: Readonly<{ food: number; water: number; heads: number }>
  /** Which guest in the same room says something about it, and which of all that there is to say. */
  says: Readonly<{
    guest: string
    how: NonNullable<Breakfast["set"]>["how"]
    i: number
  }> | null
}>

/** How often somebody says something, and for how long, in steps: 15 and 5 seconds. */
const SAYS = { every: 300, lasts: 100 }

const saysOf = (
  world: World,
  { guests, players, step }: WholeState,
  id: string,
  { day, set, had, isOver }: Breakfast,
): BreakfastHud["says"] => {
  if (!set) return null
  const { how, since } = set
  const isAlone = how === "alone"
  if (isAlone ? step - since >= 2 * SAYS.lasts : isOver) return null
  const turn = Math.floor((step - since) / SAYS.every)
  if (!isAlone && (step - since) % SAYS.every >= SAYS.lasts) return null
  const own = players.find((each) => each.id === id)
  if (!own) return null
  const room = findRoom(world, own.place)
  const around = guests.filter(({ place }) => findRoom(world, place) === room)
  const able = around.filter((guest) =>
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
  world: World,
  state: WholeState,
  id: string,
  config: Config,
): BreakfastHud => {
  const town = state.town!
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  const breakfast = todays(town, dayOf(now, config))
  const { carries, set, day } = breakfast
  const heads = headsOf(state).length
  const { thin, more } = setOutOf(state, config)
  return {
    carries: carries === id ? (set ? "rest" : "box") : null,
    isDue:
      carries === undefined &&
      isForSomebody(state) &&
      !isFed(town, day) &&
      portionsOf(town) > 0 &&
      minute >= config.bedtime.wakeAt &&
      minute < HELP_THEMSELVES,
    isToClear: town.dishes === true && (!set || breakfast.isOver === true),
    ...{ thin, more, isLast: portionsOf(town) < thin + more },
    left: {
      ...{ food: portionsOf(town), water: portionsOf(town, "water"), heads },
    },
    says: saysOf(world, state, id, breakfast),
  }
}
