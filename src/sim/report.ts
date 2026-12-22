import { billOf } from "./checkingOut"
import { minutesAt, playStepAt } from "./clock"
import { CONFIG, type Config } from "./config"
import type { ChoiceId, LineId } from "./dialogue"
import { leftUndoneIn } from "./faults"
import type { PlayerInput } from "./input"
import { isDripping } from "./leaks"
import { dayOf } from "./nights"
import type { GameState, Player, Report } from "./state"
import { isStayingOn, stayOf } from "./stays"
import { toldTo } from "./talking"
import type { World } from "./world"

/** How it all went, as things are now. */
const reportOn = (world: World, state: GameState, config: Config): Report => {
  const guest = state.guests.find(({ wasHere }) => !wasHere)
  const today = dayOf(minutesAt(playStepAt(state), config))
  const leftWith = (what: "room" | "bin") =>
    Object.keys(world.guestRooms).filter(
      (room) => leftUndoneIn(world, state, room, today) === what,
    )
  return {
    toPay: guest ? billOf(guest, config) : 0,
    stay: guest ? stayOf(guest, config) : null,
    undone: leftWith("room"),
    binsLeft: leftWith("bin"),
  }
}

/** What a player can answer now, and what to: a guest's line, or the report. */
export type Asked = Readonly<{
  line: LineId | "report"
  choices: readonly ChoiceId[]
}>

/**
 * It is null for someone who isn't talking and doesn't read the report. They can't
 * close that at first. And in a game that runs in another window, it is asked of
 * what this one has got. So no press from before it was there can close it.
 */
export const askedOf = (
  world: World,
  state: GameState,
  playerId: string,
  config: Config = CONFIG,
): Asked | null => {
  const reads = state.players.find(({ id }) => id === playerId)?.reads
  if (reads === undefined) return toldTo(world, state, playerId, config)
  return { line: "report", choices: reads === 0 ? ["playOn"] : [] }
}

/** A step of someone who has the report open: all they can do is close it. */
export const stepReader = (player: Player, { choice }: PlayerInput): Player => {
  const { reads = 0, ...closed } = player
  if (reads > 0) return { ...player, reads: reads - 1 }
  return choice === "playOn" ? closed : player
}

/**
 * Whether all is done, with every guest settled in, if some of them are out for
 * a while, and nobody is in the middle of anything: of talking, or of holding E.
 */
const isQuiet = ({ guests, mud, leaks, players }: GameState) =>
  guests.every(isStayingOn) &&
  !Object.values(leaks).some(isDripping) &&
  mud.length === 0 &&
  players.every(
    ({ talk, workIn }) => talk === undefined && workIn === undefined,
  )

/**
 * The state with the report after a step. It never comes once the guest it is
 * about has checked out, as nobody is left to tell of.
 */
export const stepReport = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { report, guests } = state
  if (typeof report !== "number") return state
  const hasCheckedOut = guests.some(
    ({ wasHere, plan, room }) => !wasHere && plan === "leave" && room !== null,
  )
  if (hasCheckedOut) return { ...state, report: null }
  const quiet = isQuiet(state) ? report + 1 : 0
  if (quiet < config.reportSteps) return { ...state, report: quiet }
  return {
    ...state,
    report: reportOn(world, state, config),
    players: state.players.map((player) => ({
      ...player,
      reads: config.closeSteps,
    })),
  }
}
