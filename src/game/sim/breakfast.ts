import { hasCart } from "@/src/sim/cart"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { keyCarriedBy } from "@/src/sim/keys"
import { allCarriedBy } from "@/src/sim/litter"
import { isInReach, nearest } from "@/src/sim/reach"
import type { Player } from "@/src/sim/state"
import {
  findRoom,
  roomAt,
  type Furniture,
  type Place,
  type World,
} from "@/src/sim/world"
import { middleOf, type Rect } from "@/src/shared/sim/places"
import { forBreakfast, headsOf, isFed, portionsOf, withEaten } from "./portions"
import type { Town, WholeState } from "./state"
import { chestIn } from "./storeroom"

/*
 * One breakfast for everybody. Somebody fetches a box of food from the larder in the morning and
 * sets it out on the table in the lobby: half a portion for each, which is a thin one, or a whole one. Whoever is up
 * comes down for it, and the dishes are cleared away after that. If nobody does it, guests help
 * themselves to a whole portion each, and that is all that comes of it.
 */

/** Until when it can be fetched, in minutes after midnight, and guests help themselves. */
export const HELP_THEMSELVES = 9 * 60 + 30
/** Whoever hasn't had any by then does without. */
export const TOO_LATE = 12 * 60

export type Breakfast = Readonly<{
  day: number
  /** Who has it in hand, or what makes it a proper one once a thin one is set out. */
  carries?: string
  /** Since which step it stands there. `alone` is how guests take it by themselves. */
  set?: Readonly<{ since: number; how: "thin" | "proper" | "alone" }>
  /** Who has had some. */
  had: readonly string[]
  isOver?: true
}>

/** What E does about it. */
export type AtBreakfast = "fetch" | "putBack" | "setOut" | "addRest" | "clear"

const pieceOf = ({ rooms }: World, kind: Furniture["kind"], room?: string) =>
  Object.entries(rooms)
    .filter(([name]) => room === undefined || name === room)
    .flatMap(([, { furniture }]) => furniture)
    .find((each) => each.kind === kind)

/** Where it is set out. */
export const breakfastTable = (world: World): Rect | undefined =>
  pieceOf(world, "table", roomAt(world, world.desk))

export const isAt = (
  world: World,
  place: Place,
  thing: Rect | undefined,
  config: Config,
): boolean =>
  thing !== undefined &&
  findRoom(world, place) === roomAt(world, middleOf(thing)) &&
  isInReach(place, thing, config)

export const todays = (
  { breakfast }: Pick<Town, "breakfast">,
  day: number,
): Breakfast =>
  breakfast?.day === day ? breakfast : { day, had: [] as readonly string[] }

export const without = ({ carries: _, ...rest }: Breakfast): Breakfast => {
  void _
  return rest
}

/** Whether somebody has a room, for whom it would be set out. */
export const isForSomebody = ({ guests }: Pick<WholeState, "guests">) =>
  guests.some(({ room }) => room !== null)

export const hasHandsFree = (state: WholeState, id: string): boolean =>
  allCarriedBy(state, id).length === 0 &&
  !hasCart(state, id) &&
  keyCarriedBy(state.keys, id) === undefined

/** Whether it is the larder that they are at, and not the chest beside it. */
export const isAtLarder = (
  world: World,
  place: Place,
  config: Config,
): boolean => {
  const larder = pieceOf(world, "larder")
  const chest = chestIn(world)
  return (
    isAt(world, place, larder, config) &&
    nearest(place, [larder!, ...(chest ? [chest] : [])]) === larder
  )
}

/** Whether there is still a breakfast to be made of what is in the larder, that nobody has in hand. */
export const isToMake = (state: WholeState, config: Config): boolean => {
  const town = state.town!
  const now = timeOf(state, config)
  const { carries, set, day } = todays(town, dayOf(now, config))
  const minute = minutesIntoDay(now, config)
  return (
    carries === undefined &&
    isForSomebody(state) &&
    !isFed(town, day) &&
    !set &&
    minute >= config.bedtime.wakeAt &&
    minute < HELP_THEMSELVES &&
    portionsOf(town) > 0
  )
}

/** Whether there are dishes on the table that nobody eats from any more. */
export const isToClear = (state: WholeState, config: Config): boolean => {
  const town = state.town!
  const { set, isOver } = todays(town, dayOf(timeOf(state, config), config))
  return town.dishes === true && (!set || isOver === true)
}

/** What E does for a player that has to do with it, if anything. */
export const breakfastActOf = (
  world: World,
  state: WholeState,
  { id, place }: Player,
  config: Config,
): AtBreakfast | null => {
  const town = state.town!
  const now = timeOf(state, config)
  const breakfast = todays(town, dayOf(now, config))
  const { carries, set } = breakfast
  const isAtTable = isAt(world, place, breakfastTable(world), config)
  if (isAtTable && isToClear(state, config)) return "clear"
  if (carries === id) {
    if (isAtTable) return set ? "addRest" : "setOut"
    return !set && isAt(world, place, pieceOf(world, "larder"), config)
      ? "putBack"
      : null
  }
  return isToMake(state, config) &&
    isAtLarder(world, place, config) &&
    hasHandsFree(state, id)
    ? "fetch"
    : null
}

/**
 * Whether dinner takes food of its own, so that breakfast takes less. On the day on which the kitchen
 * gets done it is all still taken for breakfast.
 */
export const isDinnerApart = (
  state: Pick<WholeState, "kitchen" | "step">,
  config: Config,
): boolean =>
  state.kitchen !== null &&
  dayOf(timeOf(state, config), config) > state.kitchen.opensOn

/** How many portions go on the table at first, and how many more make it a proper breakfast. */
export const setOutOf = (state: WholeState, config: Config) => {
  const hasDinner = isDinnerApart(state, config)
  const { thin, proper } = forBreakfast(headsOf(state).length, hasDinner)
  return { thin, more: proper - thin, doesFor: hasDinner ? 4 : 2 }
}

/** The state once a player has pressed E for this. */
export const doBreakfast = (
  state: WholeState,
  id: string,
  does: AtBreakfast,
  config: Config,
): WholeState => {
  const town = state.town!
  const day = dayOf(timeOf(state, config), config)
  const breakfast = todays(town, day)
  const next = (now: Town): WholeState => ({ ...state, town: now })
  switch (does) {
    case "fetch":
      return next({ ...town, breakfast: { ...breakfast, carries: id } })
    case "putBack":
      return next({ ...town, breakfast: without(breakfast) })
    case "setOut": {
      const { thin, more, doesFor } = setOutOf(state, config)
      const eaten = withEaten(town, thin, headsOf(state), day, doesFor)
      const isMore = more > 0 && portionsOf(eaten) >= more
      const how = more > 0 ? "thin" : "proper"
      const set = { since: state.step, how } as const
      const rest = isMore ? breakfast : without(breakfast)
      return next({ ...eaten, breakfast: { ...rest, set } })
    }
    case "addRest": {
      const { set, ...rest } = without(breakfast)
      const { more, doesFor } = setOutOf(state, config)
      return next({
        ...withEaten(town, more, headsOf(state), day, doesFor),
        breakfast: { ...rest, set: { since: set!.since, how: "proper" } },
      })
    }
    case "clear": {
      const { dishes: _, ...rest } = town
      void _
      return next(rest)
    }
  }
}
