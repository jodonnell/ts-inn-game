import {
  isAt,
  isDoneIn,
  puttingDown,
  walkOn,
  workOn,
  type Hand,
} from "./atWork"
import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { CleanerId, Config } from "./config"
import type { LineId } from "./dialogue"
import { holdsOn } from "./extras"
import { isFullyClean } from "./faults"
import { cleanersIn, wingOf } from "./hiring"
import { nextRoom, taskOf, type Worker } from "./housework"
import { carriedBy } from "./litter"
import type { Cleaner, GameState } from "./state"
import { middleOf, type Wing, type World } from "./world"

/*
 * Whoever cleans a wing: hired by the day in the shop, see hiring.ts, once that wing is
 * open. They make up its rooms, one after another and each of them whole, by the same rules
 * as Sally does hers: see housework.ts. With none to do they mop its floors and see to the
 * laundry, and with nothing left at all they wait in its hallway.
 *
 * They come and go on the minute, finish the room they are on, and never stop to smoke. So
 * there is nothing to draw by chance, and a wing more is only one more of them in the
 * config and in rooms.ts.
 */

type Here = NonNullable<Cleaner["here"]>

/** What each says as they come, now and then after a room, as nothing is left, and as they go. */
export const CLEANER_LINES = {
  ramona: {
    comes: "ramonaComes",
    done: ["ramonaNext", "ramonaEatsOff"],
    idle: "ramonaIdle",
    leaves: "ramonaLeaves",
  },
  mortimer: {
    comes: "mortimerComes",
    done: ["mortimerNext", "mortimerLaidOut"],
    idle: "mortimerIdle",
    leaves: "mortimerLeaves",
  },
} as const satisfies Record<
  CleanerId,
  Readonly<Record<"comes" | "idle" | "leaves", LineId>> &
    Readonly<{ done: readonly LineId[] }>
>

/** One of them as housework.ts knows who works. */
export const workerOf = (
  world: World,
  id: CleanerId,
  { cleaners }: Config,
): Worker => {
  const { slowness, tapSteps } = cleaners[id]
  return { id, slowness, tapSteps, wing: wingOf(world, id) }
}

const withHer = (
  state: GameState,
  id: CleanerId,
  here: Here | undefined,
): GameState => {
  const { here: _, ...her } = state.cleaners![id]!
  void _
  const now = here ? { ...her, here } : her
  return { ...state, cleaners: { ...state.cleaners, [id]: now } }
}

const handOf = (world: World, id: CleanerId, config: Config): Hand<Here> => ({
  who: workerOf(world, id, config),
  speed: config.cleaners[id].speed,
  put: (state, here) => withHer(state, id, here),
})

const saying = (here: Here, line: LineId, { step }: GameState): Here =>
  here.says?.line === line ? here : { ...here, says: { line, since: step } }

/** The same with the room behind her that she is done with, or that its guest is back in. */
const outOfRoom = (
  world: World,
  state: GameState,
  before: Here,
  who: Worker,
  config: Config,
): Here => {
  const { room, ...here } = before
  if (room === undefined) return before
  if (!isDoneIn(world, state, room, who, config)) return before
  if (!isFullyClean(world, state, room)) return here
  const { done } = CLEANER_LINES[who.id as CleanerId]
  return saying(here, done[state.step % done.length], state)
}

/** The state after a step of hers at the inn. */
const stepHere = (
  world: World,
  state: GameState,
  id: CleanerId,
  before: Here,
  wing: Wing,
  { isDue, mayBegin }: Readonly<Record<"isDue" | "mayBegin", boolean>>,
  config: Config,
): GameState => {
  const hand = handOf(world, id, config)
  const { who } = hand
  const here = outOfRoom(world, state, before, who, config)
  const hasNothing = carriedBy(state, id) === undefined
  const own =
    here.room ??
    (hasNothing && mayBegin ? nextRoom(world, state, who, config) : undefined)
  const lines = CLEANER_LINES[id]
  if (!isDue && own === undefined && hasNothing) {
    const wayOut = world.wayOut!
    return !here.through && isAt(here.place, wayOut)
      ? withHer(state, id, undefined)
      : walkOn(
          ...([world, state, hand] as const),
          ...([saying(here, lines.leaves, state), wayOut, config] as const),
        )
  }
  const task = taskOf(world, state, own, who, config)
  const begun = own === undefined ? here : { ...here, room: own }
  if (task) return workOn(world, state, hand, begun, task, config)
  const waits = middleOf(world.rooms[wing.hallway].floors[0])
  if (hasNothing || here.through) {
    const idle = hasNothing ? saying(here, lines.idle, state) : here
    return walkOn(world, state, hand, idle, waits, config)
  }
  return puttingDown(world, state, hand, here, config)
}

const stepCleaner = (
  world: World,
  state: GameState,
  id: CleanerId,
  config: Config,
): GameState => {
  const her = state.cleaners?.[id]
  const wing = wingOf(world, id)
  if (!her || !world.wayOut || !wing) return state
  // Not before it is open
  if (!Object.hasOwn(world.rooms, wing.hallway)) return state
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  const minute = now - day * MINUTES_PER_DAY
  const { comes, goes, windsDown } = config.cleaners[id]
  const isDue = holdsOn(her.hired, day) && minute >= comes && minute < goes
  if (her.here) {
    const times = { isDue, mayBegin: isDue && minute < goes - windsDown }
    return stepHere(world, state, id, her.here, wing, times, config)
  }
  if (!isDue) return state
  const { comes: line } = CLEANER_LINES[id]
  return withHer(state, id, saying({ place: world.wayOut }, line, state))
}

/** The state after a step of all of theirs, once Sally has done hers. */
export const stepCleaners = (
  world: World,
  state: GameState,
  config: Config,
): GameState =>
  state.cleaners
    ? cleanersIn(config).reduce(
        (after, id) => stepCleaner(world, after, id, config),
        state,
      )
    : state
