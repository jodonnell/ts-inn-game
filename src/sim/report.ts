import { ceremonyOf, dayPaid, paidOn } from "./ceremony"
import { CONFIG, type Config } from "./config"
import type { ChoiceId, LineId } from "./dialogue"
import { leftUndoneIn } from "./faults"
import type { PlayerInput } from "./input"
import type { GameState, Payment, Player } from "./state"
import { answersWithInteract } from "./interaction"
import { toldTo } from "./talking"
import type { World } from "./world"

/** The guest rooms with this left undone in them, on this day. */
const roomsLeftWith = (
  world: World,
  state: GameState,
  what: "room" | "bin",
  day: number,
) =>
  Object.keys(world.guestRooms).filter(
    (room) => leftUndoneIn(world, state, room, day) === what,
  )

/** The money in some payments. */
export const sumOf = (payments: readonly Payment[]): number =>
  payments.reduce((sum, { amount }) => sum + amount, 0)

/** How a day went, for whoever goes to bed at the end of it. */
export type DayReport = Readonly<{
  /** The money that guests paid on it, and on all days until then. */
  taken: number
  takenInAll: number
  /** Who checked out on it, in the order they did. */
  checkedOut: readonly Omit<Payment, "guest" | "paidAt">[]
  /** The guest rooms that aren't made up, by their names. */
  undone: readonly string[]
  /** Those that only lack an empty bin to be fully clean. */
  binsLeft: readonly string[]
}>

/** It is worked out from what the state keeps, and never kept itself. */
export const dayReportOf = (
  world: World,
  state: GameState,
  day: number,
  config: Config,
): DayReport => {
  const onDay = paidOn(state, day, config)
  return {
    taken: sumOf(onDay),
    takenInAll: sumOf(
      state.payments.filter((each) => dayPaid(state, each, config) <= day),
    ),
    checkedOut: onDay.map(({ room, amount, stars, reasons }) => ({
      ...{ room, amount, stars, reasons },
    })),
    undone: roomsLeftWith(world, state, "room", day),
    binsLeft: roomsLeftWith(world, state, "bin", day),
  }
}

/** What a player can answer now, and what to: a guest's line, or the report. */
export type Asked = Readonly<{
  line: LineId | "report"
  choices: readonly ChoiceId[]
  /** Interact does something else where they are, and doesn't pick an answer. */
  interactActs?: boolean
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
  const player = state.players.find(({ id }) => id === playerId)
  const reads = player?.reads
  if (reads === undefined) {
    const told = toldTo(world, state, playerId, config)
    if (!told || !player) return null
    const interactActs = !answersWithInteract(world, state, player, config)
    return { ...told, interactActs }
  }
  return { line: "report", choices: reads === 0 ? ["goodNight"] : [] }
}

/**
 * A step of someone who has the report open: all they can do is skip its reveal, and
 * close it. Neither can be done at once, as the press may be meant for something else.
 */
export const stepReader = (
  state: Pick<GameState, "playFrom" | "payments">,
  player: Player,
  { choice, interactPressed }: PlayerInput,
  config: Config,
): Player => {
  const { reads = 0, ...closed } = player
  const { closeSteps } = config
  if (interactPressed && reads > closeSteps) {
    const { steps } = ceremonyOf(
      paidOn(state, player.inBed ?? 0, config),
      config,
    )
    if (steps - reads >= closeSteps) return { ...player, reads: closeSteps }
  }
  if (reads > 0) return { ...player, reads: reads - 1 }
  return choice === "goodNight" ? closed : player
}
