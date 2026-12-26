import { isAsleep } from "./beds"
import { hostOf, JANE, roomsWithSomebody, wifeOf } from "./bob"
import { dayOf, MINUTES_PER_DAY, minutesIntoDay, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { hearsAtNight } from "./earplugs"
import { turnMeters } from "./meters"
import { isBusy } from "./minding"
import { hungUpBy, isOnLine, stepOutsideCall } from "./outsideCall"
import { randomBelow } from "@/src/shared/sim/random"
import { farApart } from "./stairs"
import type { Bob, GameState, Guest, Player } from "./state"
import { walkToGoal } from "./strolling"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"

/*
 * What becomes of Bob from step to step: see bob.ts.
 */

const NOT_JANE = {
  asleep: ["wasAsleep", "notYourDoor"],
  awake: ["noJaneHere", "tryNextDoor"],
} as const satisfies Record<string, readonly LineId[]>

const withoutGoal = ({ to: _, by: __, ...bob }: Bob): Bob => {
  void [_, __]
  return bob
}

/** Him a step further towards somewhere in the inn, and the doors that he uses. */
const go = (
  world: World,
  state: GameState,
  bob: Bob,
  goal: Place,
  speed: number,
  config: Config,
): Pick<GameState, "doors"> & Readonly<{ bob: Bob }> => {
  const { through: before, ...rest } = bob
  const { place, through, doors } = walkToGoal(
    ...([world, state, { place: bob.place, through: before }, goal] as const),
    { ...config, guestSpeed: speed },
  )
  return { bob: { ...rest, place, ...(through && { through }) }, doors }
}

/** The state with him so much further. */
const walked = (
  ...[world, state, bob, goal, speed, config]: Parameters<typeof go>
): GameState => {
  const moved = go(world, state, bob, goal, speed, config)
  return { ...state, doors: moved.doors, strayBob: moved.bob }
}

const isAt = ({ place, through }: Bob, { x, y }: Place) =>
  !through && place.x === x && place.y === y

/** The guest as he has woken them, if they hear him, and what they tell him through the door. */
const answered = (
  state: GameState,
  guest: Guest,
  count: number,
  config: Config,
): Guest => {
  const { step } = state
  const now = timeOf(state, config)
  const saying = (lines: readonly LineId[]) => ({
    says: { line: lines[count % lines.length], since: step },
  })
  if (!isAsleep(guest))
    return isBusy(state, guest, config)
      ? guest
      : { ...guest, ...saying(NOT_JANE.awake) }
  const hears = hearsAtNight(state, 100, now, config)
  if (randomBelow(step, 100).value >= hears) return guest
  return {
    ...{ ...guest, doing: { upset: 0 }, woken: (guest.woken ?? 0) + 1 },
    ...(guest.hungover && { wantedQuiet: true }),
    ...saying(NOT_JANE.asleep),
  }
}

/** The state once he has knocked for long enough: it is hers, or somebody else's. */
const heardAt = (
  world: World,
  state: GameState,
  bob: Bob,
  room: string,
  config: Config,
): GameState => {
  const { step, phone, guests } = state
  const host = hostOf(world, state, room)
  const saying = (line: LineId, since: number) => ({ says: { line, since } })
  if (host && host.id === bob.wife) {
    const { by: _, ringsAt: __, missed: ___, ...rest } = bob
    void [_, __, ___]
    const { rings, ...silent } = phone
    return {
      ...state,
      phone: rings?.by === JANE ? silent : phone,
      strayBob: {
        ...{ ...rest, does: "goesIn", since: step },
        ...saying("thereSheIs", step + config.replySteps),
      },
      guests: guests.map((guest) =>
        guest === host
          ? { ...guest, bob: "back", ...saying("isHerBob", step) }
          : guest,
      ),
    }
  }
  const { to: _, ...rest } = bob
  void _
  const known = guests.map((guest) =>
    guest === host ? answered(state, guest, bob.tried.length, config) : guest,
  )
  return {
    ...state,
    strayBob: {
      ...{ ...rest, does: bob.by === undefined ? "waits" : "follows" },
      ...{ since: step, tried: [...bob.tried, room] },
      ...saying("youAreNotJane", step + config.replySteps),
    },
    // Whoever is woken gets tired again from now on.
    guests: turnMeters({ ...state, guests: known }, config),
  }
}

/** Who has him by the arm, if they are up and near him still. */
const leaderOf = (
  world: World,
  { players }: GameState,
  { by, place }: Bob,
  { bob: { letsGoTiles }, unitsPerTile }: Config,
): Player | undefined =>
  players.find(
    (player) =>
      player.id === by &&
      !player.away &&
      player.inBed === undefined &&
      farApart(world, player.place, place) <= letsGoTiles * unitsPerTile,
  )

/** Him with a player, or on his own again once he has lost them. */
const follow = (
  world: World,
  state: GameState,
  bob: Bob,
  config: Config,
): GameState => {
  const leader = leaderOf(world, state, bob, config)
  if (!leader)
    return {
      ...state,
      strayBob: { ...withoutGoal(bob), does: "waits", since: state.step },
    }
  const there = roomAt(world, leader.place)
  // Nobody has him in their room but her, and he has only just come in from the street.
  const isKeptOut =
    Object.values(world.guestRooms).some(
      ({ bathroom }) => bathroom === there,
    ) ||
    Object.hasOwn(world.guestRooms, there) ||
    isInStreet(world, leader.place)
  const { besideTiles, follows } = config.bob
  const isBeside =
    distance(leader.place, bob.place) <= besideTiles * config.unitsPerTile &&
    there === roomAt(world, bob.place)
  if (!bob.through && (isKeptOut || isBeside)) return state
  const goal = isKeptOut ? bob.place : leader.place
  return walked(world, state, bob, goal, follows, config)
}

/** Where he goes on his own: the nearest door he hasn't knocked at, or at last hers, to lie down. */
const nextFor = (
  world: World,
  state: GameState,
  bob: Bob,
  config: Config,
): Readonly<{ room: string | undefined; isLast: boolean }> => {
  const hers = wifeOf(state)?.room ?? undefined
  const minute = minutesIntoDay(timeOf(state, config), config)
  const isLate = minute >= config.bob.until || minute < config.bedtime.wakeAt
  const far = (room: string) =>
    distance(world.guestRooms[room].hallwayEntrance, bob.place)
  const [next] = isLate
    ? []
    : roomsWithSomebody(world, state)
        .filter((room) => room !== hers && !bob.tried.includes(room))
        .toSorted((one, other) => far(one) - far(other))
  const isLast = next === undefined
  return { room: next ?? hers ?? Object.keys(world.guestRooms)[0], isLast }
}

/** Him on his own, on his way to a door or waiting for the next. */
const wander = (
  world: World,
  state: GameState,
  bob: Bob,
  config: Config,
): GameState => {
  const { step } = state
  const { rests, speed } = config.bob
  // He has only just come in as long as he has been nowhere yet.
  const isRested = step - bob.since >= rests || isInStreet(world, bob.place)
  if (bob.does === "waits" && !isRested) return state
  const { room, isLast } = nextFor(world, state, bob, config)
  if (room === undefined) return state
  const { hallwayEntrance: goal } = world.guestRooms[room]
  const heads: Bob =
    bob.does === "goes"
      ? { ...bob, to: room }
      : { ...bob, does: "goes", to: room, since: step }
  const moved = go(world, state, heads, goal, speed, config)
  if (!isAt(moved.bob, goal))
    return { ...state, doors: moved.doors, strayBob: moved.bob }
  const says = {
    line: isLast ? "softWall" : "looksForJane",
    since: step,
  } as const
  const next: Bob = isLast
    ? { ...withoutGoal(moved.bob), does: "lies", since: step, says }
    : { ...moved.bob, does: "knocks", since: step, says }
  return { ...state, doors: moved.doors, strayBob: next }
}

/** When what he writes about the inn is there: at the next morning. */
const writtenAt = (now: number, config: Config): number => {
  const midnight = dayOf(now, config) * MINUTES_PER_DAY
  const today = midnight + config.bob.writesAt
  return today > now ? today : today + MINUTES_PER_DAY
}

/** The state once he is out of sight, and has only to write about it. */
const over = (state: GameState, config: Config): GameState => {
  const { strayBob: _, ...others } = state
  void _
  return { ...others, bobWrites: writtenAt(timeOf(state, config), config) }
}

/** The state after a step of his. */
const stepHim = (
  world: World,
  state: GameState,
  bob: Bob,
  config: Config,
): GameState => {
  const { step } = state
  const minute = minutesIntoDay(timeOf(state, config), config)
  const { knockSteps, speed, leavesAt, until } = config.bob
  if (bob.does === "goesIn") {
    const { guestDestination: goal } = world.guestRooms[bob.to!]
    if (!isAt(bob, goal)) return walked(world, state, bob, goal, speed, config)
    return isOnLine(state, JANE) ? state : over(state, config)
  }
  if (bob.does === "leaves") {
    const goal = world.wayOut!
    if (isAt(bob, goal)) return over(state, config)
    return walked(world, state, bob, goal, speed, config)
  }
  if (minute >= leavesAt && minute < until - MINUTES_PER_DAY / 2) {
    const { ringsAt: _, missed: __, ...rest } = withoutGoal(bob)
    void [_, __]
    const says = { line: "noJaneAtAll", since: step } as const
    return {
      ...state,
      strayBob: { ...rest, does: "leaves", since: step, says },
      guests: state.guests.map((guest) =>
        guest.id === bob.wife ? { ...guest, bob: "lost" } : guest,
      ),
    }
  }
  switch (bob.does) {
    case "knocks":
      return step - bob.since < knockSteps
        ? state
        : heardAt(world, state, bob, bob.to!, config)
    case "follows":
      return follow(world, state, bob, config)
    case "lies":
      return state
    default:
      return wander(world, state, bob, config)
  }
}

/** The state after her call, if she is to ring or does. */
const withCall = (
  before: GameState,
  state: GameState,
  bob: Bob,
  config: Config,
): GameState => {
  const { ringsAt, missed, ...rest } = bob
  const players = hungUpBy(JANE, state, config)
  if (ringsAt === undefined) return { ...state, players }
  const { phone, call } = stepOutsideCall(
    ...([
      { id: JANE, ...config.bob.calls },
      { ringsAt, missed },
    ] as const),
    ...([before, state, config] as const),
  )
  const isOver = typeof call === "string"
  return {
    ...state,
    players,
    phone,
    strayBob: isOver ? rest : { ...bob, ...call },
  }
}

/** The state at the end of a step, which began with `before`. */
export const stepBob = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const { bobWrites, strayBob: bob } = state
  if (bobWrites !== undefined) {
    if (timeOf(state, config) < bobWrites + config.bob.readFor) return state
    const { bobWrites: _, ...others } = state
    void _
    return others
  }
  if (!bob) return state
  const rung = withCall(before, state, bob, config)
  return stepHim(world, rung, rung.strayBob!, config)
}
