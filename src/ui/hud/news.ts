import { ownerAt, ownerDoes } from "@/src/sim/shoe"
import { frontDoorOf } from "@/src/sim/visitor"
import { openedAt } from "@/src/sim/wind"
import { MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { Rect, World } from "@/src/sim/world"
import type { CheckedOut, LyleNews } from "../words"
import { numberOf, type IsSeen, type Person } from "./places"

/** For how many steps the word for a bite is there. */
const CHOMP_STEPS = 16

export const chompedIn = (
  { players, guests }: GameState,
  isSeen: IsSeen,
  { goose: { yelpSteps } }: Config,
): Person[] => [
  ...players
    .filter(({ bitten }) => bitten && yelpSteps - bitten.left < CHOMP_STEPS)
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
 * How long the news stays that the storm has got into a room, that one is repaired, or
 * that the clocks went back, as it is a lot to take in.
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

/** Whether it is only so long since all got up on a day. */
const isMorningOf = (day: number, state: GameState, config: Config) => {
  const now = timeOf(state, config)
  const told = day * MINUTES_PER_DAY + config.bedtime.wakeAt
  const steps = stepsIn(now - told, config)
  return now >= told && steps < ROOM_SECONDS * config.stepsPerSecond
}

/** Whether to tell that the clocks went back in the night: see clocksBack.ts. */
export const haveClocksGoneBackFor = (
  state: GameState,
  config: Config,
): boolean =>
  state.troubles.due.some(({ id }) => id === "clocks") &&
  isMorningOf(state.troubles.day, state, config)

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
/** Whether whose shoe it is waits out front for it, but for who sees them there. */
export const isShoeWaitedFor = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
  config: Config,
): boolean => {
  const at = ownerAt(world, state, config)
  const isWaiting = ownerDoes(world, state, config) === "waits"
  return at !== null && isWaiting && !isSeen(at)
}
