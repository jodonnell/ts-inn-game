import { turnsUpFor } from "@/src/sim/stories/lylesDays"
import { BOX, isOnDesk } from "@/src/sim/boxOnDesk"
import { childAt } from "@/src/sim/mothersBox"
import { waiterAt } from "@/src/sim/otherLobby"
import { ownerAt, ownerDoes } from "@/src/sim/shoe"
import { isFlueBlocked } from "@/src/sim/smoke"
import { frontDoorOf } from "@/src/sim/visitor"
import { openedAt } from "@/src/sim/wind"
import { MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { foundBy, nextRoomOf } from "@/src/sim/inspector"
import { missingIn } from "@/src/sim/vanished"
import {
  isPaid,
  ringOf,
  waitingForSeat,
  weddingNeeds,
  type WeddingNeeds,
} from "@/src/sim/weddingParty"
import {
  isInStreet,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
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
  return {
    ...{ next, found: foundBy(inspector) },
    ...(inspector.isFromBank && { isFromBank: true }),
  }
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

/** For how long the news stays that the fire burns well. */
const FIRE_FED_SECONDS = 6

/**
 * Whether somebody has just put wood on the fire, which burns well now. Never on a freezing
 * evening, when it counts as fed some time ago, to burn down sooner: see cold.ts.
 */
export const isFireFedFor = (state: GameState, config: Config): boolean => {
  const { fed } = state.fire
  // As a game begins it burns by itself, and so does what makes the smoke.
  if (fed === config.startMinute || isFlueBlocked(state)) return false
  const now = timeOf(state, config)
  const steps = stepsIn(now - fed, config)
  return now >= fed && steps < FIRE_FED_SECONDS * config.stepsPerSecond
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

/** And the bar. */
export const isBarNew = (state: GameState, config: Config): boolean =>
  state.bar !== undefined && isMorningOf(state.bar.opensOn, state, config)

/** Whether the door of the cellar has come loose since that morning. */
export const isCellarNew = (
  { cellar }: World,
  state: GameState,
  config: Config,
): boolean =>
  cellar !== undefined && isMorningOf(config.cellar.opensOn, state, config)

/** Whether a wing or a floor is open since that morning, and which of the two. */
export const wingNewsFor = (
  world: World,
  { wings = {}, ...state }: GameState,
  config: Config,
): "wing" | "floor" | null => {
  const opened = Object.keys(wings).find((wing) =>
    isMorningOf(wings[wing].opensOn, state, config),
  )
  if (opened === undefined) return null
  return world.wings?.[opened].over === undefined ? "wing" : "floor"
}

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
  if (!isNew) return null
  const isTrue = turnsUpFor(state, day) === "never"
  return { ...{ turnsUp, day }, ...(isTrue && { isTrue }) }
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

/** Whether somebody waits in the lobby for the box with their mother, the same way. */
export const isMotherWaitedFor = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
  config: Config,
): boolean => {
  const child = childAt(world, state, config)
  return child?.does === "waits" && !isSeen(child.place)
}

/** Whether somebody eats what is meant for breakfast, and it can't be seen: see cheese.ts. */
export const isEatenInKitchen = (
  { guests }: Pick<GameState, "guests">,
  isSeen: IsSeen,
): boolean =>
  guests.some(
    ({ cheese, place }) =>
      cheese?.does === "eats" && !cheese.may && !isSeen(place),
  )

export type BobNews = "knocks" | "lies" | "wrote"

/** What there is to know of Bob, for who can't see it: see bob.ts. */
export const bobNews = (
  { strayBob: bob, bobWrites, step, playFrom }: GameState,
  isSeen: IsSeen,
  config: Config,
): BobNews | null => {
  if (bobWrites !== undefined)
    return timeOf({ step, playFrom }, config) >= bobWrites ? "wrote" : null
  if (!bob || isSeen(bob.place)) return null
  if (bob.does === "lies") return "lies"
  // Not before he has been at a door
  const isAbout = ["waits", "goes", "knocks"].includes(bob.does)
  return isAbout && (bob.does === "knocks" || bob.tried.length > 0)
    ? "knocks"
    : null
}

/** Whether somebody waits there for who is in another lobby, and hasn't been found yet. */
export const isLobbyWaitedIn = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
  config: Config,
): boolean => {
  const waiter = waiterAt(world, state, config)
  const isLost = state.otherLobby?.found === undefined
  return waiter?.does === "waits" && isLost && !isSeen(waiter.place)
}

/** Whether she lies on a floor, but for who sees her there. Until somebody rings, it is a box. */
export const isMotherOnFloor = (
  world: World,
  { mother, keepsakes }: GameState,
  isSeen: IsSeen,
  config: Config,
): boolean => {
  if (mother?.told === undefined || !Object.hasOwn(keepsakes, BOX)) return false
  const at = keepsakes[BOX]
  return at.kind === "floor" && !isOnDesk(world, at, config) && !isSeen(at)
}
