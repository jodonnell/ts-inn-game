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
import { beginsAt, isLivingIn, type LivingIn } from "./livingIn"
import { carriedBy } from "./litter"
import type { Cleaner, GameState } from "./state"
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

/** What one of them does. Who lives at the inn does all the wings that need somebody. */
const wingFor = (
  world: World,
  id: CleanerId,
  config: Config,
): Worker["wing"] => {
  const own = wingOf(world, id)
  if (!own) return undefined
  const all = isLivingIn(config, id)
    ? Object.values(world.wings!).filter(({ cleaner }) => cleaner)
    : [own]
  return {
    guestRooms: all.flatMap(({ guestRooms }) => guestRooms),
    hallways: all.map(({ hallway }) => hallway),
  }
}

/** One of them as housework.ts knows who works. */
export const workerOf = (
  world: World,
  id: CleanerId,
  config: Config,
): Worker => {
  const { slowness, tapSteps } = config.cleaners[id]
  return { id, slowness, tapSteps, wing: wingFor(world, id, config) }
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
  {
    isDue,
    mayBegin,
    wayOut,
  }: Readonly<Record<"isDue" | "mayBegin", boolean> & { wayOut: Place }>,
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

/**
 * The state after a step of one who lives at the inn: she begins where she is, and is off from where she
 * stands. Whatever she needs to work, once it isn't there she stops at once.
 */
const stepLivingIn = (
  world: World,
  state: GameState & LivingIn,
  id: CleanerId,
  wing: Wing,
  config: Config,
): GameState => {
  const works = state.atInn?.[id]
  const now = timeOf(state, config)
  const isDue = works !== undefined && now < works.until
  const here = state.cleaners?.[id]?.here
  if (!here) {
    if (!works || !isDue) return state
    const cleaners = { ...state.cleaners, [id]: { hired: [] } }
    const begun = beginsAt(works)
    const { comes } = CLEANER_LINES[id]
    return withHer({ ...state, cleaners }, id, saying(begun, comes, state))
  }
  if (works?.waits) return state
  const waits = middleOf(world.rooms[wing.hallway].floors[0])
  if (!works) {
    const hand = handOf(world, id, config)
    // In a doorway she would be in the way.
    if (here.through) return walkOn(world, state, hand, here, waits, config)
    return carriedBy(state, id) === undefined
      ? withHer(state, id, undefined)
      : puttingDown(world, state, hand, here, config)
  }
  const { windsDown } = config.cleaners[id]
  const times = {
    ...{ isDue, mayBegin: now < works.until - windsDown },
    wayOut: here.through ? waits : here.place,
  }
  return stepHere(world, state, id, here, wing, times, config)
}

const stepCleaner = (
  world: World,
  state: GameState,
  id: CleanerId,
  config: Config,
): GameState => {
  const { wayOut } = world
  const wing = wingOf(world, id)
  if (!wayOut || !wing) return state
  // Not before it is open
  if (!Object.hasOwn(world.rooms, wing.hallway)) return state
  if (isLivingIn(config, id))
    return stepLivingIn(world, state, id, wing, config)
  const her = state.cleaners?.[id]
  if (!her) return state
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  const minute = now - day * MINUTES_PER_DAY
  const { comes, goes, windsDown } = config.cleaners[id]
  const isDue = holdsOn(her.hired, day) && minute >= comes && minute < goes
  if (her.here) {
    const mayBegin = isDue && minute < goes - windsDown
    const times = { isDue, mayBegin, wayOut }
    return stepHere(world, state, id, her.here, wing, times, config)
  }
  if (!isDue) return state
  const { comes: line } = CLEANER_LINES[id]
  return withHer(state, id, saying({ place: wayOut }, line, state))
}

/** The state after a step of all of theirs, once Sally has done hers. */
export const stepCleaners = (
  world: World,
  state: GameState,
  config: Config,
): GameState =>
  state.cleaners || cleanersIn(config).some((id) => isLivingIn(config, id))
    ? cleanersIn(config).reduce(
        (after, id) => stepCleaner(world, after, id, config),
        state,
      )
    : state
