import { frontDoorOf } from "@/src/sim/visitor"
import { openedAt } from "@/src/sim/wind"
import { MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import {
  isPaid,
  ringOf,
  waitingForSeat,
  weddingNeeds,
  type WeddingNeeds,
} from "@/src/sim/weddingParty"
import { isInStreet, type Place, type Rect, type World } from "@/src/sim/world"
import type { CheckedOut } from "../words"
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

/** Where the dog is as he barks. The word stays for both of two barks in a row. */
export const woofIn = (
  { dog, step }: GameState,
  isSeen: IsSeen,
  { dog: { barks } }: Config,
): Place | null => {
  if (!dog?.barks || !isSeen(dog.place)) return null
  const into = (step - dog.barks.since) % barks.every
  const isNow = into >= barks.at[0] && into < barks.at.at(-1)! + barks.lasts
  return isNow ? dog.place : null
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

/** How long the news stays that something has fallen down in the hallway. */
const CLATTER_SECONDS = 8

/** Whether the numbers have just fallen off the doors where they aren't seen: see numbers.ts. */
export const isClatteringFor = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
  config: Config,
): boolean => {
  const { numbers, troubles } = state
  const fell = troubles.due.find(({ id }) => id === "room-numbers")?.at
  if (fell === undefined || Object.keys(numbers).length === 0) return false
  const steps = stepsIn(timeOf(state, config) - fell, config)
  return (
    steps >= 0 &&
    steps < CLATTER_SECONDS * config.stepsPerSecond &&
    !Object.values(world.guestRooms).some(({ hallwayEntrance }) =>
      isSeen(hallwayEntrance),
    )
  )
}

/** The rooms whose repair is done, for as long after all get up on that day. */
export const repairedFor = (
  world: World,
  state: GameState,
  config: Config,
): string[] => {
  const now = timeOf(state, config)
  return Object.entries(state.reopensOn)
    .filter(([, day]) => {
      const told = day * MINUTES_PER_DAY + config.bedtime.wakeAt
      const steps = stepsIn(now - told, config)
      return now >= told && steps < ROOM_SECONDS * config.stepsPerSecond
    })
    .map(([room]) => numberOf(world, room))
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

/** Where the skunk is, but for who sees it there. */
export const skunkInFor = (
  world: World,
  { skunk }: GameState,
  isSeen: IsSeen,
): "street" | "inn" | null => {
  if (!skunk || isSeen(skunk.place)) return null
  return isInStreet(world, skunk.place) ? "street" : "inn"
}

/** What a wedding in the lobby still needs, what has become of it, or that its ring is lost. */
export type WeddingNews =
  | Readonly<{
      is: "planned"
      /** By the clock. */
      hour: number
      minute: number
      needs: readonly (keyof WeddingNeeds)[]
    }>
  | Readonly<{ is: "ringLost" }>
  | Readonly<{ is: "wed" | "off"; amount: number }>

export const weddingNewsFor = (
  world: World,
  state: GameState,
  config: Config,
): WeddingNews | null => {
  const { wedding } = state
  if (!wedding) return null
  const { fee, tip } = config.wedding
  if (wedding.over)
    return wedding.over.how === "wed"
      ? { is: "wed", amount: tip }
      : { is: "off", amount: fee }
  const ring = ringOf(world, state, config)
  if (ring) return ring.by === undefined ? { is: "ringLost" } : null
  // Nobody knows of it before they have said so.
  if (!isPaid(world, state, config) || timeOf(state, config) >= wedding.hour)
    return null
  const needs = weddingNeeds(world, state, config)
  const isThere = waitingForSeat(world, state, config).length > 0
  const minutes = wedding.hour % MINUTES_PER_DAY
  return {
    ...{ is: "planned", hour: Math.floor(minutes / 60), minute: minutes % 60 },
    needs: (["floor", "fire", "coffee", "seats"] as const).filter(
      (each) => needs[each] && (each !== "seats" || isThere),
    ),
  }
}
