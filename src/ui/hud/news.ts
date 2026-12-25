import { frontDoorOf } from "@/src/sim/visitor"
import { openedAt } from "@/src/sim/wind"
import { MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Rect, type World } from "@/src/sim/world"
import { foundBy, nextRoomOf } from "@/src/sim/inspector"
import { missingIn } from "@/src/sim/vanished"
import type { CheckedOut, LyleNews, Inspected, Inspecting } from "../words"
import { numberOf, type IsSeen, type Person } from "./places"

/** For how many steps the word for a bite is there. */
const CHOMP_STEPS = 16

export const chompedIn = (
  { players, guests }: GameState,
  isSeen: IsSeen,
  { goose: { yelpSteps } }: Config,
): Person[] => [
  ...players
    .filter(
      ({ bitten }) =>
        bitten && !bitten.by && yelpSteps - bitten.left < CHOMP_STEPS,
    )
    .filter(({ place }) => isSeen(place))
    .map(({ id }) => ({ kind: "player" as const, id })),
  ...guests
    .filter(({ bitten }) => bitten && bitten.steps < CHOMP_STEPS)
    .filter(({ place }) => isSeen(place))
    .map(({ id }) => ({ kind: "guest" as const, id })),
]

/** For how many steps the bang is there. */
const BANG_STEPS = 24

/** The front door, just as the wind throws it open. */
export const bangedIn = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
): Rect | null => {
  const opened = openedAt(state)
  const isNow = opened !== null && state.step - opened < BANG_STEPS
  return (isNow && isSeen(world.desk) && frontDoorOf(world)) || null
}

/** How long the news stays that a guest has checked out. */
const CHECKED_OUT_SECONDS = 6

export const checkedOutFor = (
  world: World,
  { payments, step }: GameState,
  { stepsPerSecond }: Config,
): CheckedOut[] =>
  payments
    .filter(
      ({ paidAt }) => step < paidAt + CHECKED_OUT_SECONDS * stepsPerSecond,
    )
    .map(({ room, amount, stars }) => ({
      ...{ room: numberOf(world, room), amount, stars },
    }))

/**
 * How long the news stays that the storm has got into a room, or that one is repaired, as
 * it is a lot to take in.
 */
const ROOM_SECONDS = 12

/** The rooms that the storm has just got into. */
export const stormGotIntoFor = (
  world: World,
  { stormHit, step }: GameState,
  { stepsPerSecond }: Config,
): string[] =>
  Object.entries(stormHit)
    .filter(([, hit]) => step < hit + ROOM_SECONDS * stepsPerSecond)
    .map(([room]) => numberOf(world, room))

/** Whether all have just got up on this day. */
const isMorningOf = (day: number, state: GameState, config: Config) => {
  const now = timeOf(state, config)
  const told = day * MINUTES_PER_DAY + config.bedtime.wakeAt
  const steps = stepsIn(now - told, config)
  return now >= told && steps < ROOM_SECONDS * config.stepsPerSecond
}

/** What the health inspector has on their list, and where they look next, for everybody. */
export const inspectingFor = (
  world: World,
  state: GameState,
  config: Config,
): Inspecting | null => {
  const { inspector, inspections } = state
  if (!inspector || inspections.some(({ at }) => isNews(state, at, config)))
    return null
  const room = nextRoomOf(world, state, config)
  const next =
    room === undefined
      ? null
      : Object.hasOwn(world.guestRooms, room)
        ? { room: numberOf(world, room) }
        : ({
            place: room === roomAt(world, world.desk) ? "lobby" : "closet",
          } as const)
  return { next, found: foundBy(inspector) }
}

const isNews = (
  { step }: GameState,
  since: number,
  { stepsPerSecond }: Config,
) => step < since + ROOM_SECONDS * stepsPerSecond

/** What came of the last inspection, for as long as that is news. */
export const inspectedFor = (
  state: GameState,
  config: Config,
): Inspected | null => {
  const last = state.inspections.at(-1)
  if (!last || !isNews(state, last.at, config)) return null
  return { found: last.found, fine: last.fine }
}

/** The rooms whose repair is done, for as long after all get up on that day. */
export const repairedFor = (
  world: World,
  state: GameState,
  config: Config,
): string[] =>
  Object.entries(state.reopensOn)
    .filter(([, day]) => isMorningOf(day, state, config))
    .map(([room]) => numberOf(world, room))

/** Whether the kitchen is open since that morning. */
export const isKitchenNew = (state: GameState, config: Config): boolean =>
  state.kitchen !== null && isMorningOf(state.kitchen.opensOn, state, config)

/** That the handyman is late or doesn't come, for as long after he has let everybody know. */
export const lyleNewsFor = (
  state: GameState,
  config: Config,
): LyleNews | null => {
  const { day = 0, turnsUp } = state.handyman ?? {}
  if (!turnsUp) return null
  const told = day * MINUTES_PER_DAY + config.handyman.tellsAt
  const now = timeOf(state, config)
  const isNew =
    now >= told &&
    stepsIn(now - told, config) < ROOM_SECONDS * config.stepsPerSecond
  return isNew ? { turnsUp, day } : null
}

/** The rooms of those who wait at the desk to check out, but for who sees them there. */
export const checkingOutFor = (
  world: World,
  { guests }: GameState,
  isSeen: IsSeen,
): string[] =>
  guests.flatMap(({ plan, room, place }) =>
    plan === "checkOut" && room !== null && !isSeen(place)
      ? [numberOf(world, room)]
      : [],
  )

/** The rooms of those who still wait for their luggage to be brought down. */
export const luggageDownFor = (world: World, { guests }: GameState): string[] =>
  guests.flatMap(({ plan, room, asksDown, luggageDown }) =>
    plan === "stay" && room !== null && asksDown !== undefined && !luggageDown
      ? [numberOf(world, room)]
      : [],
  )
/** The room whose guest has vanished, while their taxi waits, or null. */
export const taxiWaitsFor = (world: World, state: GameState): string | null => {
  const room = missingIn(state)?.room
  return room ? numberOf(world, room) : null
}
