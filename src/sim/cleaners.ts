import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { CleanerId, Config } from "./config"
import type { LineId } from "./dialogue"
import { holdsOn } from "./extras"
import { isFullyClean } from "./faults"
import { cleanersIn, wingOf } from "./hiring"
import {
  canGoOnIn,
  isAtTask,
  isGuestIn,
  nextRoom,
  spotFor,
  taskOf,
  type Task,
  type Worker,
} from "./housework"
import { allCarriedBy, carriedBy, putDownTapOf, tapLitter } from "./litter"
import type { Cleaner, GameState } from "./state"
import { walkToGoal } from "./strolling"
import { middleOf, type Place, type Wing, type World } from "./world"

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

const saying = (here: Here, line: LineId, { step }: GameState): Here =>
  here.says?.line === line ? here : { ...here, says: { line, since: step } }

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** The state after a step of the way to a place, through any doors, or there. */
const walk = (
  world: World,
  state: GameState,
  id: CleanerId,
  here: Here,
  goal: Place,
  config: Config,
): GameState => {
  const pace = { ...config, guestSpeed: config.cleaners[id].speed }
  const { place, through, doors } = walkToGoal(world, state, here, goal, pace)
  const { through: _, busy: __, ...rest } = here
  void [_, __]
  const walked = { ...rest, place, ...(through && { through }) }
  return { ...withHer(state, id, walked), doors }
}

/** The state after a step of a task, or of the way to it. */
const work = (
  world: World,
  state: GameState,
  id: CleanerId,
  before: Here,
  task: Task,
  config: Config,
): GameState => {
  const { busy, ...here } = before
  if (here.through || !isAtTask(world, here.place, task, config)) {
    const spot = spotFor(world, task, config)
    return walk(world, state, id, here, spot, config)
  }
  const steps = (busy?.id === task.id ? busy.steps : 0) + 1
  return steps < task.steps
    ? withHer(state, id, { ...here, busy: { id: task.id, steps } })
    : withHer(task.done(state, here.place), id, here)
}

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
  const isOver =
    carriedBy(state, who.id) === undefined
      ? !canGoOnIn(world, state, room, who, config)
      : isGuestIn(world, state, room)
  if (!isOver) return before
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
  const who = workerOf(world, id, config)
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
      : walk(
          ...([world, state, id] as const),
          ...([saying(here, lines.leaves, state), wayOut, config] as const),
        )
  }
  const task = taskOf(world, state, own, who, config)
  const begun = own === undefined ? here : { ...here, room: own }
  if (task) return work(world, state, id, begun, task, config)
  const waits = middleOf(world.rooms[wing.hallway].floors[0])
  if (hasNothing || here.through) {
    const idle = hasNothing ? saying(here, lines.idle, state) : here
    return walk(world, state, id, idle, waits, config)
  }
  // There is no place for what she has.
  const tap = putDownTapOf(world, state, allCarriedBy(state, id))
  const { place } = here
  return {
    ...withHer(state, id, here),
    ...tapLitter(world, state, tap, { id, place }, config),
  }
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
