import { ceremonyOf, paidOn } from "./ceremony"
import { MINUTES_PER_DAY, minutesIntoDay, dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import { isEndingOver } from "./ending"
import type { Inputs, PlayerInput } from "@/src/shared/sim/input"
import { isOnFloor } from "./onTheFloor"
import { isInReach } from "./reach"
import { shared } from "./shared"
import { strayOf } from "./sleepwalking"
import type { GameState, Player } from "./state"
import { roomAt, type Furniture, type Place, type World } from "./world"

/*
 * Players go to bed in the manager's room, once it is evening. When everybody who
 * is there has, the night goes by many steps at a time, by the same rules as ever:
 * guests come home, sleep and get up as they would have. Then it is morning. Whoever
 * isn't in bed by midnight falls asleep where they are, and that is as good.
 */

/** What a tap at a bed that is free does in the evening. */
export type BedtimeTap = Readonly<{ kind: "goToBed" }>

/** What players sleep in: the first of them has the bed, and the second the daybed. */
const BEDS: readonly Furniture["kind"][] = ["bed", "daybed"]

/** The bed in a room for the next who goes to sleep there, if any is left. */
export const freeBedIn = (
  world: World,
  {
    players,
    brokenBed,
  }: Pick<GameState, "players"> & Partial<Pick<GameState, "brokenBed">>,
  room: string,
  config: Config,
): Furniture | undefined => {
  const taken = players.filter(
    (player) => player.inBed !== undefined && !isOnFloor(world, player, config),
  ).length
  // With a guest in the first, they squeeze into the second.
  const next = brokenBed?.takes ? "daybed" : BEDS[taken]
  return world.rooms[room].furniture.find(({ kind }) => kind === next)
}

type Evening = Pick<GameState, "step" | "playFrom" | "visit">

/**
 * The day it is to those who are up, if it is late enough in it to go to bed. On the
 * first day it isn't before the ending is over: see ending.ts.
 */
const eveningOf = (state: Evening, config: Config): number | null => {
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  if (!isEndingOver(state, config)) return null
  return minutesIntoDay(now, config) >= config.bedtime.from ? day : null
}

/** Whether it is late enough to go to bed. */
export const isBedtime = (state: Evening, config: Config): boolean =>
  eveningOf(state, config) !== null

/** The tap that goes to bed, for someone in reach of one that is free. */
export const bedtimeTapOf = (
  world: World,
  state: Evening &
    Pick<GameState, "players"> &
    Partial<Pick<GameState, "brokenBed">>,
  place: Place,
  config: Config,
): BedtimeTap | null => {
  const bed = freeBedIn(world, state, roomAt(world, place), config)
  return bed && isInReach(place, bed, config) && isBedtime(state, config)
    ? { kind: "goToBed" }
    : null
}

/**
 * The player once they are in bed, where they get their breath back, with the report on
 * their day open: see report.ts. It can come so many steps later.
 */
export const goToBed = (
  state: Evening & Pick<GameState, "payments">,
  player: Player,
  config: Config,
  later = 0,
): Player => {
  const { workIn: _, tired: __, puffs: ___, ...rested } = player
  void [_, __, ___]
  const day = eveningOf(state, config)
  if (day === null) return player
  const { steps } = ceremonyOf(paidOn(state, day, config), config)
  return { ...rested, inBed: day, reads: steps + later }
}

/** The player once they are up again. */
export const getUp = (before: Player): Player => {
  const { inBed: _, reads: __, page: ___, ...player } = before
  void [_, __, ___]
  return player
}

type Sleeping = Pick<GameState, "players" | "guests">
type Trouble = Pick<GameState, "guests" | "brokenBed" | "roused">

/** Whether somebody has to be seen to who is about in their sleep, or whose bed is broken. */
const isSomebodyInNeed = ({ guests, brokenBed }: Trouble): boolean =>
  strayOf({ guests }) !== undefined || (brokenBed !== null && !brokenBed.takes)

/**
 * Whether it is so late that nobody can be up: who is falls asleep on the floor where they
 * are. But somebody may have to be seen to, or had to a little while ago.
 */
export const isPastMidnight = (
  state: Evening & Trouble,
  config: Config,
): boolean => {
  const { at, rousedFor } = config.bedtime.falls
  const now = timeOf(state, config)
  const { roused = -Infinity } = state
  return (
    minutesIntoDay(now, config) >= at &&
    isBedtime(state, config) &&
    now >= roused + rousedFor &&
    !isSomebodyInNeed(state)
  )
}

/** The state after a step, with when somebody last had to be seen to in the night. */
export const stepRoused = (state: GameState, config: Config): GameState => {
  const { roused } = state
  const now = Math.floor(timeOf(state, config))
  if (isSomebodyInNeed(state) && isBedtime(state, config))
    return roused === now ? state : { ...state, roused: now }
  if (roused === undefined) return state
  if (now < roused + config.bedtime.falls.rousedFor) return state
  const { roused: _, ...others } = state
  void _
  return others
}

/**
 * Whether everybody who is there is in bed and has closed all pages, and somebody is.
 * Then nobody can get up before the morning. But while a guest is about in their sleep, it
 * goes by no faster than the day, and players can get up to see to them.
 */
export const isNight = ({ players, guests }: Sleeping): boolean => {
  if (strayOf({ guests })) return false
  const there = players.filter(({ away }) => !away)
  return (
    there.length > 0 &&
    there.every(
      ({ inBed, reads }) => inBed !== undefined && reads === undefined,
    )
  )
}

/** Whether who is in bed can get up again: until it is night, or past midnight. */
export const canGetUp = (
  state: Sleeping & Evening & Trouble,
  config: Config,
): boolean => !isNight(state) && !isPastMidnight(state, config)

/** A step of someone in bed. */
export const stepInBed = (
  state: Sleeping & Evening & Trouble,
  player: Player,
  { interactPressed }: PlayerInput,
  config: Config,
): Player =>
  interactPressed && canGetUp(state, config) ? getUp(player) : player

/**
 * The state after a step, with whoever is in bed up again if it is morning, also if
 * they still have a page open: nobody misses the day for it.
 */
export const wakeUp = (state: GameState, config: Config): GameState => {
  const now = timeOf(state, config)
  const isOver = ({ inBed }: Player) =>
    inBed !== undefined &&
    now >= (inBed + 1) * MINUTES_PER_DAY + config.bedtime.wakeAt
  const players = state.players.map((player) =>
    isOver(player) ? getUp(player) : player,
  )
  return { ...state, players: shared(state.players, players) }
}

/** Only who is away, for the steps of a night that nobody does anything in. */
export const onlyAway = (inputs: Inputs): Inputs =>
  Object.fromEntries(Object.entries(inputs).filter(([, { away }]) => away))
