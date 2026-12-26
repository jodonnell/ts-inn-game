import { farApart } from "./stairs"
import { bedOf, isAsleep, isInBed, isSleepwalking, wayToBed } from "./beds"
import { minutesIntoDay, timeAfter } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { doorOf, isTouching, roomsInView } from "./doors"
import type { Around as Everything } from "./guests"
import { turnMeters } from "./meters"
import { isNear } from "./reach"
import { randomBelow } from "@/src/shared/sim/random"
import { hasRun } from "./running"
import { shared } from "./shared"
import type { GameState, Guest, Player, Sleepwalking } from "./state"
import { walkToGoal } from "./strolling"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"

/*
 * On some later nights a guest gets up asleep, see laterEvents.ts. They wander off down the
 * hallway to somebody else's room: one whose door is open, or else the one furthest away,
 * whose door takes them a while. There they get into bed, with whoever has it, who wakes
 * and makes a scene, and that wakes them too.
 *
 * They follow whoever is beside them. Once that has brought them near their own door, and
 * it is open, they go back to bed by themselves, and never know. But a player who runs near
 * them, or shuts a door there, wakes them. Then they go home too, and mind it.
 */

/** What they mumble on the way, one after another. */
export const MUMBLES = [
  ...(["twoToTheStation", "isThisMyStop", "neverMetThisSheep"] as const),
] as const satisfies readonly LineId[]

/** Somebody who walks in their sleep, or is on their way back from it. */
export type Walker = Omit<Guest, "room" | "doing"> &
  Readonly<{ room: string; doing: Sleepwalking }>

export const isWalker = (guest: Guest): guest is Walker =>
  guest.room !== null && isSleepwalking(guest.doing)

/** Who is about in their sleep, and isn't on their way back to bed yet. */
export const strayOf = ({
  guests,
}: Pick<GameState, "guests">): Walker | undefined =>
  guests.filter(isWalker).find(({ doing: { sleepwalks } }) => {
    return sleepwalks !== "home" && sleepwalks !== "wakes"
  })

type Around = Everything & Pick<GameState, "walker" | "valuer" | "inspector">
type Moved = Readonly<{ guest: Guest; doors: GameState["doors"] }>

const without = ({ says: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

/** Whether a guest is asleep in the bed of their own room. */
const isAsleepAtHome = (world: World, guest: Guest) =>
  guest.plan === "stay" &&
  guest.room !== null &&
  isAsleep(guest) &&
  roomAt(world, guest.place) === guest.room

/** The state in which one of the guests gets up asleep, if anybody sleeps. */
export const startSleepwalk = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, guests, doors } = state
  const asleep = guests.filter((guest) => isAsleepAtHome(world, guest))
  if (asleep.length === 0) return state
  // As good as by chance, as nobody knows the step
  const chosen = asleep[randomBelow(step, asleep.length).value]
  const { room, place } = chosen
  const way = wayToBed(world, doors, room!, place, config)
  if (!way) return state
  const started = guests.map((guest): Guest =>
    guest === chosen
      ? {
          ...without(guest),
          place: way.beside,
          doing: { sleepwalks: "about", steps: 0 },
        }
      : guest,
  )
  const up = { ...state, guests: started }
  // Who is up gets no less tired, from now on.
  return { ...up, guests: turnMeters(up, config) }
}

/** Whether a player has run near them in a step, or shut a door there. */
const isNoisy = (
  world: World,
  before: Pick<GameState, "players" | "doors">,
  { players, doors }: Around,
  { place }: Walker,
  { sleepwalk, unitsPerTile }: Config,
) => {
  const far = sleepwalk.hearTiles * unitsPerTile
  const here = roomAt(world, place)
  const isRunBy = players.some((player) => {
    const was = before.players.find(({ id }) => id === player.id)
    return (
      was !== undefined &&
      hasRun(was, player) &&
      distance(player.place, place) <= far &&
      roomsInView(world, doors, here).includes(roomAt(world, player.place))
    )
  })
  return (
    isRunBy ||
    world.rooms[here].doors.some(
      (door) =>
        before.doors[door.id] && !doors[door.id] && isNear(place, door, far),
    )
  )
}

/** The guest as they wake, wherever they are. */
const wake = (guest: Guest, now: number): Guest => ({
  ...guest,
  doing: { sleepwalks: "wakes", steps: 0 },
  woken: (guest.woken ?? 0) + 1,
  ...(guest.hungover && { wantedQuiet: true }),
  says: { line: "wokeInHallway", since: now },
})

/**
 * Who they follow: the nearest beside them, in the same room, through an open door, or on the
 * same stairs.
 */
const leaderOf = (
  world: World,
  { players, doors }: Around,
  { place }: Walker,
  { sleepwalk, unitsPerTile }: Config,
): Player | undefined => {
  const here = roomAt(world, place)
  const { stairs = [] } = world.rooms[here]
  const near = [
    ...roomsInView(world, doors, here),
    ...stairs.map(({ to }) => to),
  ]
  const far = (player: Player) => farApart(world, place, player.place)
  return players
    .filter(
      ({ away, inBed, place: theirs }) =>
        !away &&
        inBed === undefined &&
        // Nobody is led out into the street in their pyjamas, nor down to the cellar.
        !isInStreet(world, theirs) &&
        roomAt(world, theirs) !== world.cellar &&
        farApart(world, place, theirs) <=
          sleepwalk.followTiles * unitsPerTile &&
        near.includes(roomAt(world, theirs)),
    )
    .toSorted((one, other) => far(one) - far(other))[0]
}

/** The room off their hallway that they go to: the nearest that is open, or where they were going. */
const roomFor = (
  world: World,
  { guests, doors }: Around,
  { room, place, doing }: Walker,
): string | undefined => {
  const outsideOf = (each: string) =>
    roomAt(world, world.guestRooms[each].hallwayEntrance)
  const far = (to: string) =>
    distance(world.guestRooms[to].hallwayEntrance, place)
  const rooms = Object.keys(world.guestRooms)
    .filter((each) => each !== room && bedOf(world, each))
    .filter((each) => outsideOf(each) === outsideOf(room))
    .filter((each) =>
      guests.some(
        (guest) => guest.room === each && isAsleepAtHome(world, guest),
      ),
    )
    .toSorted((one, other) => far(one) - far(other))
  const open = rooms.find((each) => doors[doorOf(world, each)?.id ?? ""])
  if (open !== undefined) return open
  return doing.to !== undefined && rooms.includes(doing.to)
    ? doing.to
    : rooms.at(-1)
}

/** Walks a step to somewhere in the inn. They shut each door behind them, if they are to. */
const go = (
  world: World,
  around: Around,
  guest: Guest,
  goal: Place,
  isToShut: boolean,
  config: Config,
): Moved => {
  const { through: before, ...rest } = guest
  const shutting = (through: Guest["through"]) =>
    through && isToShut ? { ...through, shut: true } : through
  const walked = walkToGoal(
    ...([
      world,
      around,
      { place: guest.place, through: shutting(before) },
      goal,
      config,
    ] as const),
  )
  const through = shutting(walked.through)
  return {
    guest: { ...rest, ...(through && { through }), place: walked.place },
    doors: walked.doors,
  }
}

/** One who goes back to their own bed, asleep or awake, a step further. */
const goHome = (
  world: World,
  around: Around,
  guest: Walker,
  config: Config,
): Moved => {
  const { doors } = around
  const way = wayToBed(world, doors, guest.room, guest.place, config)
  if (!way) return { guest: { ...guest, doing: "toBed" }, doors }
  const moved = go(world, around, guest, way.beside, true, config)
  const { place, through } = moved.guest
  const isThere =
    !through && place.x === way.beside.x && place.y === way.beside.y
  // Who is rested by now is up again a step later: see waking.ts.
  return isThere
    ? {
        ...moved,
        guest: { ...without(moved.guest), place: way.down, doing: "sleeping" },
      }
    : moved
}

/** The guests as one has lain in another's bed for so long that they are found there. */
const makeScene = (
  world: World,
  { guests, doors }: Around,
  walker: Walker,
  now: number,
  config: Config,
): GameState["guests"] => {
  const { to = walker.room } = walker.doing
  const beside =
    wayToBed(world, doors, to, walker.place, config)?.beside ?? walker.place
  const host = guests.find(
    (guest) => guest.room === to && guest !== walker && isInBed(guest),
  )
  return guests.map((guest): Guest => {
    if (guest === walker) return { ...wake(guest, now), place: beside }
    if (guest !== host) return guest
    return {
      ...{ ...guest, doing: { upset: 0 }, foundInBed: true },
      says: { line: "whoIsInMyBed", since: now },
    }
  })
}

/** One who is on their way through the inn, asleep, a step further. */
const wander = (
  world: World,
  around: Around,
  guest: Walker,
  config: Config,
): Moved => {
  const { guests, doors } = around
  const { sleepwalk, unitsPerTile } = config
  const { room, place, through, doing } = guest
  const { hallwayEntrance: home } = world.guestRooms[room]
  const here = roomAt(world, place)
  const hallway = roomAt(world, home)
  const doingSo = (next: Partial<Sleepwalking>): Walker => {
    const { to: _, ...rest } = doing
    void _
    return { ...guest, doing: { ...rest, ...next } }
  }
  const isOpen = (to: string) => doors[doorOf(world, to)?.id ?? ""]
  const isOutside = !through && here === hallway

  const leader = leaderOf(world, around, guest, config)
  // Who is in a doorway goes on through it first.
  if (leader && !through && here !== room) {
    const far = (tiles: number) => tiles * unitsPerTile
    if (
      isOutside &&
      isOpen(room) &&
      distance(place, home) <= far(sleepwalk.homeTiles)
    )
      return { guest: doingSo({ sleepwalks: "home", steps: 0 }), doors }
    const follows = doingSo({ sleepwalks: "about", steps: 0 })
    return farApart(world, place, leader.place) <= far(sleepwalk.besideTiles)
      ? { guest: follows, doors }
      : go(world, around, follows, leader.place, false, config)
  }

  const now = timeAfter(around, config)
  const isMorning = minutesIntoDay(now, config) < config.bedtime.from
  if (isOutside && isMorning)
    return { guest: doingSo({ sleepwalks: "home", steps: 0 }), doors }

  if (doing.sleepwalks === "in" && doing.to !== undefined) {
    const { to } = doing
    const door = doorOf(world, to)
    const isShutOut =
      here === hallway &&
      door !== undefined &&
      !doors[door.id] &&
      !isTouching(door, place, config)
    if (isShutOut) {
      const { through: _, ...stopped } = doingSo({
        ...{ sleepwalks: "about", steps: 0, to },
      })
      void _
      return { guest: stopped, doors }
    }
    const taken = guests
      .filter((each) => each !== guest && isInBed(each))
      .map((each) => each.place)
    const way = wayToBed(world, doors, to, place, config, taken)
    if (!way) return { guest: doingSo({ sleepwalks: "home", steps: 0 }), doors }
    const moved = go(world, around, guest, way.beside, false, config)
    const at = moved.guest.place
    return at.x === way.beside.x && at.y === way.beside.y
      ? {
          ...moved,
          guest: {
            ...without(moved.guest),
            ...{ place: way.down, doing: { sleepwalks: "lies", steps: 0, to } },
          },
        }
      : moved
  }

  if (!isOutside) return go(world, around, guest, home, false, config)
  const to = roomFor(world, around, guest)
  const goal = to === undefined ? home : world.guestRooms[to].hallwayEntrance
  const heads = {
    sleepwalks: "about",
    ...(to !== undefined && { to }),
  } as const
  if (place.x !== goal.x || place.y !== goal.y)
    return go(
      ...([world, around, doingSo({ ...heads, steps: 0 }), goal] as const),
      ...([false, config] as const),
    )
  const steps = doing.steps + 1
  const isIn = to !== undefined && isOpen(to)
  if (!isIn && steps < sleepwalk.trySteps)
    return { guest: doingSo({ ...heads, steps }), doors }
  if (to === undefined)
    return { guest: doingSo({ sleepwalks: "home", steps: 0 }), doors }
  // At last they get it open, and leave it so.
  const door = doorOf(world, to)
  return {
    guest: {
      ...doingSo({ sleepwalks: "in", steps: 0, to }),
      through: { from: hallway, to, shut: false },
    },
    doors: door && !isIn ? { ...doors, [door.id]: true } : doors,
  }
}

/** One who mumbles now and then, for as long as they are asleep. */
const mumble = (guest: Guest, now: number, { sleepwalk }: Config): Guest => {
  const { says } = guest
  if (says && now < says.since + sleepwalk.mumbleEvery) return guest
  const at = MUMBLES.findIndex((line) => line === says?.line)
  const line = MUMBLES[(at + 1) % MUMBLES.length]
  return { ...guest, says: { line, since: now } }
}

/**
 * The guests and the doors after a step of whoever walks in their sleep, given where
 * players have walked to, and which doors they have used.
 */
export const stepSleepwalk = (
  world: World,
  before: Pick<GameState, "players" | "doors">,
  around: Around,
  usual: Config,
): Pick<GameState, "guests" | "doors"> => {
  const now = around.step + 1
  const { sleepwalk } = usual
  const config = { ...usual, guestSpeed: sleepwalk.speed }
  const after = around.guests
    .filter(isWalker)
    .reduce<Around>((state, guest) => {
      const { doing } = guest
      const steps = doing.steps + 1
      const changeTo = (changed: Guest, doors = state.doors): Around => ({
        ...{ ...state, doors },
        guests: state.guests.map((each) => (each === guest ? changed : each)),
      })
      if (doing.sleepwalks === "lies")
        return steps < sleepwalk.lieSteps
          ? changeTo({ ...guest, doing: { ...doing, steps } })
          : { ...state, guests: makeScene(world, state, guest, now, config) }
      if (doing.sleepwalks === "wakes") {
        // They have a look around first.
        if (steps < sleepwalk.wakeSteps)
          return changeTo({ ...guest, doing: { ...doing, steps } })
        const { guest: moved, doors } = goHome(world, state, guest, usual)
        return changeTo(moved, doors)
      }
      if (isNoisy(world, before, state, guest, config))
        return changeTo(wake(guest, now))
      const { guest: moved, doors } =
        doing.sleepwalks === "home"
          ? goHome(world, state, guest, config)
          : wander(world, state, guest, config)
      const isUp = isSleepwalking(moved.doing) && !isInBed(moved)
      return changeTo(isUp ? mumble(moved, now, config) : moved, doors)
    }, around)
  return { guests: shared(around.guests, after.guests), doors: after.doors }
}

/** The most steps that are counted of anything they do. */
export const mostSleepwalkSteps = ({ sleepwalk }: Config): number =>
  Math.max(sleepwalk.trySteps, sleepwalk.lieSteps, sleepwalk.wakeSteps)
