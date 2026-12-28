import { ceremonyOf, paidOn } from "./ceremony"
import { MINUTES_PER_DAY, minutesIntoDay, dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import { isEndingOver } from "./ending"
import type { Inputs, PlayerInput } from "@/src/shared/sim/input"
import { isOnFloor } from "./onTheFloor"
import { isInReach } from "./reach"
import { shared } from "./shared"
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
  { players }: Pick<GameState, "players">,
  room: string,
  config: Config,
): Furniture | undefined => {
  const taken = players.filter(
    (player) => player.inBed !== undefined && !isOnFloor(world, player, config),
  ).length
  return world.rooms[room].furniture.find(({ kind }) => kind === BEDS[taken])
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
  state: Evening & Pick<GameState, "players">,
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

/** Whether they are in bed for something else than a night, and nothing wakes them. */
export const isSleepingOff = ({ sleepsUntil }: Pick<Player, "sleepsUntil">) =>
  sleepsUntil !== undefined

/** The player once they are up again. */
const getUp = (before: Player): Player => {
  const { inBed: _, reads: __, page: ___, ...others } = before
  const { sleepsUntil: ____, ...player } = others
  void [_, __, ___, ____]
  return player
}

type Sleeping = Pick<GameState, "players"> &
  Readonly<{
    /** Somebody is up whom these rules know nothing of. It is given for a step, and never kept. */
    isUpElsewhere?: true
  }>

/** Whether it is so late that nobody can be up: who is falls asleep on the floor where they are. */
export const isPastMidnight = (state: Evening, config: Config): boolean =>
  minutesIntoDay(timeOf(state, config), config) >= config.bedtime.falls.at &&
  isBedtime(state, config)

/**
 * Whether everybody who is there is in bed and has closed all pages, and somebody is.
 * Then nobody can get up before the morning.
 */
export const isNight = ({ players, isUpElsewhere }: Sleeping): boolean => {
  if (isUpElsewhere) return false
  const there = players.filter(({ away }) => !away)
  return (
    there.length > 0 &&
    there.every(
      ({ inBed, reads }) => inBed !== undefined && reads === undefined,
    )
  )
}

/** Whether who is in bed can get up again: until it is night, or past midnight. */
export const canGetUp = (state: Sleeping & Evening, config: Config): boolean =>
  !isNight(state) && !isPastMidnight(state, config)

/** A step of someone in bed. */
export const stepInBed = (
  state: Sleeping & Evening,
  player: Player,
  { interactPressed }: PlayerInput,
  config: Config,
): Player =>
  interactPressed && !isSleepingOff(player) && canGetUp(state, config)
    ? getUp(player)
    : player

/**
 * The state after a step, with whoever is in bed up again if it is morning, also if
 * they still have a page open: nobody misses the day for it.
 */
export const wakeUp = (state: GameState, config: Config): GameState => {
  const now = timeOf(state, config)
  const isOver = ({ inBed, sleepsUntil = Infinity }: Player) =>
    inBed !== undefined &&
    (state.step >= sleepsUntil ||
      now >= (inBed + 1) * MINUTES_PER_DAY + config.bedtime.wakeAt)
  const players = state.players.map((player) =>
    isOver(player) ? getUp(player) : player,
  )
  return { ...state, players: shared(state.players, players) }
}

/** Only who is away, for the steps of a night that nobody does anything in. */
export const onlyAway = (inputs: Inputs): Inputs =>
  Object.fromEntries(Object.entries(inputs).filter(([, { away }]) => away))
