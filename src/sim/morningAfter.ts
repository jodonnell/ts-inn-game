import { isNight } from "./bedtime"
import { MINUTES_PER_DAY, stepsIn, todayOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import type { GameState } from "./state"
import { VISITOR } from "./ending"
import {
  findRoom,
  roomAt,
  type Place,
  type World,
  distance,
  partWay,
} from "./world"
import {
  type Sleeper,
  type ChildLeft,
  ROLLS,
  KIDS,
  GETS_UP,
  reservedIn,
  groundOf,
  type Mess,
  longOf,
  type Walk,
  type Plan,
  SAYS,
  plannedIn,
} from "./morningPlan"

/*
 * The morning after the ending of the first day: the children of whoever had reserved
 * the master bedroom sleep all over the inn, until they all leave together. Like that
 * night they are only a picture: no rule knows of them, and all of it follows from the
 * step, in any game in which somebody had the key of that room. What they do to the inn
 * is in stepMorning.ts.
 */

/** All who sleep in the inn that morning. */
export const asleepAt = (world: World, config: Config): readonly Sleeper[] =>
  plannedIn(world, config)?.sleepers ?? []

/** The step of play at which that day begins, or a time of it in minutes after midnight. */
const stepOf = (world: World, minutes: number, config: Config) => {
  const { day } = reservedIn(world)!
  return stepsIn(
    (day + 1) * MINUTES_PER_DAY + minutes - config.startMinute,
    config,
  )
}

type When = Pick<GameState, "step" | "playFrom" | "visit">

type Now = Readonly<{
  plan: Plan
  /** So long after who brought them comes out of their room, below 0 before. */
  seconds: number
  /** The first step of the day, and that at which they come out, counted as states are. */
  begins: number
  leaves: number
}>

/** How far the morning is, or null before that day and once they are all gone. */
const nowIn = (
  world: World,
  { step, playFrom, visit }: When,
  alpha: number,
  config: Config,
): Now | null => {
  const isThere = visit !== null && "served" in visit
  const plan = isThere ? plannedIn(world, config) : null
  if (!plan || playFrom === null) return null
  const begins = playFrom + stepOf(world, config.newDay, config)
  const leaves = playFrom + stepOf(world, config.morningAfter.leaves, config)
  const seconds = (step + alpha - leaves) / config.stepsPerSecond
  return step < begins || seconds > plan.over
    ? null
    : { plan, seconds, begins, leaves }
}

/** Whether the children are still there. */
export const isMorningAfter = (world: World, when: When, config: Config) =>
  nowIn(world, when, 0, config) !== null

/** How far a morning with the children is, in seconds, for those who are up. */
export type Leaving = Readonly<{
  /** Since players get up, */
  since: number
  /** and until the front door shuts behind the last of the children. Above 0. */
  left: number
}>

/** How far that morning is, or null while players sleep, and once that door is shut. */
export const leavingOf = (
  world: World,
  state: When & Pick<GameState, "players" | "guests">,
  config: Config,
): Leaving | null => {
  const now = nowIn(world, state, 0, config)
  if (!now || isNight(state)) return null
  const { leaves, wakeAt } = { ...config.morningAfter, ...config.bedtime }
  const asleep = stepsIn(leaves - wakeAt, config) / config.stepsPerSecond
  const since = asleep + now.seconds
  const left = now.plan.shuts - now.seconds
  return since < 0 || left <= 0 ? null : { since, left }
}

/**
 * How players sigh in the silence once the door has shut, in seconds: so long after it,
 * when they let the air go again, when they have a word to say, and how long it takes.
 */
export const SIGH = { after: 0.6, lets: 1.1, says: 2.3, lasts: 3.2 }

/** From when until when players sigh, and from when they say so, as steps of states. */
const sighIn = (
  world: World,
  { playFrom, visit }: When,
  config: Config,
): Readonly<{ since: number; says: number; until: number }> | null => {
  const plan =
    visit !== null && "served" in visit ? plannedIn(world, config) : null
  if (!plan || playFrom === null) return null
  const leaves = playFrom + stepOf(world, config.morningAfter.leaves, config)
  const from = leaves + (plan.shuts + SIGH.after) * config.stepsPerSecond
  const since = Math.ceil(from)
  const says = Math.ceil(from + SIGH.says * config.stepsPerSecond)
  return { since, says, until: says + config.answerSteps }
}

/** Whether who brought the children has paid on this day, as they do on their way out. */
export const haveJustPaid = (
  state: Pick<GameState, "step" | "playFrom" | "payments">,
  config: Config,
): boolean => {
  const { playFrom, payments } = state
  const dayAt = (step: number) => todayOf({ step, playFrom }, config)
  return payments.some(
    ({ guest, paidAt }) =>
      guest === VISITOR && dayAt(paidAt) === dayAt(state.step),
  )
}

/** Whether the last of the children are out of the door, on that same morning. */
export const haveLeft = (world: World, when: When, config: Config): boolean => {
  const sigh = sighIn(world, when, config)
  return (
    sigh !== null &&
    when.step >= sigh.since - Math.ceil(SIGH.after * config.stepsPerSecond)
  )
}

/** The step since which players sigh, and that from which they say so, or null. */
export const sighOf = (
  world: World,
  when: When,
  config: Config,
): Readonly<{ since: number; says: number }> | null => {
  const sigh = sighIn(world, when, config)
  return sigh && when.step >= sigh.since && when.step < sigh.until
    ? { since: sigh.since, says: sigh.says }
    : null
}

/** What they turn out to have done at this step, the first of that day, or null. */
export const messAt = (
  world: World,
  when: When,
  config: Config,
): Mess | null => {
  const now = nowIn(world, when, 0, config)
  return now?.begins === when.step ? now.plan.mess : null
}

/**
 * Whether something lying in a room is theirs: a thing of their own room, anywhere else
 * on that day. Nobody holds it against the inn.
 */
export const isTheirs = (
  world: World,
  when: When,
  id: string,
  config: Config,
): boolean => {
  const reserved = reservedIn(world)
  return (
    reserved !== undefined &&
    todayOf(when, config) === reserved.day + 1 &&
    world.rooms[reserved.room].litter.some((thing) => thing.id === id)
  )
}

const smooth = (share: number) => {
  const by = Math.min(1, Math.max(0, share))
  return by * by * (3 - 2 * by)
}

/** Where somebody is on a way so many seconds on, and which way they are headed. */
const walkedAt = ({ way, from, pace }: Walk, seconds: number) => {
  const { corners, lengths } = way
  const ran = Math.min(longOf(way), Math.max(0, (seconds - from) * pace))
  const next = lengths.findIndex((length) => length > ran)
  const to = next === -1 ? corners.length - 1 : next
  const [start, end] = [corners[to - 1], corners[to]]
  const share = (ran - lengths[to - 1]) / (lengths[to] - lengths[to - 1])
  return {
    place: partWay(start, end, share),
    heading: Math.atan2(end.x - start.x, end.y - start.y),
    ran,
  }
}

/** A place as far as this from somebody, if they are nearer, and there is room there. */
const offPerson = (
  world: World,
  place: Place,
  person: Place,
  config: Config,
): Place => {
  const room = findRoom(world, place)
  const least = ROLLS * config.unitsPerTile
  const far = distance(person, place)
  if (far >= least || far === 0 || room === undefined) return place
  const by = partWay(person, place, least / far)
  return groundOf(world, room, config).isFree(by) ? by : place
}

/** Every child who is there `alpha` steps after a state, round everybody in it. */
export const childrenLeftAt = (
  world: World,
  state: When & Pick<GameState, "players" | "guests">,
  alpha: number,
  config: Config,
): readonly ChildLeft[] => {
  const now = nowIn(world, state, alpha, config)
  if (!now) return []
  const { plan, seconds } = now
  // Sally only comes once they are out.
  const people = [...state.players, ...state.guests].map(({ place }) => place)
  const clear = (place: Place) =>
    people.reduce((at, person) => offPerson(world, at, person, config), place)
  return plan.sleepers.flatMap((sleeper, which): ChildLeft[] => {
    const walk = plan.leaves[which]
    const { way, from, pace, wakes } = walk
    if (seconds >= from + longOf(way) / pace) return []
    const up = smooth((seconds - wakes) / GETS_UP)
    const isOnFloor = sleeper.on === "floor"
    if (up < 1) {
      const place = partWay(sleeper.place, way.corners[0], up)
      return [
        {
          ...{ ...sleeper, which, up, ran: 0, pace: 0 },
          place: isOnFloor ? clear(place) : place,
        },
      ]
    }
    const { place, heading, ran } = walkedAt(walk, seconds)
    return [
      {
        ...{ ...sleeper, which, up, ran, place: clear(place) },
        // They look where they go once they do.
        heading,
        pace: seconds > from ? pace : 0,
      },
    ]
  })
}

/** Who brought them, while they are in bed. */
export type InBed = Readonly<{
  room: string
  place: Place
  /** How many steps they have been getting up for, or null while they sleep. */
  rises: number | null
}>

export const leaderInBed = (
  world: World,
  when: When,
  config: Config,
): InBed | null => {
  const now = nowIn(world, when, 0, config)
  if (!now?.plan.bed || when.step >= now.leaves) return null
  const rises = config.riseSteps + 1 - (now.leaves - when.step)
  return {
    ...{ room: reservedIn(world)!.room, place: now.plan.bed },
    rises: rises > 0 ? rises : null,
  }
}

/** Where whoever brought them is, once they are up, or null. */
export const leaderAt = (
  world: World,
  when: When,
  config: Config,
): Place | null => {
  const now = nowIn(world, when, 0, config)
  if (!now || now.seconds < 0) return null
  const { plan, seconds } = now
  const { comes, goes } = plan
  if (seconds < goes.from) return walkedAt(comes, seconds).place
  const isGone = seconds >= goes.from + longOf(goes.way) / goes.pace
  return isGone ? null : walkedAt(goes, seconds).place
}

/** The step from which they say how they liked it, counted as states are. */
const speaksFrom = ({ plan, leaves }: Now, { stepsPerSecond }: Config) =>
  leaves + Math.ceil(plan.speaks * stepsPerSecond)

/** What they say at the desk, since which step, or null for nothing. */
export const saidByLeader = (
  world: World,
  when: When,
  config: Config,
): Readonly<{ line: LineId; since: number }> | null => {
  const now = nowIn(world, when, 0, config)
  if (!now) return null
  const since = speaksFrom(now, config)
  return when.step >= since && now.seconds < now.plan.goes.from
    ? { line: SAYS, since }
    : null
}

/** Whether they pay at this step, and for which room. */
export const paysFor = (
  world: World,
  when: When,
  config: Config,
): string | null => {
  const now = nowIn(world, when, 0, config)
  return now && speaksFrom(now, config) === when.step
    ? reservedIn(world)!.room
    : null
}

/** Whether they come out of their room at this step, and which that is. */
export const leavesNow = (
  world: World,
  when: When,
  config: Config,
): string | null =>
  nowIn(world, when, 0, config)?.leaves === when.step
    ? reservedIn(world)!.room
    : null

/** The doors that are open for them at this moment, by their ids. */
export const doorsForThem = (
  world: World,
  when: When,
  config: Config,
): readonly string[] => {
  const now = nowIn(world, when, 0, config)
  if (!now) return []
  return now.plan.doors
    .filter(({ from, until }) => now.seconds >= from && now.seconds < until)
    .map(({ id }) => id)
}

/** Whether they have all left since, and players are over it: nothing more is to come. */
export const isAllOver = (world: World, when: When, config: Config) =>
  when.visit !== null &&
  when.playFrom !== null &&
  !isMorningAfter(world, when, config) &&
  when.step >= (sighIn(world, when, config)?.until ?? 0) &&
  todayOf(when, config) > (reservedIn(world)?.day ?? 0)

/** Whether one of them sleeps where somebody would sit down. */
export const isSleptIn = (
  world: World,
  when: When,
  down: Place,
  config: Config,
): boolean =>
  isMorningAfter(world, when, config) &&
  asleepAt(world, config).some(
    ({ on, place }) =>
      on !== "floor" && distance(place, down) < config.unitsPerTile,
  )

/** Whether any of what they have done to the lobby is left there, on that day. */
export const isMessLeft = (
  world: World,
  state: When & Pick<GameState, "mud" | "litter">,
  config: Config,
): boolean => {
  const lobby = roomAt(world, world.desk)
  const isThere = ({ x, y }: Place) => findRoom(world, { x, y }) === lobby
  return (
    state.mud.some((patch) => patch.id.endsWith(KIDS) && isThere(patch)) ||
    Object.entries(state.litter).some(
      ([id, at]) =>
        at.kind === "floor" &&
        isThere(at) &&
        isTheirs(world, state, id, config),
    )
  )
}
