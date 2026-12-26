import { bedOf, beforeUpset, isAsleep, isInBed } from "./beds"
import { withMeal } from "./breakfast"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { isHot, trayOf } from "./cooking"
import type { LineId } from "./dialogue"
import { without } from "./loose"
import { isBothered } from "./mice"
import { isInReach, isWithin, nearest } from "./reach"
import { coursesOf } from "./recipes"
import { withChanged } from "./shared"
import { bodyOf } from "./standing"
import type { Breakfast, GameState, Guest, Meal, Tray } from "./state"
import { withEater } from "./kitchen"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * Breakfast that is brought to who has ordered it. They have to be awake in their room, and
 * all that they want has to be on the tray. What was wrong with it, if anything, is the
 * worst of it: burnt, late or cold. They eat and pay for it anyway. What becomes of the tray
 * is in washingUp.ts.
 */

type Around = Pick<GameState, "guests" | "trays" | "step" | "playFrom">

/** What they say of it. */
const SAYS = {
  good: "lovesBreakfast",
  burnt: "breakfastIsBurnt",
  late: "breakfastIsLate",
  cold: "breakfastIsCold",
} as const satisfies Record<Exclude<Meal, "none">, LineId>

/** What a tap with a tray in hand does by somebody who waits for breakfast: give it, */
export type ServeTap =
  | Readonly<{ kind: "serveBreakfast"; guest: string }>
  /** or nothing, as that isn't what they want. */
  | Readonly<{ kind: "notOrdered"; guest: string }>

/** Whether all that somebody wants is on a tray, with just what they want in a sandwich. */
export const isOrderOn = ({ what, fillings }: Breakfast, tray: Tray): boolean =>
  coursesOf(what).every((course) => tray[course] !== undefined) &&
  (!fillings ||
    (fillings.length === tray.fillings?.length &&
      fillings.every((each) => tray.fillings?.includes(each))))

/** Who waits for breakfast in a room, and could be handed it. */
export const waitingIn = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  room: string,
): readonly (Guest & Readonly<{ breakfast: Breakfast }>)[] =>
  guests.filter(
    (guest): guest is Guest & Readonly<{ breakfast: Breakfast }> =>
      guest.breakfast !== undefined &&
      guest.room === room &&
      roomAt(world, guest.place) === room &&
      !isAsleep(guest),
  )

/** What somebody is handed their breakfast at: their bed, their chair, or themselves. */
const servedAt = (
  world: World,
  guest: Guest,
  room: string,
  config: Config,
): Rect => {
  const chair = world.rooms[room].furniture.find(
    (each) => each.kind === "desk-chair" && isWithin(guest.place, each),
  )
  const seat = isInBed(guest) ? bedOf(world, room) : chair
  return seat ?? bodyOf(guest, config)
}

/** What a tap with a tray in hand would do for a guest from here, if there is one. */
export const serveBreakfastTapOf = (
  world: World,
  state: Around,
  place: Place,
  playerId: string,
  config: Config,
): ServeTap | null => {
  const tray = trayOf(state, playerId)?.[1]
  if (!tray) return null
  const room = roomAt(world, place)
  const near = waitingIn(world, state, room).filter((guest) =>
    isInReach(place, servedAt(world, guest, room, config), config),
  )
  const isTheirs = (guest: (typeof near)[number]) =>
    isOrderOn(guest.breakfast, tray)
  const guest =
    nearest(
      place,
      near.filter(isTheirs).map((each) => ({ ...bodyOf(each, config), each })),
    )?.each ?? near[0]
  if (!guest) return null
  const kind = isTheirs(guest) ? "serveBreakfast" : "notOrdered"
  return { kind, guest: guest.id }
}

/** How a breakfast is that is on a tray, for who gets it now. */
const mealOn = (
  tray: Tray,
  { what, by }: Breakfast,
  state: Pick<GameState, "step" | "playFrom">,
  config: Config,
): Exclude<Meal, "none"> => {
  if (coursesOf(what).some((course) => tray[course] === "burnt")) return "burnt"
  if (timeOf(state, config) > by) return "late"
  const isHadHot = coursesOf(what).some(
    (course) => config.recipes[course].isHot,
  )
  return !isHadHot || isHot(tray, state.step, config) ? "good" : "cold"
}

/** Somebody with their breakfast, who says what they think of it, unless they are upset. */
const eats = (
  guest: Guest,
  meal: Exclude<Meal, "none">,
  since: number,
  config: Config,
): Guest => {
  const fed = withMeal(guest, meal, config)
  const doing = beforeUpset(guest.doing)
  if (isBothered(doing)) return fed
  const says = { line: SAYS[meal], since }
  return { ...fed, ...(doing && { doing }), says }
}

/**
 * The state after a player's tap by who waits, in the step after `before`. It changes
 * nothing if someone settled before them has brought it.
 */
export const serveBreakfast = <
  T extends Pick<GameState, "guests" | "trays" | "kitchen">,
>(
  state: T,
  tap: ServeTap,
  playerId: string,
  before: Pick<GameState, "step" | "playFrom">,
  config: Config,
): T => {
  const { guests, trays, kitchen } = state
  const [id, tray] = trayOf(state, playerId) ?? []
  const { breakfast, room } = guests.find((each) => each.id === tap.guest) ?? {}
  if (tap.kind === "notOrdered" || !tray || !breakfast) return state
  if (!kitchen || !room) return state
  if (!isOrderOn(breakfast, tray)) return state
  const meal = mealOn(tray, breakfast, before, config)
  return {
    ...state,
    trays: without(trays, id),
    kitchen: withEater(kitchen, id!, room, timeOf(before, config), config),
    guests: withChanged(guests, tap.guest, (guest) =>
      eats(guest, meal, before.step + 1, config),
    ),
  }
}
