import { stepsIn, timeOf } from "./clock"
import { staffIn } from "./staff"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { doorOf } from "./doors"
import { plungingIn } from "./erupting"
import { isInSuite } from "./intruding"
import {
  isToiletBlocked,
  toiletIdOf,
  toiletOf,
  workAfter,
  type Work,
} from "./jobs"
import { isOut } from "./outings"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { shared } from "./shared"
import { isAsleep } from "./beds"
import { isTalkedTo } from "./standing"
import type { Bus, GameState, Guest, Rider } from "./state"
import { walkToGoal } from "./strolling"
import { insideFrontDoor } from "./ways"
import { placeOf, roomAt, type Place, type World } from "./world"

/*
 * A bus that stops on some later day, with everybody on it in need of a toilet. They line
 * up in the lobby. The first in line goes to the bathroom of any guest room whose door
 * stands open, with nobody in it and a toilet that works, and shuts the door on the way
 * out: so players open doors, and plunge what is left blocked. Who waits for too long
 * strays into a room by themselves, and stands there. In the end the bus leaves, and
 * takes everybody along.
 *
 * They are no guests, and have random numbers of their own, so that nothing else that is
 * drawn changes with them.
 */

/** What they say: as they get off, in line, and on their ways. */
export const BUS_LINES = {
  ...({ comesIn: "busComesIn", asks: "busAsks" } as const),
  ...({ findsOne: "busFindsOne", thanks: "busThanks" } as const),
  ...({ blocked: "busBlocked", strays: "busStrays" } as const),
  ...({ missed: "busMissed" } as const),
} as const satisfies Readonly<Record<string, LineId>>

const riderIdOf = (index: number) => `rider-${index + 1}`

/** The state with a bus that stops now, if there is a street for it. */
export const stopBus = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { wayOut } = world
  const { step, guests } = state
  if (!wayOut || state.bus) return state
  const { riders, gapSteps } = config.troubles.bus
  const others = config.arrivals.looks - 1
  const looks = Array.from({ length: others }, (_, i) => others - i)
  /** Those that no guest has first, so that nobody is there twice if it can be helped. */
  const isTaken = (look: number) => guests.some((guest) => guest.look === look)
  const inTurn = [
    ...looks.filter((look) => !isTaken(look)),
    ...looks.filter(isTaken),
  ]
  return {
    ...state,
    bus: {
      random: seedRandom(step),
      came: Math.floor(timeOf(state, config)),
      blocked: {},
      riders: Array.from({ length: riders }, (_, i) => ({
        ...{ id: riderIdOf(i), look: inTurn[i % inTurn.length] },
        // They get off one after another.
        ...{ place: wayOut, does: "waits", since: step + i * gapSteps },
        ...(i === 0 && { says: { line: BUS_LINES.comesIn, since: step } }),
      })),
    },
  }
}

/** Where who is so far back in the line stands: from the carpet on, into the lobby. */
const spotInLine = (world: World, index: number, config: Config): Place => {
  const { x } = insideFrontDoor(world) ?? world.desk
  const { apart } = config.troubles.bus
  return { x, y: world.desk.y + config.guestSize + index * apart }
}

const suiteOf = (world: World, place: Place) =>
  Object.keys(world.guestRooms).find((room) => isInSuite(world, room, place))

/** Whether a guest is in their room now, or anybody else's. */
const isGuestIn = (world: World, guests: readonly Guest[], room: string) =>
  guests.some((guest) => !isOut(guest) && isInSuite(world, room, guest.place))

/**
 * The rooms whose bathroom is free, and whose door stands open to show it. One that is
 * only open for somebody to go through, and is shut behind them, doesn't.
 */
const freeBathrooms = (
  world: World,
  state: GameState,
  { riders, blocked }: Bus,
  config: Config,
): readonly string[] => {
  const { guests, maid, cleaners, doors, closedRooms } = state
  const { clogged = {} } = state.troubles
  const passing = [...guests, ...riders, ...staffIn({ maid, cleaners })]
  const isPassed = (room: string) =>
    passing.some(
      ({ through }) => through?.from === room || through?.to === room,
    )
  return Object.keys(world.guestRooms).filter((room) => {
    const door = doorOf(world, room)
    return (
      door !== undefined &&
      doors[door.id] &&
      toiletOf(world, room) !== undefined &&
      !closedRooms.includes(room) &&
      !Object.hasOwn(blocked, room) &&
      !Object.hasOwn(clogged, room) &&
      plungingIn(state, room, config) === undefined &&
      !isToiletBlocked(guests, room) &&
      !isGuestIn(world, guests, room) &&
      !riders.some(
        ({ does, place, ...rider }) =>
          (rider.room === room && (does === "goes" || does === "inside")) ||
          // Who has just been is still on their way out.
          (does === "leaves" && suiteOf(world, place) === room),
      ) &&
      !isPassed(room)
    )
  })
}

/** Somebody who begins to do something else, and may say something about it. */
const turnTo = (
  { room: _, says: __, ...rider }: Rider,
  next: Pick<Rider, "does" | "room">,
  since: number,
  line?: LineId,
): Rider => {
  void [_, __]
  return { ...rider, ...next, since, ...(line && { says: { line, since } }) }
}

/** The bus once those who still wait have been sent to what is free: the first in line first. */
const sendToFree = (
  world: World,
  state: GameState,
  bus: Bus,
  config: Config,
): Bus => {
  const next =
    bus.riders.find(
      ({ does, since }) => does === "waits" && since <= state.step,
    ) ?? bus.riders.find(({ does }) => does === "strays")
  const [room] = freeBathrooms(world, state, bus, config)
  if (!next || room === undefined) return bus
  const riders = bus.riders.map((rider) =>
    rider === next
      ? turnTo(rider, { does: "goes", room }, state.step, BUS_LINES.findsOne)
      : rider,
  )
  return sendToFree(world, state, { ...bus, riders }, config)
}

/** The bus once who has waited for too long looks for a bathroom by themselves. */
const letStray = (
  world: World,
  { step, closedRooms }: GameState,
  bus: Bus,
  config: Config,
): Bus => {
  const patience = stepsIn(config.troubles.bus.patience, config)
  const next = bus.riders.find(
    ({ does, since }) => does === "waits" && step >= since + patience,
  )
  const rooms = Object.keys(world.guestRooms).filter(
    (room) =>
      !closedRooms.includes(room) &&
      !bus.riders.some((rider) => rider.room === room),
  )
  if (!next || rooms.length === 0) return bus
  const { value, random } = randomBelow(bus.random, rooms.length)
  const room = rooms[value]
  const riders = bus.riders.map((rider) =>
    rider === next
      ? turnTo(rider, { does: "strays", room }, step, BUS_LINES.strays)
      : rider,
  )
  return { ...bus, random, riders }
}

/** Who is still about, once it is time for the bus to go, or all have been. */
const callBack = (bus: Bus, { step }: GameState, isLate: boolean): Bus => {
  if (!isLate || bus.riders.every(({ does }) => does === "leaves")) return bus
  const riders = bus.riders.map((rider) =>
    rider.does === "leaves"
      ? rider
      : turnTo(rider, { does: "leaves" }, step, BUS_LINES.missed),
  )
  return { ...bus, riders }
}

const goalOf = (
  world: World,
  { riders }: Bus,
  { id, does, room }: Rider,
  config: Config,
): Place => {
  const { guestRooms, rooms, wayOut } = world
  if (does === "waits") {
    const line = riders.filter((rider) => rider.does === "waits")
    const index = line.findIndex((rider) => rider.id === id)
    return spotInLine(world, index, config)
  }
  const suite = room === undefined ? undefined : guestRooms[room]
  if (does === "leaves" || !suite || room === undefined) return wayOut!
  if (does === "strays") return suite.guestDestination
  const door = rooms[room].doors.find(({ to }) => to.room === suite.bathroom)!
  return placeOf(rooms, door.to)
}

/** Who leaves a guest's room shuts its door, whoever has opened it. */
const shutsBehind = (
  { guestRooms }: World,
  { does }: Rider,
  through: Rider["through"],
): Rider["through"] =>
  through && does === "leaves" && Object.hasOwn(guestRooms, through.from)
    ? { ...through, shut: true }
    : through

type Walked = Readonly<{ bus: Bus; doors: GameState["doors"] }>

/** Everything after a step of one of them, who may be gone by then. */
const stepRider = (
  world: World,
  state: GameState,
  { bus, doors }: Walked,
  rider: Rider,
  config: Config,
): Walked => {
  const { step } = state
  const { speed, insideSteps, blocksPercent } = config.troubles.bus
  const changed = (next: Rider | null): readonly Rider[] =>
    bus.riders.flatMap((each) => (each === rider ? (next ?? []) : each))
  if (rider.since > step) return { bus, doors }
  if (rider.does === "inside") {
    if (step < rider.since + insideSteps) return { bus, doors }
    const { value, random } = randomBelow(bus.random, 100)
    const blocks = value < blocksPercent
    const next = turnTo(
      rider,
      { does: "leaves" },
      ...([step, blocks ? BUS_LINES.blocked : BUS_LINES.thanks] as const),
    )
    const blocked = blocks ? { ...bus.blocked, [rider.room!]: 0 } : bus.blocked
    return { doors, bus: { ...bus, random, blocked, riders: changed(next) } }
  }
  const goal = goalOf(world, bus, rider, config)
  const pace = { ...config, guestSpeed: speed }
  const walked = walkToGoal(world, { ...state, doors }, rider, goal, pace)
  const { through: _, ...rest } = rider
  void _
  const through = shutsBehind(world, rider, walked.through)
  const isThere =
    !through && walked.place.x === goal.x && walked.place.y === goal.y
  const moved = { ...rest, place: walked.place, ...(through && { through }) }
  const next =
    !isThere || rider.does === "waits" || rider.does === "strays"
      ? moved
      : rider.does === "leaves"
        ? null
        : { ...moved, does: "inside" as const, since: step }
  return { doors: walked.doors, bus: { ...bus, riders: changed(next) } }
}

/** The guests, each of whom minds somebody from the bus who stands in their room. */
const disturbedBy = (
  world: World,
  { guests, players, step }: GameState,
  { riders }: Bus,
): GameState["guests"] => {
  const strayedInto = riders
    .filter(({ does }) => does === "strays")
    .map(({ place }) => roomAt(world, place))
  return shared(
    guests,
    guests.map((guest) => {
      const { id, room, disturbed, place } = guest
      const isMinded =
        room !== null &&
        !disturbed &&
        !isOut(guest) &&
        !isAsleep(guest) &&
        !isTalkedTo(players, id) &&
        strayedInto.includes(room) &&
        isInSuite(world, room, place)
      return isMinded
        ? {
            ...{ ...guest, disturbed: true },
            says: { line: "whatAreYouDoing" as const, since: step },
          }
        : guest
    }),
  )
}

/** What the first in line asks for now and then, for as long as nobody has shown them any. */
const askAgain = (bus: Bus, step: number, config: Config): Bus => {
  const { asksEvery } = config.troubles.bus
  const first = bus.riders.find(({ does }) => does === "waits")
  if (!first || step <= first.since) return bus
  if ((step - first.since) % asksEvery !== 0) return bus
  const says = { line: BUS_LINES.asks, since: step }
  const riders = bus.riders.map((rider) =>
    rider === first ? { ...rider, says } : rider,
  )
  return { ...bus, riders }
}

/** The state at the end of a step, given the jobs worked on in it. */
export const stepBus = (
  world: World,
  state: GameState,
  worked: readonly Work[],
  config: Config,
): GameState => {
  const { step, bus: before } = state
  if (!before) return state
  const { stops, boards } = config.troubles.bus
  const now = timeOf(state, config)
  const isLate = now >= before.came + stops
  // Nobody is left behind for good, whatever has kept them.
  if (before.riders.length === 0 || now >= before.came + stops + boards)
    // What they have left blocked is seen to with it.
    return { ...state, bus: null }
  const blocked = Object.fromEntries(
    Object.entries(before.blocked)
      .map(
        ([room, work]) =>
          [room, workAfter(worked, toiletIdOf(room), work)] as const,
      )
      .filter(([, work]) => work < config.toilet.workSteps),
  )
  const plunged = { ...before, blocked: shared(before.blocked, blocked) }
  const called = callBack(plunged, state, isLate)
  const sent = sendToFree(world, state, called, config)
  const strayed = letStray(world, state, sent, config)
  const asked = askAgain(strayed, step, config)
  const { bus, doors } = asked.riders.reduce<Walked>(
    (walked, rider) => stepRider(world, state, walked, rider, config),
    { bus: asked, doors: state.doors },
  )
  return { ...state, bus, doors, guests: disturbedBy(world, state, bus) }
}
