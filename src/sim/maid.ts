import { MINUTES_PER_DAY, dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import {
  canGoOnIn,
  isAtTask,
  isGuestIn,
  nextRoom,
  SALLY,
  sallyBy,
  spotFor,
  taskOf,
  type Task,
} from "./housework"
import { extrasIn, hasExtraOn } from "./extras"
import { daysOfTell, LYLE } from "./hiring"
import { QUARREL_LINES } from "./feud"
import { gloat, OF_EXTRAS, tellOf } from "./grumbling"
import { allCarriedBy, carriedBy, putDownTapOf, tapLitter } from "./litter"
import type { LineId } from "./dialogue"
import { beginsAt, isLivingIn, type LivingIn } from "./livingIn"
import { helpHerself, speedOfHers, stepsDoneIn, wayToCoffee } from "./pickMeUp"
import { isAtCoffee } from "./pot"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import type { GameState, Maid } from "./state"
import { suiteOf, roomAt, type Place, type World } from "./world"
import { walkToGoal } from "./strolling"
import { isSaidBy } from "./speech"

/*
 * Sally, the old maid whom the inn employs. She misses the first day. On every other
 * she comes in later than she should and leaves earlier, by times that are drawn for
 * each day, and is slow at everything. What she is paid is in money.ts, and on which days
 * she works longer in extras.ts.
 *
 * She turns over one room after another, by herself: see housework.ts. After each she
 * smokes out front, and now and then before it is done, but never with anything in
 * hand. When it is time to go she finishes the room she is on. With no room to do she
 * mops up mud and sees to the laundry, and with none of that either she smokes. On some
 * days she stops for a coffee in between: see pickMeUp.ts.
 *
 * In a game in which she lives at the inn none of this is drawn: see `stepLivingIn`.
 *
 * She has random numbers of her own, so that she changes nothing else that is drawn.
 */

type Here = NonNullable<Maid["here"]>

/**
 * Sally with the times of a day that has begun, once for each. That is as players get
 * up: until then somebody can still agree on other hours for it, see extras.ts.
 */
const planDay = (state: GameState, now: number, config: Config): Maid => {
  const { maid } = state
  const day = dayOf(now, config)
  const midnight = day * MINUTES_PER_DAY
  if (day < config.maid.firstDay || day <= maid.day) return maid
  if (now < midnight + config.bedtime.wakeAt) return maid
  const { comes, goes } = hasExtraOn(state, "fullDays", day)
    ? config.maid.extras.fullDays
    : config.maid
  const tells = [...extrasIn(config), LYLE].filter(
    (id) => daysOfTell(state, id).includes(day) || maid.tells?.includes(id),
  )
  const { shift: _, ...before } = maid
  void _
  const from = numberIn(comes, before.random)
  const until = numberIn(goes, from.random)
  return {
    ...{ ...before, day, random: until.random },
    ...(tells.length > 0 && { tells }),
    shift: { from: midnight + from.value, until: midnight + until.value },
  }
}

/** Sally once she is gone for the day. */
const gone = ({ here: _, shift: __, ...maid }: Maid): Maid => {
  void [_, __]
  return maid
}

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** The state after she has walked a step of the way to a place, through any doors. */
const walk = (
  world: World,
  state: GameState,
  here: Here,
  goal: Place,
  config: Config,
): GameState => {
  const guestSpeed = speedOfHers(here, timeOf(state, config), config)
  const pace = { ...config, guestSpeed }
  const { place, through, doors } = walkToGoal(world, state, here, goal, pace)
  const { through: _, busy: __, ...rest } = here
  void [_, __]
  const walked = { ...rest, place, ...(through && { through }) }
  return { ...state, doors, maid: { ...state.maid, here: walked } }
}

/** The state with something else about her. */
const withHer = (state: GameState, here: Here): GameState => ({
  ...state,
  maid: { ...state.maid, here },
})

/** The state after a step of smoking out front, or of the way there. */
const smoke = (
  world: World,
  state: GameState,
  here: Here,
  spot: Place,
  now: number,
  config: Config,
): GameState => {
  const { smokes, ...rest } = here
  if (here.through || !isAt(here.place, spot))
    return walk(world, state, here, spot, config)
  if (smokes === "onWay") {
    const { value, random } = numberIn(config.maid.smokes, state.maid.random)
    const { gum } = config.maid.extras
    const lasts = hasExtraOn(state, "gum", state.maid.day)
      ? Math.round((value * gum.smokesPercent) / 100)
      : value
    // If she isn't due yet, she makes the most of it.
    const from = state.maid.shift?.from ?? 0
    const until = Math.max(from, Math.floor(now) + lasts)
    const maid = { ...state.maid, random, here: { ...here, smokes: until } }
    return { ...state, maid }
  }
  return smokes !== undefined && now >= smokes ? withHer(state, rest) : state
}

/** Whether she feels like smoking before she has done all of a room. */
const mayStop = (state: GameState, here: Here, { maid }: Config): GameState => {
  const { value, random } = randomBelow(state.maid.random, 100)
  const stops = value < maid.stopsPercent
  return {
    ...state,
    maid: {
      ...{ ...state.maid, random },
      here: stops ? { ...here, smokes: "onWay" } : here,
    },
  }
}

/** The state after a step of a task, or of the way to it. */
const work = (
  world: World,
  state: GameState,
  before: Here,
  task: Task,
  mayRest: boolean,
  config: Config,
): GameState => {
  const { busy, ...here } = before
  if (here.through || !isAtTask(world, here.place, task, config))
    return walk(world, state, here, spotFor(world, task, config), config)
  const steps =
    (busy?.id === task.id ? busy.steps : 0) +
    stepsDoneIn(state.step, here, timeOf(state, config), config)
  if (steps < task.steps)
    return withHer(state, { ...here, busy: { id: task.id, steps } })
  const done = withHer(task.done(state, here.place), here)
  const isFree = carriedBy(done, SALLY) === undefined
  return isFree && mayRest && here.room !== undefined
    ? mayStop(done, here, config)
    : done
}

/** The state once she has put down what she has in hand, as there is no place for it. */
const putDown = (
  world: World,
  state: GameState,
  { place }: Here,
  config: Config,
): GameState => ({
  ...state,
  ...tapLitter(
    ...([
      world,
      state,
      putDownTapOf(world, state, allCarriedBy(state, SALLY)),
    ] as const),
    ...([{ id: SALLY, place }, config] as const),
  ),
})

/** Whether she is in a guest room, or on her way through its door, with its guest back in it. */
const isInTheWay = (
  world: World,
  state: GameState,
  { place, through }: Here,
): boolean =>
  [roomAt(world, place), through?.to].some((room) => {
    const own = room === undefined ? undefined : suiteOf(world, room)
    return own !== undefined && isGuestIn(world, state, own)
  })

/** The state after a step of hers at the inn, or null once she is gone. */
const stepHere = (
  world: World,
  state: GameState,
  before: Here,
  now: number,
  {
    spot,
    wayOut,
    until,
  }: Readonly<{ spot: Place; wayOut: Place; until: number }>,
  config: Config,
): GameState => {
  const held = carriedBy(state, SALLY)
  const { room, ...others } = before
  // With a room done, or its guest back in it, she has earned a cigarette. So she has if
  // she only mopped there.
  const isOver =
    room !== undefined
      ? held === undefined
        ? !canGoOnIn(world, state, room, sallyBy(config), config)
        : isGuestIn(world, state, room)
      : held === undefined && isInTheWay(world, state, before)
  const here: Here = isOver ? { ...others, smokes: "onWay" } : before
  const isLate = now >= until
  const isLastRoom = now >= until - config.maid.windsDown
  const cup =
    held === undefined
      ? wayToCoffee(world, state, here, { now, until }, config)
      : undefined
  if (cup && (here.through || !isAt(here.place, cup)))
    return walk(world, state, here, cup, config)
  if (cup || isAtCoffee(world, here))
    return helpHerself(world, state, here, now, config)
  if (held === undefined && here.smokes !== undefined && !isLate)
    return smoke(world, state, here, spot, now, config)
  if (held === undefined && here.room === undefined && isLate) {
    const { smokes: _, busy: __, ...leaving } = here
    void [_, __]
    return !here.through && isAt(here.place, wayOut)
      ? { ...state, maid: gone(state.maid) }
      : walk(world, state, leaving, wayOut, config)
  }
  const { smokes, ...working } = here
  const own =
    here.room ??
    (held === undefined && !isLastRoom
      ? nextRoom(world, state, sallyBy(config), config)
      : undefined)
  const begun: Here = {
    ...working,
    ...(own !== undefined && { room: own }),
    // She still wants to once her hands are free.
    ...(held !== undefined && smokes !== undefined && { smokes }),
  }
  const task = taskOf(world, state, own, sallyBy(config), config)
  if (task) return work(world, state, begun, task, !isLastRoom, config)
  if (held === undefined) return withHer(state, { ...begun, smokes: "onWay" })
  // Not in a doorway, where it would be in the way
  return here.through
    ? walk(world, state, here, spot, config)
    : putDown(world, state, here, config)
}

/** What she stops for as she says it: to be heard out, or in a quarrel. */
const STOPS_FOR: readonly LineId[] = [
  ...Object.values(OF_EXTRAS).flatMap(({ given, taken }) => [given, taken]),
  ...QUARREL_LINES,
]

/** Whether she stands there to say one of those still, but never in a doorway. */
const isStopping = (
  state: GameState,
  { says, through }: Here,
  config: Config,
) =>
  says !== undefined &&
  through === undefined &&
  STOPS_FOR.includes(says.line) &&
  !isSaidBy(says, state.step, config)

/** Whether a player who can hear her is in the same room. */
const isHeard = (world: World, { players }: GameState, place: Place) =>
  players.some(
    ({ away, inBed, ...player }) =>
      !away &&
      inBed === undefined &&
      roomAt(world, player.place) === roomAt(world, place),
  )

/**
 * The state with Sally stopping as she has just come in from the street, and saying
 * something of what has changed for her to who is there.
 */
const lookingAround = (
  world: World,
  before: Here,
  state: GameState,
): GameState => {
  const { here } = state.maid
  const { through } = before
  const hasComeIn =
    here !== undefined &&
    through !== undefined &&
    here.through === undefined &&
    world.wayOut !== undefined &&
    through.from === roomAt(world, world.wayOut)
  return hasComeIn && state.maid.tells && isHeard(world, state, here.place)
    ? {
        ...state,
        maid: tellOf(state, state.maid.tells, state.maid, here, state.step),
      }
    : state
}

/**
 * The same if she lives at the inn: she begins where she is, and is off from where she stands then.
 * Whatever she needs to work, once it isn't there she stops at once.
 */
const stepLivingIn = (
  world: World,
  state: GameState & LivingIn,
  spot: Place,
  config: Config,
): GameState => {
  const { maid, atInn } = state
  const { here } = maid
  const works = atInn?.[SALLY]
  const now = timeOf(state, config)
  if (!here) {
    if (!works || now >= works.until) return state
    const shift = { from: Math.floor(now), until: works.until }
    return { ...state, maid: { ...maid, shift, here: beginsAt(works) } }
  }
  if (works?.waits || isStopping(state, here, config)) return state
  if (works) {
    const wayOut = here.through ? spot : here.place
    const times = { spot, wayOut, until: works.until }
    return stepHere(world, state, here, now, times, config)
  }
  // Not in a doorway, where she would be in the way
  if (here.through) return walk(world, state, here, spot, config)
  return carriedBy(state, SALLY) === undefined
    ? { ...state, maid: gone(maid) }
    : putDown(world, state, here, config)
}

/** The state after a step of Sally's, once everybody else has done theirs. */
export const stepMaid = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const { wayOut, smokingSpot: spot } = world
  if (isLivingIn(config, SALLY))
    return spot ? stepLivingIn(world, before, spot, config) : before
  const now = timeOf(before, config)
  const maid = planDay(before, now, config)
  const state = maid === before.maid ? before : { ...before, maid }
  const { here, shift } = maid
  if (!shift || !wayOut || !spot) return state
  if (!here)
    return now >= shift.from && now < shift.until
      ? withHer(state, { place: wayOut })
      : state
  const { until } = shift
  if (isStopping(state, here, config)) return state
  const times = { spot, wayOut, until }
  const next = stepHere(world, state, here, now, times, config)
  const said = lookingAround(world, here, next)
  const { tells, here: her } = said.maid
  return her && !tells && !her.through && isHeard(world, said, her.place)
    ? withHer(said, gloat(said, her, config))
    : said
}
