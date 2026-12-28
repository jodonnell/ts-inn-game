import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Dish } from "@/src/sim/dinner"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { COURSES } from "@/src/sim/recipes"
import type { Player } from "@/src/sim/state"
import { nearest } from "@/src/sim/reach"
import type { World } from "@/src/sim/world"
import { hasHandsFree, isAt, isForSomebody } from "./breakfast"
import { DINNER } from "./dinner"
import { pieceIn } from "./places"
import { isFed } from "./portions"
import type { WholeState } from "./state"
import {
  DISHES,
  fellShort,
  goodThingOf,
  lacksOf,
  larderFor,
  pickedOf,
  servedToday,
} from "./tonight"

/* What a player picks at the stove for dinner, on a small panel: see tonight.ts. */

/** Each dinner as the panel has it. */
const CHOICES: Readonly<Record<string, Dish>> = Object.fromEntries(
  DISHES.map((dish) => [`dinner ${dish}`, dish]),
)
export const isStoveChoice = (choice: string): boolean =>
  Object.hasOwn(CHOICES, choice)

/** Whether there is a dinner to come today that can still be picked. */
export const isToPick = (state: WholeState, config: Config): boolean => {
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  return (
    isKitchenOpen(state, config) &&
    // Once there was a breakfast there is a dinner, whoever has left since.
    (isForSomebody(state) || isFed(state.town!, dayOf(now, config))) &&
    minute >= config.bedtime.wakeAt &&
    minute < DINNER.latest &&
    servedToday(state, config) === null
  )
}

/** Whether a player stands at the stove, and not at the sink beside it, and there is still something to pick. */
export const isAtStove = (
  world: World,
  state: WholeState,
  { place }: Pick<Player, "place">,
  config: Config,
): boolean => {
  const stove = pieceIn(world, "cooker")
  return (
    stove !== null &&
    isToPick(state, config) &&
    isAt(world, place, stove.area, config) &&
    nearest(place, world.rooms[stove.room].furniture) === stove.area
  )
}

/** Whether E is for that: with free hands, and nothing on the stove that wants to be seen to. */
export const canPick = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): boolean =>
  isAtStove(world, state, player, config) &&
  hasHandsFree(state, player.id) &&
  !COURSES.some(
    (course) =>
      config.recipes[course].madeOn === "cooker" &&
      state.kitchen?.[course] !== undefined,
  )

/** All that is said of tonight's dinner. */
export const stoveOf = (state: WholeState, config: Config) => {
  const larder = larderFor(state, config)
  return {
    picked: pickedOf(state, config),
    fellShort: fellShort(state, config),
    food: larder.food,
    /** What a feast would take besides. */
    good: goodThingOf(state),
    offers: Object.entries(CHOICES).map(([choice, dish]) => ({
      ...{ choice, dish, portions: larder.takes[dish] },
      lacks: lacksOf(state, dish, larder),
    })),
  }
}

/** The state once somebody has picked this. */
export const withPicked = (
  state: WholeState,
  choice: string,
  config: Config,
): WholeState => {
  if (!isStoveChoice(choice)) return state
  const day = dayOf(timeOf(state, config), config)
  const tonight = { day, dish: CHOICES[choice] }
  return { ...state, town: { ...state.town!, tonight } }
}
