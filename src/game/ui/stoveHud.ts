import { isAsleep } from "@/src/sim/beds"
import { dayOf, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { dishOf, isAtDinner, isDinnerOn, type Dish } from "@/src/sim/dinner"
import { findRoom, type World } from "@/src/sim/world"
import type { LootId } from "@/src/outside/town/sim/place"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { headsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { isToPick, stoveOf } from "@/src/game/sim/stove"

/* What is to be shown of tonight's dinner, worked out from the state. */

type Offer = ReturnType<typeof stoveOf>["offers"][number]
export type StoveHud = Readonly<{
  picked: Dish
  /** How many portions there are for it, and for how many. */
  food: number
  heads: number
  /** What goes into a feast, if there is anything. */
  good: LootId | null
  /** Each with its place on the panel. */
  offers: readonly (Offer & Readonly<{ x: number; y: number }>)[]
}>

export type DinnerHud = Readonly<{
  day: number
  /** The panel at the stove, if this player has it open. */
  panel: StoveHud | null
  /** What there is to be, if that is another than the usual one, */
  tonight: Exclude<Dish, "usual"> | null
  /** and what there is too little of: food for one of these, or anything good for a feast. Without any for soup there is none. */
  short: Dish | "good" | null
  /** What is on the table, if that is less than what was picked. */
  fellShort: Dish | null
  /** Which guest in the same room says something about it, and which of all that there is to say. */
  says: Readonly<{ guest: string; dish: Dish; i: number }> | null
}>

/** How often somebody says something, and for how long, in steps: 15 and 5 seconds. */
const SAYS = { every: 300, lasts: 100 }

const saysOf = (
  world: World,
  state: WholeState,
  id: string,
  config: Config,
): DinnerHud["says"] => {
  const { dinner, guests, players, step } = state
  const own = players.find((each) => each.id === id)
  if (!dinner || !own || !isDinnerOn(state, config)) return null
  if (step % SAYS.every >= SAYS.lasts) return null
  const room = findRoom(world, own.place)
  const eating = guests.filter(
    (guest) =>
      (guest.dined ?? -Infinity) >= dinner.from &&
      isAtDinner(world, state, guest, config) &&
      !isAsleep(guest) &&
      findRoom(world, guest.place) === room,
  )
  const i = Math.floor(step / SAYS.every)
  return eating.length === 0
    ? null
    : { guest: eating[i % eating.length].id, dish: dishOf(dinner), i }
}

/** The panel that this player has open at the stove, if they have. */
export const stovePanelOf = (
  state: WholeState,
  id: string,
  config: Config = TOWN_CONFIG,
): StoveHud | null => {
  if (!state.town?.looks?.[id]?.stove) return null
  const { picked, food, good, offers } = stoveOf(state, config)
  return {
    ...{ picked, food, good, heads: headsOf(state).length },
    offers: offers.map((offer, y) => ({ ...offer, x: 0, y })),
  }
}

export const dinnerHudOf = (
  world: World,
  state: WholeState,
  id: string,
  config: Config,
): DinnerHud => {
  const { picked, fellShort, offers } = stoveOf(state, config)
  const isToCome = isToPick(state, config)
  const lacksFor = (dish: Dish) =>
    offers.find((each) => each.dish === dish)!.lacks
  const lacks = lacksFor(picked)
  const isNone = lacksFor("soup") !== null
  return {
    day: dayOf(timeOf(state, config), config),
    panel: stovePanelOf(state, id, config),
    tonight: isToCome && !isNone && picked !== "usual" ? picked : null,
    short:
      !isToCome || lacks === null
        ? null
        : isNone
          ? "soup"
          : lacks === "good"
            ? lacks
            : picked,
    fellShort:
      fellShort && isDinnerOn(state, config) ? dishOf(state.dinner!) : null,
    says: saysOf(world, state, id, config),
  }
}
