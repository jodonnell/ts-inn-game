import { luggageToBringIn } from "@/src/sim/bringing"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { isTaken } from "@/src/sim/freeRooms"
import { isLooseGoose } from "@/src/sim/goose"
import { jobsIn } from "@/src/sim/jobs"
import { isToMakeUp } from "@/src/sim/makingUp"
import { isLoose } from "@/src/sim/mice"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { isAtFrontDesk, isInTalk } from "@/src/sim/standing"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { TROUBLES } from "./bot"
import { helpsNow } from "./helps"

/*
 * What a day was like for who played it: what came up, what of it was done in time, and how
 * much there was to see to at once. It only looks on, every so many steps.
 */

/** How often it looks, in steps: half a second. */
const EVERY = 10

/** What came up on a day, and what was left of it as all went to bed. Times are in seconds. */
export type Tally = Readonly<{
  /** How often the phone rang, and nobody took it. */
  rings: number
  missed: number
  /** What guests asked for, how much of it came late, and how long all of them waited. */
  wishes: number
  late: number
  wishWaits: number
  /** Who came for a room, who left without one, and how long all of them stood there. */
  came: number
  gaveUp: number
  deskWaits: number
  /** What was left at bedtime. */
  left: Readonly<{
    wishes: number
    /** Rooms of guests not made up, and free ones that aren't ready. */
    livedIn: number
    free: number
    mud: number
    webs: number
    boards: number
    luggage: number
  }>
  /** For how long they were up, and for how much of that so many things couldn't wait. */
  up: number
  pressing: readonly number[]
  /** The same by the hour of the day: how much couldn't wait, on average. */
  byHour: readonly (number | null)[]
  /** What was to go wrong on that day, and which part of a story came. */
  events: readonly string[]
}>

/** How many things there are that can't wait: somebody minds each of them soon. */
export const pressingIn = (
  world: World,
  state: GameState,
  config: Config,
): number => {
  const { phone, guests, players, mice, goose, raccoon } = state
  const rooms = Object.keys(world.rooms)
  const jobs = rooms.flatMap((room) =>
    jobsIn(world, state, room, config)
      .filter(({ type }) => [...TROUBLES, "toilet", "fuses"].includes(type))
      .map(({ type }) => type),
  )
  const owners = rooms.flatMap((room) =>
    luggageToBringIn(world, state, room, config).map(({ id }) =>
      id.replace(/^\w+-\d+-/, ""),
    ),
  )
  const atDesk = guests.filter(
    (guest) =>
      isAtFrontDesk(guest) &&
      guest.plan !== "checkOut" &&
      !isInTalk(players, guest.id),
  )
  const loose = [
    isLooseGoose(goose) && goose.does !== "leaves",
    Object.values(mice).some(isLoose),
    raccoon !== undefined,
  ].filter(Boolean)
  const helps = helpsNow(world, state, players[0], config)
  return (
    Number(phone.rings !== undefined) +
    atDesk.length +
    guests.filter(({ wants }) => wants && wants.what !== "toilet").length +
    new Set(jobs).size +
    new Set(owners).size +
    loose.length +
    helps.length
  )
}

export class Tallier {
  private rings = 0
  private missed = 0
  private wishes = 0
  private late = 0
  private wishWaits = 0
  private came = 0
  private gaveUp = 0
  private deskWaits = 0
  private up = 0
  private readonly pressing = [0, 0, 0, 0, 0, 0]
  private readonly byHour = Array.from({ length: 24 }, () => [0, 0])

  constructor(private readonly config: Config) {}

  /** A step from one state to the next. */
  see(world: World, before: GameState, state: GameState) {
    if (state.step % EVERY !== 0 && state.phone === before.phone) {
      this.seeGuests(before, state)
      return
    }
    const { config } = this
    const [was, is] = [before.phone.rings, state.phone.rings]
    if (is && is.since !== was?.since) this.rings += 1
    const isTaken = state.players.some(
      ({ talk }) => talk && talk.since >= state.step - 1,
    )
    if (was && was.since !== is?.since && !isTaken) this.missed += 1
    this.seeGuests(before, state)
    if (state.step % EVERY !== 0) return
    if (state.players.every(({ inBed }) => inBed !== undefined)) return
    const seconds = EVERY / config.stepsPerSecond
    this.up += seconds
    const count = pressingIn(world, state, config)
    this.pressing[Math.min(count, this.pressing.length - 1)] += seconds
    const minute = minutesIntoDay(timeOf(state, config), config)
    const hour = this.byHour[Math.floor(minute / 60) % 24]
    hour[0] += count
    hour[1] += 1
    this.wishWaits += seconds * state.guests.filter(({ wants }) => wants).length
    this.deskWaits +=
      seconds * state.guests.filter(({ plan }) => plan === "wait").length
  }

  private seeGuests(before: GameState, state: GameState) {
    if (state.guests === before.guests) return
    const known = new Map(before.guests.map((each) => [each.id, each]))
    for (const guest of state.guests) {
      const was = known.get(guest.id)
      if (was === guest) continue
      if (guest.wants && guest.wants.since !== was?.wants?.since)
        this.wishes += 1
      if (guest.lateWish && !was?.lateWish) this.late += 1
      if (guest.plan === "wait" && was?.plan !== "wait" && !guest.room)
        this.came += 1
      if (guest.says?.line === "givesUp" && was?.says?.line !== "givesUp")
        this.gaveUp += 1
    }
  }

  /** All of it, as the day is over. */
  sumUp(world: World, state: GameState, day: number): Tally {
    const { config } = this
    const rooms = roomsToGiveIn(world, state, config)
    const isLived = (room: string) => isTaken(state.guests, room)
    const jobs = Object.keys(world.rooms).flatMap((room) =>
      jobsIn(world, state, room, config).map(({ type }) => type),
    )
    const count = (what: string) => jobs.filter((each) => each === what).length
    return {
      ...{ rings: this.rings, missed: this.missed, wishes: this.wishes },
      ...{ late: this.late, wishWaits: this.wishWaits, came: this.came },
      ...{ gaveUp: this.gaveUp, deskWaits: this.deskWaits, up: this.up },
      left: {
        wishes: state.guests.filter(({ wants }) => wants).length,
        livedIn: rooms.filter(
          (room) => isLived(room) && isToMakeUp(world, state, room),
        ).length,
        free: rooms.filter(
          (room) => !isLived(room) && wrongIn(world, state, room) !== null,
        ).length,
        ...{ mud: count("mud"), webs: count("web"), boards: count("board") },
        luggage: Object.keys(world.rooms).flatMap((room) =>
          luggageToBringIn(world, state, room, config),
        ).length,
      },
      pressing: this.pressing,
      byHour: this.byHour.map(([sum, times]) => (times ? sum / times : null)),
      events: eventsOn(state, day),
    }
  }
}

/** The events of today, and the beats of stories. */
export const eventsOn = (state: GameState, day: number): readonly string[] => [
  ...(state.troubles.day === day ? state.troubles.due : []).map(({ id }) => id),
  ...(state.stories?.beats ?? []).flatMap((beat) =>
    beat.day === day ? [beat.beat] : [],
  ),
]
