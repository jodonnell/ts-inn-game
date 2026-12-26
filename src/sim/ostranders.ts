import { drawTimes, expectNamed, roomsFreeOn } from "./arrivals"
import { isAsleep, isInBed } from "./beds"
import { dayOf, minutesIntoDay, timeOf, todayOf } from "./clock"
import { CONFIG, type Config, type NamedId } from "./config"
import type { LineId } from "./dialogue"
import { isBothered } from "./mice"
import { randomBelow } from "@/src/shared/sim/random"
import { shared } from "./shared"
import { closerBy } from "./stories/ostrandersSoFar"
import { WOKEN_BY_NOISE } from "./singing"
import { isSaidBy, withoutSaid } from "./speech"
import { isTalkedTo } from "./standing"
import type { Call, GameState, Guest, Want } from "./state"
import { isStayingOn } from "./stays"
import { roomAt, type World } from "./world"

/*
 * Neil and Carla Ostrander, divorced since Tuesday, who each come by themselves on the
 * same day: see laterEvents.ts. Players choose their rooms. With a wall or only the hallway
 * between them they quarrel through it from the evening until the morning, and wake whoever
 * sleeps next door. Further apart both sleep, and each asks how the other is. And
 * whatever he has got, she rings for as well.
 */

/** Both, in the order they come. */
const BOTH = ["neil", "carla"] as const satisfies readonly NamedId[]

/** The same two, by who they are once they come again: see stories/ostranders.ts. */
const AGAIN = ["neilAgain", "carlaAgain"] as const satisfies readonly NamedId[]
const ALL: readonly NamedId[] = [...BOTH, ...AGAIN]

const isOne = ({ named }: Guest) => named !== undefined && ALL.includes(named)

/**
 * The state once the first two who are to come on this day are these. Nothing changes if no
 * room is free by its evening, or if either has been there before.
 */
export const expectOstranders = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { arrivals, random } = state
  const day = todayOf(state, config)
  const isAgain = BOTH.some((name) => arrivals.met?.includes(name))
  if (isAgain || roomsFreeOn(world, state, day, config).length === 0)
    return state
  // With one free room there may be only one still to come.
  const { later } = config.arrivals
  const drawn =
    arrivals.due.length >= BOTH.length
      ? { due: arrivals.due, random }
      : drawTimes(day, BOTH.length, later, random)
  const planned = {
    ...{ ...state, random: drawn.random },
    arrivals: { ...arrivals, day, due: drawn.due },
  }
  return BOTH.reduce(expectNamed, planned)
}

/** The door of a guest room onto the hallway, with the side of that it is on. */
const doorOnto = ({ rooms, guestRooms }: World, room: string) => {
  const { hallwayEntrance } = guestRooms[room]
  const hallway = roomAt({ rooms }, hallwayEntrance)
  const door = rooms[hallway].doors.find(({ to }) => to.room === room)!
  return { hallway, facing: door.facing, x: door.x + door.width / 2 }
}

/**
 * Whether two guest rooms are next to each other on the same side of the hallway, or their
 * doors are across from each other, so that one hears the other.
 */
export const areNeighbors = (
  world: World,
  one: string,
  other: string,
  { ostranders, unitsPerTile }: Config = CONFIG,
): boolean => {
  if (one === other) return false
  const [a, b] = [doorOnto(world, one), doorOnto(world, other)]
  if (a.hallway !== b.hallway) return false
  if (a.facing !== b.facing)
    return Math.abs(a.x - b.x) <= ostranders.acrossTiles * unitsPerTile
  const [from, to] = [Math.min(a.x, b.x), Math.max(a.x, b.x)]
  return !Object.keys(world.guestRooms).some((room) => {
    const { hallway, facing, x } = doorOnto(world, room)
    return hallway === a.hallway && facing === a.facing && x > from && x < to
  })
}

/** What they shout through the wall, one after another: he begins, and then by turns. */
const THROUGH_WALL = [
  ...(["hearsHerNotSleeping", "snoreIsOpinion"] as const),
  ...(["toStopCoughing", "toStopWhistling"] as const),
] as const satisfies readonly LineId[]

/** And what they say through it, softly, once it has gone well for them. */
const SOFTLY = [
  ...(["neilAsksIfAsleep", "carlaSaysYes"] as const),
  ...(["neilIsToo", "carlaMissesSnoring"] as const),
  ...(["neilOnWall", "carlaOnWall"] as const),
] as const satisfies readonly LineId[]
const THROUGH_ANY: readonly LineId[] = [...THROUGH_WALL, ...SOFTLY]

export const isThroughWall = (line: LineId): boolean =>
  THROUGH_ANY.includes(line)

/** Somebody with their key and a room of their own to be in. */
type Housed = Guest & Readonly<{ room: string }>

const housedAs = (
  guests: GameState["guests"],
  name: NamedId,
): Housed | undefined =>
  guests.find(
    (guest): guest is Housed =>
      guest.named === name && guest.room !== null && isStayingOn(guest),
  )

/** What the one is told who is turned away as the other has the last room, if so. */
export const turnedAwayFor = (
  guests: GameState["guests"],
  { named: name }: Guest,
): LineId | undefined => {
  if (name !== "neil" && name !== "carla") return undefined
  const other = name === "neil" ? "carla" : "neil"
  const isThere = guests.some(
    (guest) =>
      guest.named === other && guest.room !== null && guest.plan !== "leave",
  )
  if (!isThere) return undefined
  return name === "neil" ? "neilTurnedAway" : "carlaTurnedAway"
}

/** Whether it is that late, or early. It goes on past midnight. */
const isNight = (minutes: number, { ostranders }: Config, isSoft = false) =>
  isSoft
    ? minutes >= ostranders.quarrel.from && minutes < ostranders.softUntil
    : minutes >= ostranders.quarrel.from || minutes < ostranders.quarrel.until

/** Whether somebody can shout from their room now, awake or not. */
const canShout = (
  { step, players }: Pick<GameState, "step" | "players">,
  { id, plan, doing, says }: Guest,
  config: Config,
) =>
  plan === "stay" &&
  doing !== undefined &&
  !isBothered(doing) &&
  !isTalkedTo(players, id) &&
  (!says || isSaidBy(says, step, config))

/** Somebody who was asleep and sits up, as whoever is woken does: see waking.ts. */
const satUp = (guest: Guest): Guest =>
  isAsleep(guest) ? { ...guest, doing: { upset: 0 } } : guest

/** The guests as the one shouts, and those next door that it wakes. */
const shoutThroughWall = (
  world: World,
  { step, guests, random: drawnBefore }: Around,
  shouting: Housed,
  rooms: readonly string[],
  line: LineId,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  let random = drawnBefore
  const after = guests.map((guest): Guest => {
    if (guest === shouting)
      return { ...satUp(guest), says: { line, since: step } }
    const { room } = guest
    if (room === null || isOne(guest) || !isInBed(guest) || !isAsleep(guest))
      return guest
    if (!rooms.some((each) => areNeighbors(world, room, each, config)))
      return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    if (drawn.value >= config.ostranders.wakes) return guest
    // As good as by chance: see singing.ts.
    const shouts = WOKEN_BY_NOISE[step % WOKEN_BY_NOISE.length]
    return {
      ...{ ...satUp(guest), heardQuarrel: true },
      ...(guest.hungover && { wantedQuiet: true }),
      says: { line: shouts, since: step },
    }
  })
  return { guests: after, random }
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "players" | "guests" | "random" | "phone" | "stories"
>

/** What comes of where the two sleep, in the step that begins a turn or ends the night. */
const stepNight = (
  world: World,
  after: Around,
  neil: Housed,
  carla: Housed,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const { step, playFrom, guests, random } = after
  const { every } = config.ostranders
  const now = timeOf(after, config)
  const before = timeOf({ step: step - 1, playFrom }, config)
  const [minutes, minutesBefore] = [now, before].map((each) =>
    minutesIntoDay(each, config),
  )
  const isNear = areNeighbors(world, neil.room, carla.room, config)
  const both = (change: Partial<Guest>) =>
    guests.map((each) =>
      each === neil || each === carla ? { ...each, ...change } : each,
    )
  if (!isNear) {
    const isOver = isNight(minutesBefore, config) && !isNight(minutes, config)
    const isAtHome = neil.plan === "stay" && carla.plan === "stay"
    return isOver && isAtHome
      ? { guests: both({ keptApart: true }), random }
      : { guests, random }
  }
  const turn = Math.floor(now / every)
  const isSoft = neil.named !== "neil" && closerBy(after) > 0
  if (!isNight(minutes, config, isSoft) || turn === Math.floor(before / every))
    return { guests, random }
  const shouting = turn % 2 === 0 ? neil : carla
  const listening = shouting === neil ? carla : neil
  const canQuarrel =
    canShout(after, shouting, config) && listening.plan === "stay"
  if (!canQuarrel) return { guests, random }
  const lines = isSoft ? SOFTLY : THROUGH_WALL
  const line = lines[turn % lines.length]
  const rooms = [neil.room, carla.room]
  const shouted = shoutThroughWall(world, after, shouting, rooms, line, config)
  if (isSoft || (neil.quarreled && carla.quarreled)) return shouted
  return {
    ...shouted,
    guests: shouted.guests.map((each) =>
      isOne(each) ? { ...each, quarreled: true } : each,
    ),
  }
}

/** What is brought to somebody, so that somebody else can want one too. */
const ENVIED: readonly Want[] = ["towel", "coffee", "sheets"]

/**
 * The calls still to come, with one more: his, once both have settled in, so that there is
 * something to envy, or hers for what he has just got. It is the only one of theirs.
 */
const withTheirCalls = (
  before: GameState["guests"],
  { step, playFrom, phone }: Around,
  neil: Housed,
  carla: Housed,
  config: Config,
): GameState["phone"] => {
  const { ringsAfter, enviesAfter } = config.ostranders
  const now = Math.floor(timeOf({ step, playFrom }, config))
  const was = (guest: Guest) => before.find(({ id }) => id === guest.id)
  if (phone.day !== dayOf(now, config)) return phone
  const withCall = (call: Call): GameState["phone"] => {
    const isOnLine = phone.rings?.by === call.by
    if (isOnLine) return phone
    const others = phone.calls.filter(({ by }) => by !== call.by)
    return {
      ...phone,
      calls: [...others, call].toSorted((a, b) => a.at - b.at),
    }
  }
  const got = was(neil)?.wants?.what
  if (got && !neil.wants && !carla.wants && ENVIED.includes(got))
    return withCall({
      ...{ at: now + enviesAfter, by: carla.id, what: got, envies: neil.room },
    })
  const isSettling = [neil, carla].some(
    (guest) => was(guest)?.plan === "inspect",
  )
  return isSettling && !neil.wants
    ? withCall({ at: now + ringsAfter, by: neil.id, what: "towel" })
    : phone
}

/** The guests and the phone at the end of a step, by what the two do to each other. */
export const stepOstranders = (
  world: World,
  before: Pick<GameState, "guests">,
  after: Around,
  config: Config,
): Pick<GameState, "guests" | "random" | "phone"> => {
  const guests = shared(
    after.guests,
    after.guests.map((guest) =>
      isOne(guest)
        ? withoutSaid(guest, THROUGH_ANY, after.step, config)
        : guest,
    ),
  )
  const [neil, carla] = (
    guests.some(({ named }) => named === "neilAgain") ? AGAIN : BOTH
  ).map((name) => housedAs(guests, name))
  const { random, phone } = after
  if (!neil || !carla) return { guests, random, phone }
  const night = stepNight(world, { ...after, guests }, neil, carla, config)
  return {
    ...night,
    phone:
      neil.named === "neil"
        ? withTheirCalls(before.guests, after, neil, carla, config)
        : phone,
  }
}
