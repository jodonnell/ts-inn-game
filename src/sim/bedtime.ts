import { ceremonyOf, paidOn } from "./ceremony"
import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { endingOverAt } from "./ending"
import type { Inputs, PlayerInput } from "./input"
import { isInReach } from "./reach"
import { shared } from "./shared"
import type { GameState, Player } from "./state"
import { roomAt, type Furniture, type Place, type World } from "./world"

/*
 * Players go to bed in the manager's room, once it is evening. When everybody who
 * is there has, the night goes by many steps at a time, by the same rules as ever:
 * guests come home, sleep and get up as they would have. Then it is morning.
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
): Furniture | undefined => {
  const taken = players.filter(({ inBed }) => inBed !== undefined).length
  return world.rooms[room].furniture.find(({ kind }) => kind === BEDS[taken])
}

/**
 * The day it is to those who are up, if it is late enough in it to go to bed. On the
 * first day it isn't before the ending is over: see ending.ts.
 */
const eveningOf = (
  state: Pick<GameState, "step" | "playFrom">,
  config: Config,
): number | null => {
  const now = minutesAt(playStepAt(state), config)
  const day = dayOf(now, config)
  if (playStepAt(state) < endingOverAt(config)) return null
  return now - day * MINUTES_PER_DAY >= config.bedtime.from ? day : null
}

/** Whether it is late enough to go to bed. */
export const isBedtime = (
  state: Pick<GameState, "step" | "playFrom">,
  config: Config,
): boolean => eveningOf(state, config) !== null

/** The tap that goes to bed, for someone in reach of one that is free. */
export const bedtimeTapOf = (
  world: World,
  state: Pick<GameState, "step" | "playFrom" | "players">,
  place: Place,
  config: Config,
): BedtimeTap | null => {
  const bed = freeBedIn(world, state, roomAt(world, place))
  return bed && isInReach(place, bed, config) && isBedtime(state, config)
    ? { kind: "goToBed" }
    : null
}

/**
 * The player once they are in bed, where they get their breath back, with the report on
 * their day open: see report.ts.
 */
export const goToBed = (
  state: Pick<GameState, "step" | "playFrom" | "payments">,
  player: Player,
  config: Config,
): Player => {
  const { workIn: _, tired: __, puffs: ___, ...rested } = player
  void [_, __, ___]
  const day = eveningOf(state, config)
  if (day === null) return player
  const { steps } = ceremonyOf(paidOn(state, day, config), config)
  return { ...rested, inBed: day, reads: steps }
}

const getUp = (before: Player): Player => {
  const { inBed: _, reads: __, page: ___, ...player } = before
  void [_, __, ___]
  return player
}

/**
 * Whether everybody who is there is in bed and has closed all pages, and somebody is.
 * Then nobody can get up before the morning.
 */
export const isNight = ({ players }: Pick<GameState, "players">): boolean => {
  const there = players.filter(({ away }) => !away)
  return (
    there.length > 0 &&
    there.every(
      ({ inBed, reads }) => inBed !== undefined && reads === undefined,
    )
  )
}

/** A step of someone in bed: until it is night, they can get up again. */
export const stepInBed = (
  state: Pick<GameState, "players">,
  player: Player,
  { interactPressed }: PlayerInput,
): Player => (interactPressed && !isNight(state) ? getUp(player) : player)

/**
 * The state after a step, with whoever is in bed up again if it is morning, also if
 * they still have a page open: nobody misses the day for it.
 */
export const wakeUp = (state: GameState, config: Config): GameState => {
  const now = minutesAt(playStepAt(state), config)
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
