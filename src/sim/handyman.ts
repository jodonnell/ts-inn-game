import { MINUTES_PER_DAY, dayOf, timeOf, todayOf } from "./clock"
import { sweptUntil } from "./cobwebs"
import type { Config } from "./config"
import { isQuarrelling } from "./feud"
import { isAtTask, isGuestIn, spotFor } from "./housework"
import { isHiredOn, LYLE } from "./hiring"
import { isChore, jobsIn } from "./jobs"
import { canBeGiven, isClosed } from "./openRooms"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import type { GameState, Handyman } from "./state"
import { lengthOfWay, walkToGoal } from "./strolling"
import { areFriendly, lastWayOf, toolRoom } from "./stories/bothEnds"
import { mendsTaxi } from "./stories/dotSoFar"
import { toolsIn } from "./stories/things"
import { joanFor } from "./stories/joan"
import { turnsUpFor } from "./stories/lylesDays"
import { isHeldUp } from "./stories/staff"
import { isStuck } from "./walking"
import { suiteOf, roomAt, type Place, type Rect, type World } from "./world"

/*
 * Lyle, whom the inn can hire by the day: see hiring.ts. He sweeps cobwebs and repairs
 * floorboards all over the inn, and does nothing else. He is as quick on his feet as a
 * player, and quicker at his work.
 *
 * As with Sally (maid.ts), what he does is worked out from what there is to do, so he goes
 * on with what players leave him. He does all in one room before he goes on to the next.
 * He isn't in the room of a guest who is in it, nor where Sally is at work. If only such rooms are left he waits out
 * front, and with nothing left at all he goes home, however early it is.
 *
 * Sally can't stand him: see feud.ts, and grumbling.ts for what she says of him to players.
 *
 * He can't be relied on: on some days he is late, and on some he doesn't come, but is paid
 * all the same. It is drawn as players get up, and they hear of it before he is due.
 *
 * Once the two get on, he takes a break whenever she does: see stories/bothEnds.ts.
 *
 * He has random numbers of his own, so that he changes nothing else that is drawn.
 */

type Here = NonNullable<Handyman["here"]>

/** A cobweb or a board that he sees to: where it is, and how many steps it takes him. */
type Chore = Readonly<{
  id: string
  type: "web" | "board"
  at: Rect
  room: string
  steps: number
  /** A player has begun it. */
  isBegun: boolean
}>

/** All that there is for him to do in a room. */
const choresIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): readonly Chore[] => {
  const joan = joanFor(state, config)
  return jobsIn(world, state, room, config)
    .filter(isChore)
    .filter(({ id }) => joan?.is !== "left" || id !== joan.id)
    .map(({ id, type, workSteps, work, ...at }) => ({
      ...{ id, type: type as Chore["type"], at, room },
      steps: Math.ceil(workSteps / config.handyman.quickness),
      isBegun: work > 0,
    }))
}

/** The rooms he works in at all: none that is closed, or about to be, nor a kitchen that is shut. */
const roomsIn = (
  world: World,
  state: GameState,
  config: Config,
): readonly string[] =>
  Object.keys(world.rooms).filter((room) => {
    const suite = suiteOf(world, room)
    return suite === undefined
      ? !isClosed(world, state, room, config)
      : canBeGiven(world, state, suite, config)
  })

/** Whether Sally or another who cleans is at work in a room, or makes up the guest room that it belongs to. */
const isCleanedNow = (
  world: World,
  { maid, cleaners = {} }: GameState,
  room: string,
): boolean => {
  const suite = suiteOf(world, room)
  return [maid, ...Object.values(cleaners)].some(
    ({ here }) =>
      here !== undefined &&
      ((suite !== undefined && here.room === suite) ||
        (here.busy !== undefined && roomAt(world, here.place) === room)),
  )
}

/** Whether he can be at work in one of them now. */
const canWorkIn = (world: World, state: GameState, room: string): boolean => {
  const suite = suiteOf(world, room)
  return (
    (suite === undefined || !isGuestIn(world, state, suite)) &&
    !isCleanedNow(world, state, room)
  )
}

/** The first of these by how far he has to walk to it. */
const nearestOf = (
  world: World,
  here: Here,
  chores: readonly Chore[],
  config: Config,
): Chore | undefined =>
  chores
    .map((chore) => ({
      chore,
      far: lengthOfWay(world, here, spotFor(world, chore, config), config),
    }))
    .toSorted((one, other) => one.far - other.far)[0]?.chore

/**
 * What he does next: the nearest in the room he is in, or else in the room whose first is
 * the nearest.
 */
const nextChore = (
  world: World,
  state: GameState,
  here: Here,
  config: Config,
): Chore | undefined => {
  const byRoom = roomsIn(world, state, config)
    .filter((room) => canWorkIn(world, state, room))
    .map((room) =>
      choresIn(world, state, room, config).filter(({ isBegun }) => !isBegun),
    )
  const joan = joanFor(state, config)
  const hers =
    joan?.is === "next" && byRoom.flat().find(({ id }) => id === joan.id)
  if (hers) return hers
  const own = here.through?.to ?? roomAt(world, here.place)
  const inOwn = byRoom.find(([first]) => first?.room === own)
  if (inOwn) return nearestOf(world, here, inOwn, config)
  const nearest = nearestOf(
    world,
    here,
    byRoom.flatMap(([first]) => first ?? []),
    config,
  )
  const all = byRoom.find(([first]) => first?.id === nearest?.id) ?? []
  return nearestOf(world, here, all, config)
}

/** What he is at, for as long as there is something to do about it, and he can. */
const choreOf = (
  world: World,
  state: GameState,
  { busy }: Here,
  config: Config,
): Chore | undefined =>
  busy &&
  roomsIn(world, state, config)
    .filter((room) => canWorkIn(world, state, room))
    .flatMap((room) => choresIn(world, state, room, config))
    .find(({ id }) => id === busy.id)

/** The state with something else about him. */
const withHim = (state: GameState, him: Handyman, here: Here): GameState => ({
  ...state,
  handyman: { ...him, here },
})

/** The state after he has walked a step of the way to a place, through any doors. */
const walk = (
  world: World,
  state: GameState,
  him: Handyman,
  here: Here,
  goal: Place,
  config: Config,
): GameState => {
  const pace = { ...config, guestSpeed: config.handyman.speed }
  const { place, through, doors } = walkToGoal(world, state, here, goal, pace)
  const { through: _, ...rest } = here
  void _
  const walked = { ...rest, place, ...(through && { through }) }
  return { ...withHim(state, him, walked), doors }
}

/** The state once a chore is done: good for ever, or for as long as a web stays away. */
const finish = (
  state: GameState,
  him: Handyman,
  { id, type }: Chore,
  now: number,
  config: Config,
): GameState => {
  if (type === "board")
    return {
      ...{ ...state, handyman: him },
      boards: { ...state.boards, [id]: "mended" },
    }
  const { backAt, random } = sweptUntil(now, him.random, config)
  return {
    ...{ ...state, webs: { ...state.webs, [id]: { backAt } } },
    handyman: { ...him, random },
  }
}

/** The state after a step of a chore, or of the way to it. */
const work = (
  world: World,
  state: GameState,
  him: Handyman,
  before: Here,
  chore: Chore,
  now: number,
  config: Config,
): GameState => {
  const { busy, ...here } = before
  const done = busy?.id === chore.id ? busy.steps : 0
  if (here.through || !isAtTask(world, here.place, chore, config)) {
    const goes = { ...here, busy: { id: chore.id, steps: 0 } }
    return walk(world, state, him, goes, spotFor(world, chore, config), config)
  }
  const steps = done + 1
  return steps < chore.steps
    ? withHim(state, him, { ...here, busy: { id: chore.id, steps } })
    : finish(state, { ...him, here }, chore, now, config)
}

/** Where he waits: out front, but not right where Sally smokes. */
const waitingSpot = (
  { rooms, smokingSpot, ...world }: World,
  config: Config,
): Place => {
  const wayOut = world.wayOut!
  if (!smokingSpot) return wayOut
  const street = rooms[roomAt({ rooms }, smokingSpot)]
  const aside = 2 * config.unitsPerTile
  return (
    [aside, -aside]
      .map((by) => ({ ...smokingSpot, x: smokingSpot.x + by }))
      .find((spot) => !isStuck(spot, street, config)) ?? wayOut
  )
}

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** Until when he keeps Sally company while she smokes, in minutes, if he does now. */
const breakOf = (
  state: GameState,
  { pause }: Here,
  now: number,
  config: Config,
): number | "onWay" | undefined => {
  // He is at the taxi all day: see stories/dot.ts.
  if (mendsTaxi(state, todayOf(state, config))) return "onWay"
  const smokes = state.maid.here?.smokes
  if (smokes === undefined || !areFriendly(state)) return undefined
  const { apart } = config.stories.sally.breaks
  if (pause !== undefined && now < pause) return pause
  return pause === undefined || now >= pause + apart ? smokes : undefined
}

/** The state after a step on the day on which he only comes for his tools. */
const fetchTools = (
  world: World,
  state: GameState,
  him: Handyman,
  here: Here,
  way: "tools" | "waits" | "home",
  config: Config,
): GameState => {
  const room = toolRoom(world)
  const tools = room === undefined ? undefined : toolsIn(world, room)
  const goal =
    way === "home" || !tools || room === undefined
      ? world.wayOut!
      : way === "waits"
        ? waitingSpot(world, config)
        : spotFor(world, { at: tools, room }, config)
  if (here.through || !isAt(here.place, goal))
    return walk(world, state, him, here, goal, config)
  return isAt(goal, world.wayOut!)
    ? { ...state, handyman: gone(him) }
    : withHim(state, him, here)
}

/** Him once he is gone for the day. */
const gone = ({ here: _, shift: __, ...him }: Handyman): Handyman => {
  void [_, __]
  return him
}

/** The state after a step of his at the inn. */
const stepHere = (
  world: World,
  state: GameState,
  him: Handyman,
  before: Here,
  now: number,
  until: number,
  config: Config,
): GameState => {
  const isLate = now >= until
  const last = lastWayOf(state)
  if (last)
    return fetchTools(
      ...([world, state, him, before, isLate ? "home" : last, config] as const),
    )
  const begun = isLate ? undefined : choreOf(world, state, before, config)
  const pause = isLate ? undefined : breakOf(state, before, now, config)
  if (pause !== undefined && !(begun && before.busy!.steps > 0)) {
    const { busy: _, ...idle } = before
    void _
    const here = pause === "onWay" ? idle : { ...idle, pause }
    const spot = waitingSpot(world, config)
    return here.through || !isAt(here.place, spot)
      ? walk(world, state, him, here, spot, config)
      : withHim(state, him, here)
  }
  const chore = isLate
    ? undefined
    : (begun ?? nextChore(world, state, before, config))
  if (chore) return work(world, state, him, before, chore, now, config)
  const { busy: _, ...here } = before
  void _
  const isAnyLeft =
    !isLate &&
    roomsIn(world, state, config).some(
      (room) => choresIn(world, state, room, config).length > 0,
    )
  const goal = isAnyLeft ? waitingSpot(world, config) : world.wayOut!
  if (here.through || !isAt(here.place, goal))
    return walk(world, state, him, here, goal, config)
  return isAnyLeft
    ? withHim(state, him, here)
    : { ...state, handyman: gone(him) }
}

/** Him with the times of a day that has begun, if he is hired for it: once for each. */
const planDay = (
  state: GameState,
  him: Handyman,
  now: number,
  config: Config,
): Handyman => {
  const day = dayOf(now, config)
  const midnight = day * MINUTES_PER_DAY
  // Until players get up somebody can still hire him for it, or let him go.
  if (day <= him.day || now < midnight + config.bedtime.wakeAt) return him
  const { shift: _, turnsUp: __, ...before } = him
  void [_, __]
  if (!isHiredOn(state, day)) return { ...before, day }
  const { comes, late, goes, latePercent, absentPercent } = config.handyman
  const { value, random } = randomBelow(him.random, 100)
  const surely = turnsUpFor(state, day)
  if (surely !== "surely" && (surely === "never" || value < absentPercent))
    return { ...before, day, random, turnsUp: "never" }
  const isLate = !surely && value < absentPercent + latePercent
  const from = numberIn(isLate ? late : comes, random)
  const until = numberIn(goes, from.random)
  return {
    ...{ ...before, day, random: until.random },
    ...(isLate && { turnsUp: "late" }),
    shift: { from: midnight + from.value, until: midnight + until.value },
  }
}

/** The state after a step of Lyle's, once Sally has done hers. */
export const stepHandyman = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!state.handyman || !world.wayOut) return state
  const now = timeOf(state, config)
  const him = planDay(state, state.handyman, now, config)
  const { here, shift } = him
  const known = him === state.handyman ? state : { ...state, handyman: him }
  if (!shift) return known
  const stops =
    here &&
    (isHeldUp(state, LYLE, config) ||
      isQuarrelling(here.says, state.step, config))
  if (stops) return known
  if (here) return stepHere(world, known, him, here, now, shift.until, config)
  return now >= shift.from && now < shift.until
    ? withHim(known, him, { place: world.wayOut })
    : known
}
