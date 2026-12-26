import { isBothered } from "./mice"
import { ordersIn } from "./breakfast"
import { dayOf, minutesIntoDay, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { canBeAsked } from "./confronting"
import { headOut } from "./days"
import type { CheeseOutcome, LineId } from "./dialogue"
import { isHoldingOut } from "./holdingOut"
import { isKitchenOpen } from "./kitchen"
import { turnMeters } from "./meters"
import { withPatch } from "./mud"
import { randomBelow } from "@/src/shared/sim/random"
import { isInReach } from "./reach"
import { COURSES, coursesOf } from "./recipes"
import { withChanged } from "./shared"
import { bodyOf, isBehindCounter, isInTalk } from "./standing"
import type {
  Course,
  GameState,
  Guest,
  Kitchen,
  Mud,
  Player,
  Portions,
} from "./state"
import {
  distance,
  middleOf,
  roomAt,
  type Furniture,
  type Place,
  type World,
} from "./world"

/*
 * On some later nights, once the kitchen is open, a guest is hungry. They go down to it and
 * eat what is there for breakfast, so that in the morning there is too little for all who
 * have ordered. A player who catches them at it can send them to bed, or let them have it.
 *
 * On their way back they lose crumbs up to their own door. Whoever has followed those, or
 * meets them, can have them pay, or go without their own breakfast. For whom it is enough
 * is otherwise up to who cooks: see cooking.ts for what is left.
 */

/** So many portions of what one of them eats. */
const mealOf = ({ recipes }: Config): Portions =>
  Object.fromEntries(
    COURSES.map(
      (course) => [course, recipes[course].eatenAtNight] as const,
    ).filter(([, many]) => many > 0),
  )

/** What they say as they eat, one after another. */
const MUNCHES = [
  ...(["nobodyCounts", "oneMoreSlice", "asleepInAMinute"] as const),
] as const satisfies readonly LineId[]

const CRUMBS = "crumbs"
/** Whether what is to be mopped up is crumbs, and no mud. */
export const isCrumbs = ({ id }: Pick<Mud, "id">): boolean =>
  id.endsWith(`-${CRUMBS}`)

/** The piece of the kitchen that has what is for breakfast in it. */
export const storesOf = ({ kitchen, rooms }: World): Furniture | undefined =>
  kitchen === undefined
    ? undefined
    : rooms[kitchen].furniture.find(({ kind }) => kind === "cabinet")

/** Where one stands at the stores. */
const atStores = (world: World, config: Config): Place | null => {
  const stores = storesOf(world)
  return stores
    ? {
        // Clear of them, and of the wall that they stand at
        x: stores.x + stores.width - config.playerHalfSize - 1,
        y: stores.y - config.playerHalfSize - 1,
      }
    : null
}

const isAbleTo = ({ players }: GameState, guest: Guest): boolean =>
  guest.plan === "stay" &&
  guest.room !== null &&
  ["sleeping", "reading", "working"].includes(String(guest.doing)) &&
  !guest.wants &&
  !guest.worksHere &&
  !guest.shift &&
  !guest.hungover &&
  !guest.bitten &&
  !isInTalk(players, guest.id)

/** The state in which a guest gets up for it, or the same if there is nobody or no kitchen. */
export const headDown = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, guests } = state
  const stores = atStores(world, config)
  const able = guests.filter((guest) => isAbleTo(state, guest))
  if (!stores || !isKitchenOpen(state, config) || able.length === 0)
    return state
  const today = dayOf(timeOf(state, config), config)
  // Who leaves in the morning may be gone before anybody has seen the crumbs.
  const staying = able.filter(({ checksOut }) => checksOut > today + 1)
  const from = staying.length > 0 ? staying : able
  // As good as by chance, as nobody knows the step
  const { id } = from[randomBelow(step, from.length).value]
  const up = withChanged(guests, id, (guest) => ({
    ...headOut(guest, "potter"),
    pottersTo: stores,
    cheese: { does: "goes", since: step } as const,
  }))
  // Who is up gets no less tired, from now on.
  return { ...state, guests: turnMeters({ ...state, guests: up }, config) }
}

const without = ({ cheese: _, pottersTo: __, ...guest }: Guest): Guest => {
  void [_, __]
  return guest
}

/** Somebody on their way back to bed, with what has come of it. */
const goingHome = (guest: Guest, cheese: Guest["cheese"]): Guest => ({
  ...{ ...without(guest), plan: "goUp", doing: "toBed" },
  ...(cheese && { cheese }),
})

/** Somebody who has what they ate on their bill. */
const billed = (guest: Guest, config: Config): Guest => {
  const { costs = 0, were = [] } = guest.ate ?? {}
  const price = Object.entries(mealOf(config)).reduce(
    (sum, [course, many]) =>
      sum + many * config.recipes[course as Course].price,
    0,
  )
  return { ...guest, ate: { costs: costs + price, were } }
}

/** The state once somebody has eaten up. */
const eatenUp = (state: GameState, guest: Guest, config: Config): GameState => {
  const { step, kitchen, guests } = state
  const isPaid = guest.cheese?.may === true
  const after = goingHome(isPaid ? billed(guest, config) : guest, {
    does: isPaid ? "fed" : "ate",
    since: step,
  })
  return {
    ...state,
    guests: withChanged(guests, guest.id, () => after),
    kitchen: kitchen && { ...kitchen, gone: mealOf(config) },
  }
}

/** The state with the crumbs that somebody loses where they are now, if it is time for more. */
const withCrumbs = (
  world: World,
  state: GameState,
  { id, place, room, through }: Guest,
  config: Config,
): GameState => {
  const here = roomAt(world, place)
  const isInRoom = Object.entries(world.guestRooms).some(
    ([name, { bathroom }]) => here === name || here === bathroom,
  )
  if (through || isInRoom || room === null) return state
  const { mudPatch, unitsPerTile } = config
  const { crumbsEvery } = config.cheese
  const crumbs = state.mud.filter(isCrumbs)
  const isFar = (tiles: number) =>
    crumbs.every(
      (each) => distance(middleOf(each), place) >= tiles * unitsPerTile,
    )
  // The last of them right in front of their door
  const { hallwayEntrance } = world.guestRooms[room]
  const isAtDoor = distance(place, hallwayEntrance) < unitsPerTile / 2
  if (!isFar(isAtDoor ? 1 : crumbsEvery)) return state
  const { width, height, x, y } = mudPatch
  const patch: Mud = {
    ...{ id: `mud-${state.step}-${id}-${CRUMBS}`, width, height, work: 0 },
    ...{ x: place.x + x, y: place.y + y },
  }
  return { ...state, mud: withPatch(state.mud, patch) }
}

/** The state after a step of somebody who is up for it, or on their way back. */
const stepEater = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): GameState => {
  const { step, players } = state
  const { cheese, plan, pottersTo, place } = guest
  if (!cheese) return state
  const withGuest = (changed: Guest): GameState => ({
    ...state,
    guests: withChanged(state.guests, guest.id, () => changed),
  })
  const { does, since } = cheese
  if (does === "ate" || does === "fed")
    return plan === "goUp" ? withCrumbs(world, state, guest, config) : state
  if (does !== "goes" && does !== "eats") return state
  const { eats, givesUpAfter, munchEvery } = config.cheese
  if (plan === "stay" && pottersTo) {
    if (step - since > stepsIn(givesUpAfter, config))
      return withGuest(without(guest))
    return isBothered(guest.doing) ? state : withGuest(headOut(guest, "potter"))
  }
  // Something else has come between, such as a fire.
  if (plan !== "potter" || !pottersTo) return withGuest(without(guest))
  const isThere = place.x === pottersTo.x && place.y === pottersTo.y
  if (!isThere || guest.through) return state
  if (does === "goes")
    return withGuest({
      ...guest,
      cheese: { ...cheese, does: "eats", since: step },
    })
  if (isInTalk(players, guest.id))
    return withGuest({ ...guest, cheese: { ...cheese, since: since + 1 } })
  const ate = step - since
  if (ate >= stepsIn(eats, config)) return eatenUp(state, guest, config)
  const line = MUNCHES[Math.floor(ate / munchEvery) % MUNCHES.length]
  return ate % munchEvery === 1
    ? withGuest({ ...guest, says: { line, since: step } })
    : state
}

/** The kitchen, with what is left in the morning after somebody has eaten of it. */
const stepStores = (state: GameState, config: Config): GameState["kitchen"] => {
  const { kitchen } = state
  if (!kitchen?.gone && !kitchen?.left) return kitchen
  const { gone, left, ...others } = kitchen
  const orders = ordersIn(state)
  if (left) return orders.length > 0 ? kitchen : others
  const minute = minutesIntoDay(timeOf(state, config), config)
  const { wakeAt, from } = config.bedtime
  if (!gone || minute < wakeAt || minute >= from) return kitchen
  const leftOf = (course: Course, less: number) =>
    Math.max(
      0,
      orders.filter(({ what }) => coursesOf(what).includes(course)).length -
        less,
    )
  // Of what nobody has eaten there is as much as ever.
  const all = Object.entries(gone).map(([course, less]) => [
    course,
    leftOf(course as Course, less),
  ])
  return orders.length > 0
    ? { ...others, left: Object.fromEntries(all) }
    : others
}

/** The state at the end of a step, with what becomes of who is hungry and of the stores. */
export const stepCheese = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const after = state.guests.reduce(
    (current, guest) =>
      guest.cheese ? stepEater(world, current, guest, config) : current,
    state,
  )
  const kitchen = stepStores(after, config)
  return kitchen === after.kitchen ? after : { ...after, kitchen }
}

/** Whether somebody can be asked about it: at it, or afterwards while they are awake. */
export const canBeCaught = (guest: Guest): boolean => {
  const { cheese, plan, doing, bitten, wants } = guest
  if (!cheese || bitten) return false
  if (cheese.does === "goes" || cheese.does === "eats")
    return plan === "potter" && !cheese.may
  if (cheese.does !== "ate") return false
  const isInRoom =
    plan === "stay" &&
    (doing === "reading" || doing === "working") &&
    !wants &&
    !isHoldingOut(guest)
  return isInRoom || canBeAsked(guest)
}

/** What they say to that, if they can be. */
export const caughtLineOf = (guest: Guest): LineId | undefined => {
  if (!canBeCaught(guest)) return undefined
  const { does } = guest.cheese!
  if (does === "ate") return "ownsUp"
  return does === "goes" ? "goesNowhere" : "ateHalf"
}

/** The guest beside a player whom a tap would ask about it. */
export const catchEaterTapOf = (
  world: World,
  { guests, players }: Pick<GameState, "guests" | "players">,
  { place, talk }: Player,
  config: Config,
): Readonly<{ kind: "talk"; guest: string }> | null => {
  if (talk || isBehindCounter(world, place)) return null
  const eater = guests.find(
    (guest) =>
      canBeCaught(guest) &&
      !isInTalk(players, guest.id) &&
      roomAt(world, guest.place) === roomAt(world, place) &&
      isInReach(place, bodyOf(guest, config), config),
  )
  return eater ? { kind: "talk", guest: eater.id } : null
}

/** What is gone, without what somebody had ordered, who has had that already. */
const lessGone = (
  { gone, ...kitchen }: Kitchen,
  { breakfast }: Guest,
): Kitchen => {
  if (!gone) return kitchen
  const theirs = breakfast ? coursesOf(breakfast.what) : []
  const less = Object.entries(gone).map(([course, many]) => [
    course,
    Math.max(0, many - (theirs.includes(course as Course) ? 1 : 0)),
  ])
  return less.some(([, many]) => many !== 0)
    ? { ...kitchen, gone: Object.fromEntries(less) as Portions }
    : kitchen
}

/** The state once a guest has been told what is to come of it, in the step after this one. */
export const settleCheese = <T extends Pick<GameState, "guests" | "kitchen">>(
  state: T,
  how: CheeseOutcome,
  guestId: string,
  since: number,
  config: Config,
): T => {
  const guest = state.guests.find(({ id }) => id === guestId)
  const { cheese } = guest ?? {}
  if (!guest || !cheese) return state
  const isAtIt = cheese.does === "goes" || cheese.does === "eats"
  if (isAtIt !== (how === "leavesFood" || how === "mayEat")) return state
  if (!isAtIt && cheese.does !== "ate") return state
  const withGuest = (changed: Guest): T => ({
    ...state,
    guests: withChanged(state.guests, guestId, () => changed),
  })
  switch (how) {
    case "leavesFood":
      return withGuest(goingHome(guest, { does: "stopped", since }))
    case "mayEat":
      return withGuest({ ...guest, cheese: { ...cheese, may: true } })
    case "isLetOff":
      return withGuest({ ...guest, cheese: { does: "settled", since } })
    case "paysForFood":
      return withGuest({
        ...billed(guest, config),
        cheese: { does: "billed", since },
      })
    case "goesWithout": {
      const { breakfast: _, ...fed } = guest
      void _
      return {
        ...withGuest({ ...fed, cheese: { does: "settled", since } }),
        kitchen: state.kitchen && lessGone(state.kitchen, guest),
      }
    }
  }
}
