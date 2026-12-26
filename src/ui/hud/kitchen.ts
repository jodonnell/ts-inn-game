import { ordersIn, type Order } from "@/src/sim/breakfast"
import { MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import {
  cookedOn,
  hasKey,
  isAnyOn,
  isHot,
  trayOf,
  traysLeft,
} from "@/src/sim/cooking"
import { COURSES } from "@/src/sim/recipes"
import type {
  Cooked,
  Course,
  GameState,
  Kitchen,
  Player,
} from "@/src/sim/state"
import { roomAt, type World } from "@/src/sim/world"
import { numberOf } from "./places"

/** Somebody's breakfast on the note, with the number of their room. */
export type OrderHud = Pick<Order, "guest" | "what"> &
  Readonly<{
    room: string
    by: Readonly<{ hour: number; minute: number }>
    /** It is past that. */
    isLate: boolean
  }>

const timeOfDay = (minutes: number) => ({
  hour: Math.floor((minutes % MINUTES_PER_DAY) / 60),
  minute: minutes % 60,
})

/** Whether the players are up on the day that something is due on. */
const isItsMorning = (by: number, now: number, { bedtime }: Config) =>
  now >= Math.floor(by / MINUTES_PER_DAY) * MINUTES_PER_DAY + bedtime.wakeAt

/**
 * Who wants what for breakfast and by when, for who is up: in the kitchen as soon as it is
 * ordered, and anywhere from the morning on.
 */
export const ordersFor = (
  world: World,
  state: GameState,
  { place, inBed }: Player,
  config: Config,
): OrderHud[] => {
  if (inBed !== undefined) return []
  const now = timeOf(state, config)
  const isInKitchen = roomAt(world, place) === world.kitchen
  return ordersIn(state)
    .filter(({ by }) => isInKitchen || isItsMorning(by, now, config))
    .map(({ guest, room, what, by }) => ({
      ...{ guest, what, room: numberOf(world, room) },
      ...{ by: timeOfDay(by), isLate: now > by },
    }))
}

/** How much is left for breakfast after a night in which somebody ate of it. */
export const foodLeftFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Kitchen["left"] | null =>
  state.kitchen?.left && ordersFor(world, state, player, config).length > 0
    ? state.kitchen.left
    : null

/** Something that is being made in the kitchen, and how far it is. */
export type CookingHud = Readonly<{ course: Course; how: Cooked | "raw" }>

/** All of that, for who is in there. */
export const cookingFor = (
  world: World,
  state: GameState,
  { place, inBed }: Player,
  config: Config,
): CookingHud[] => {
  if (inBed !== undefined || roomAt(world, place) !== world.kitchen) return []
  return COURSES.flatMap((course) => {
    const how = cookedOn(state, course, config)
    return how === null ? [] : [{ course, how }]
  })
}

/** Whether what is on the tray that they have in hand is still hot, or null for none. */
export const trayFor = (
  state: GameState,
  { id }: Player,
  config: Config,
): "hot" | "cold" | null => {
  const tray = trayOf(state, id)?.[1]
  if (!tray || !isAnyOn(tray)) return null
  return isHot(tray, state.step, config) ? "hot" : "cold"
}

/** Whether they are in the kitchen with a key in hand, and so can't take a tray. */
export const needsBothHands = (
  world: World,
  state: GameState,
  { id, place, inBed }: Player,
): boolean =>
  inBed === undefined &&
  roomAt(world, place) === world.kitchen &&
  hasKey(state, id)

/** Whether they are in the kitchen, and all trays are somewhere else, or are to be washed up. */
export const hasNoTrays = (
  world: World,
  state: GameState,
  { place, inBed }: Player,
  config: Config,
): boolean =>
  inBed === undefined &&
  roomAt(world, place) === world.kitchen &&
  traysLeft(state, config) === 0
