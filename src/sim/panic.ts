import { isPercy } from "./named"
import { isNight } from "./bedtime"
import { beforeUpset, isAtDesk, isInBed, isRising } from "./beds"
import { MINUTES_PER_DAY, dayOf, stepsIn, timeAfter, todayOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { doorOf } from "./doors"
import { isLeftUndone } from "./faults"
import { isInSuite } from "./intruding"
import { MOUSE, RUBBISH_SCREAMS, type BAT } from "./fears"
import { isFleeing, isInScene, isLoose, isToCome, isUpForMouse } from "./mice"
import { isClosed } from "./openRooms"
import { randomBelow } from "@/src/shared/sim/random"
import {
  isLateForRubbish,
  isUpForRubbish,
  nestIn,
  rubbishIn,
} from "./rubbishMouse"
import { stepMouse } from "./scurrying"
import { shared } from "./shared"
import type { GameState, Guest, Mouse, MouseState } from "./state"
import { roundThings } from "./ways"
import { roomAt, type Place, type Rect, type World, distance } from "./world"
import { walkToGoal, walkTowards } from "./strolling"
import { isSaidBy } from "./speech"

/*
 * A mouse in a guest's room, once in a game. The guest is up unseen behind their door
 * by the time a player passes it, on the way to a room that isn't ready. They burst
 * out screaming, and run about the hallway for as long as it is in there. Players
 * have to chase it out. Then the guest runs from it, back into their room, slams the
 * door, and goes on with their day. If nobody helps, they tremble in the hallway,
 * until everybody goes to bed.
 *
 * The mouse is gone for good once it is out in the street, or as the night ends.
 *
 * On later days one may have come at night for the rubbish in any guest's room: see
 * rubbishMouse.ts. In the morning it goes the same way, but in the end they burst out
 * even if nobody passes, and not at all if the rubbish is gone by then.
 */

type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "players"
  | "guests"
  | "maid"
  | "handyman"
  | "cleaners"
  | "chef"
  | "inspector"
  | "doors"
  | "mice"
  | "fixtures"
  | "litter"
  | "bins"
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "keepsakes"
  | "linen"
  | "numbers"
  | "closedRooms"
  | "kitchen"
  | "lockedIn"
>
type Changed = Pick<GameState, "guests" | "doors" | "mice">

/** What a guest is afraid of: see fears.ts. */
type Fear = typeof MOUSE | typeof BAT

/** A guest who gets up to go to their door, from whatever they do. */
export const called = ({ says: _, busyUntil: __, ...guest }: Guest): Guest => {
  void [_, __]
  const doing = beforeUpset(guest.doing)
  if (isRising(doing)) return { ...guest, doing: { ...doing, then: "toDoor" } }
  const from = isInBed(guest) ? "bed" : isAtDesk(guest) ? "desk" : null
  return {
    ...guest,
    doing: from ? { rises: 0, from, then: "toDoor" } : "toDoor",
  }
}

/** One who was called for nothing. In bed they sleep again if they did before. */
const sentBack = (guest: Guest): Guest => {
  const { doing } = guest
  return {
    ...guest,
    doing: isRising(doing) ? { ...doing, then: "toBed" } : "toBed",
  }
}

/** Where they wait: nearly at their door, for them to be out of it in no time. */
export const behindDoor = (world: World, room: string): Place => {
  const { interiorEntrance: inside, hallwayEntrance } = world.guestRooms[room]
  const doorway = doorOf(world, room)?.doorway
  if (!doorway) return inside
  const { x, y, width, height } = doorway
  const edge = {
    x: Math.min(Math.max(inside.x, x), x + width),
    y: Math.min(Math.max(inside.y, y), y + height),
  }
  const isAcross = hallwayEntrance.x !== inside.x
  return {
    x: isAcross ? Math.round((inside.x + edge.x) / 2) : inside.x,
    y: isAcross ? inside.y : Math.round((inside.y + edge.y) / 2),
  }
}

/** The part of the hallway's floor that they run about on, clear of its walls. */
const hallwayOf = (
  world: World,
  room: string,
  { unitsPerTile }: Config,
): Rect => {
  const { hallwayEntrance: door } = world.guestRooms[room]
  const { floors } = world.rooms[roomAt(world, door)]
  const { x, y, width, height } = floors.find(
    (floor) =>
      door.x >= floor.x &&
      door.x <= floor.x + floor.width &&
      door.y >= floor.y &&
      door.y <= floor.y + floor.height,
  )!
  const edge = Math.min(unitsPerTile, width / 2, height / 2)
  return {
    ...{ x: x + edge, y: y + edge },
    ...{ width: width - 2 * edge, height: height - 2 * edge },
  }
}

const inside = ({ x, y }: Place, area: Rect): Place => ({
  x: Math.round(Math.min(Math.max(x, area.x), area.x + area.width)),
  y: Math.round(Math.min(Math.max(y, area.y), area.y + area.height)),
})

/**
 * Where they run in a panic: to one side of their door and then to the other, and every
 * third time to whoever is there, and past them. As good as by chance, by the step.
 */
const runsTo = (
  world: World,
  { step, players }: Around,
  room: string,
  config: Config,
): Place => {
  const { legSteps, reachTiles } = config.panic
  const { hallwayEntrance: door } = world.guestRooms[room]
  const hallway = roomAt(world, door)
  const leg = Math.floor(step / legSteps)
  const reach = reachTiles * config.unitsPerTile
  const across = randomBelow(leg, reach)
  const area = hallwayOf(world, room, config)
  const down = randomBelow(across.random, area.height + 1)
  const near = players.find(
    ({ away, place }) =>
      !away &&
      roomAt(world, place) === hallway &&
      distance(place, door) <= reach,
  )
  const side = leg % 2 === 0 ? 1 : -1
  const { x } = near && leg % 3 === 0 ? near.place : door
  return inside({ x: x + side * across.value, y: area.y + down.value }, area)
}

/** Where they stand once they have no strength left: beside their door. */
const tremblesAt = (world: World, room: string, config: Config): Place => {
  const { x, y } = world.guestRooms[room].hallwayEntrance
  return inside(
    { x: x + 2 * config.unitsPerTile, y },
    hallwayOf(world, room, config),
  )
}

/**
 * Where they run to get home, or null for right through their door: away from the mouse
 * if it is in the way, for as long as they dare to wait.
 */
const awayFrom = (
  world: World,
  { place }: Guest,
  room: string,
  mouse: Pick<Mouse, "place">,
  config: Config,
): Place | null => {
  const { shyTiles } = config.panic
  const { hallwayEntrance: door } = world.guestRooms[room]
  const shy = shyTiles * config.unitsPerTile
  const [toDoor, toMouse] = [door.x - place.x, mouse.place.x - place.x]
  const isBetween =
    Math.sign(toDoor) === Math.sign(toMouse) &&
    Math.abs(toMouse) <= Math.abs(toDoor)
  const isInTheWay = isBetween || distance(mouse.place, door) < shy
  if (!isInTheWay) return null
  // From a safe way off they wait for it to go.
  if (distance(place, mouse.place) >= 2 * shy) return place
  const side = toMouse > 0 ? -1 : 1
  return inside(
    { x: place.x + side * shy, y: place.y },
    hallwayOf(world, room, config),
  )
}

type Moved = Pick<Around, "doors"> & Readonly<{ guest: Guest }>

/** Runs a step to somewhere in the hallway, round what stands there. */
export const runTo = (
  world: World,
  { doors }: Around,
  guest: Guest,
  to: Place,
  config: Config,
): Moved => {
  const { place } = guest
  if (place.x === to.x && place.y === to.y) return { guest, doors }
  const next = roundThings(world, roomAt(world, place), place, to, config)
  return {
    guest: { ...guest, place: walkTowards(place, next, config).end },
    doors,
  }
}

/** Runs a step on through their door, which they open if it is shut. */
const runThrough = (
  world: World,
  around: Around,
  { through: before, ...guest }: Guest,
  goal: Place,
  /** Whether they shut it behind them, whoever opened it. */
  shut: boolean,
  config: Config,
): Moved => {
  const through = before && { ...before, shut }
  const walked = walkToGoal(
    ...([world, around, { ...guest, through }, goal, config] as const),
  )
  const next = walked.through && { through: { ...walked.through, shut } }
  return {
    guest: { ...guest, ...next, place: walked.place },
    doors: walked.doors,
  }
}

/** What they scream next, by what they did last. */
const nextScream = (
  screams: readonly LineId[],
  last: LineId | undefined,
  step: number,
): LineId => {
  const [first, ...others] = screams
  return last === first ? others[step % others.length] : first
}

/** They scream, once the last scream is over and they have caught their breath. */
const scream = (
  fear: Fear,
  guest: Guest,
  mouse: Pick<Mouse, "nested"> | null,
  step: number,
  config: Config,
): Guest => {
  const { says } = guest
  const { breathSteps } = config.panic
  if (says && !isSaidBy(says, step - breathSteps, config)) return guest
  const screams = mouse?.nested ? RUBBISH_SCREAMS : fear.screams
  const line = nextScream(screams, says?.line, step)
  return { ...guest, says: { line, since: step } }
}

/** One who is in the hallway, or out of their door in a moment, a step further. */
export const stepOut = (
  world: World,
  around: Around,
  guest: Guest,
  room: string,
  config: Config,
): Moved => {
  const { hallwayEntrance: door } = world.guestRooms[room]
  const hallway = roomAt(world, door)
  const isIn = roomAt(world, guest.place) === room
  if (guest.through || isIn) {
    const through = { from: room, to: hallway, shut: false }
    const out = { ...guest, through }
    return runThrough(world, around, out, door, false, config)
  }
  const to =
    guest.doing === "trembles"
      ? tremblesAt(world, room, config)
      : runsTo(world, around, room, config)
  return runTo(world, around, guest, to, config)
}

const fleesOf = ({ doing }: Guest) => (isFleeing(doing) ? doing.flees : 0)

/** One who runs home from the mouse, a step further. */
export const stepHome = (
  world: World,
  around: Around,
  guest: Guest,
  room: string,
  mouse: Pick<Mouse, "place" | "nested"> | null,
  config: Config,
): Moved => {
  const { doing, place, through } = guest
  const { hallwayEntrance: door, interiorEntrance } = world.guestRooms[room]
  const hallway = roomAt(world, door)
  const flees = isFleeing(doing) ? doing.flees + 1 : 0
  const running: Guest = {
    ...guest,
    doing: { flees: Math.min(flees, config.panic.dashSteps) },
  }
  const isInHallway = !through && roomAt(world, place) === hallway
  const isMet = mouse !== null && roomAt(world, mouse.place) === hallway
  const away =
    isInHallway && isMet && flees < config.panic.dashSteps
      ? awayFrom(world, guest, room, mouse, config)
      : null
  if (away) return runTo(world, around, running, away, config)
  // Who is still on their way out turns round in their doorway.
  const entering: Guest = isInHallway
    ? running
    : { ...running, through: { from: hallway, to: room, shut: true } }
  const moved = runThrough(
    ...([world, around, entering, interiorEntrance, true, config] as const),
  )
  // From then on they count how long somebody keeps their door open.
  const isInNow =
    roomAt(world, place) !== room && roomAt(world, moved.guest.place) === room
  return isInNow
    ? { ...moved, guest: { ...moved.guest, doing: { flees: 0 } } }
    : moved
}

/** Whether it is the time of the evening at which they go to bed. */
export const isLate = (
  { trait }: Guest,
  { step, playFrom }: Around,
  config: Config,
): boolean => {
  const now = timeAfter({ step, playFrom }, config)
  const evening = dayOf(now, config) * MINUTES_PER_DAY
  return now >= evening + config.traits[trait].evening
}

/**
 * One whose room has the mouse in it, or had it a moment ago, after another step. The
 * same goes for a bat: see bat.ts.
 */
export const stepScene = (
  fear: Fear,
  world: World,
  around: Around,
  room: string,
  guest: Guest,
  mouse: Pick<Mouse, "place" | "nested"> | null,
  usual: Config,
): Moved => {
  const config = { ...usual, guestSpeed: usual.panic.speed }
  const now = around.step + 1
  const { doing, says } = guest
  if (doing === "calmsDown") {
    if (says && !isSaidBy(says, now, config))
      return { guest, doors: around.doors }
    const { says: _, ...calm } = guest
    void _
    return { guest: { ...calm, doing: "toBed" }, doors: around.doors }
  }
  const isBedtime =
    isNight(around) || (fear.bedtimeEndsIt && isLate(guest, around, config))
  if (mouse && isInSuite(world, room, mouse.place) && !isBedtime) {
    const { steps: before = 0 } = fear.keptOf(guest)
    const steps = Math.min(before + 1, fear.mostSteps(config))
    const isSpent = steps >= stepsIn(fear.rulesOf(config).lasts, config)
    const out: Guest = {
      ...fear.keep(guest, { steps }),
      doing: isSpent ? "trembles" : "panics",
    }
    return stepOut(
      ...([
        world,
        around,
        scream(fear, out, mouse, now, config),
        room,
        config,
      ] as const),
    )
  }
  const isFirst = typeof doing !== "object"
  const { steps = 0, outAt = now } = fear.keptOf(guest)
  const helped = isBedtime ? guest : fear.keep(guest, { steps, outAt })
  const { guest: moved, doors } = stepHome(
    ...([world, around, helped, room, mouse, config] as const),
  )
  const isShut = !moved.through && !doors[doorOf(world, room)?.id ?? ""]
  const isKeptOpen = fleesOf(moved) >= config.panic.dashSteps
  const isHome = roomAt(world, moved.place) === room && (isShut || isKeptOpen)
  if (isHome) {
    const { through: _, ...there } = moved
    void _
    if (isBedtime) {
      const { says: __, ...tired } = there
      void __
      return { guest: { ...tired, doing: "toBed" }, doors }
    }
    const line = fear.isOverAtOnce(moved, config) ? fear.overAtOnce : fear.over
    return {
      guest: { ...there, doing: "calmsDown", says: { line, since: now } },
      doors,
    }
  }
  const isMet = mouse !== null && isFirst && !isBedtime
  return isMet
    ? { guest: { ...moved, says: { line: fear.comes, since: now } }, doors }
    : { guest: scream(fear, moved, mouse, now, config), doors }
}

/** Worked out once for each world, as it never changes, by the room. */
const upstairsOf = new WeakMap<World, Map<string, readonly string[]>>()

/** The hallway outside a room, and all that players come out of into it. */
const roomsUpstairs = (world: World, room: string): readonly string[] => {
  const known = upstairsOf.get(world) ?? new Map<string, readonly string[]>()
  upstairsOf.set(world, known)
  const found = known.get(room) ?? findUpstairs(world, room)
  known.set(room, found)
  return found
}

const findUpstairs = (world: World, room: string): readonly string[] => {
  const hallway = roomAt(world, world.guestRooms[room].hallwayEntrance)
  const beside = (from: string) =>
    world.rooms[from].doors.map(({ to }) => to.room)
  const downstairs = roomAt(world, world.desk)
  const near = beside(hallway).filter((each) => each !== downstairs)
  return [hallway, ...near, ...near.flatMap(beside)]
}

/** Whether somebody is up there, and may pass the door before long. */
const isUpstairs = (world: World, { players }: Around, room: string) => {
  const upstairs = roomsUpstairs(world, room)
  return players.some(
    ({ away, inBed, place }) =>
      !away && inBed === undefined && upstairs.includes(roomAt(world, place)),
  )
}

/** Whether a player is right in front of a room's door, or passes it. */
const isPassed = (
  world: World,
  { players }: Around,
  room: string,
  { panic: { passTiles }, unitsPerTile }: Config,
) => {
  const { hallwayEntrance: door } = world.guestRooms[room]
  const hallway = roomAt(world, door)
  return players.some(
    ({ away, place }) =>
      !away &&
      roomAt(world, place) === hallway &&
      Math.abs(place.x - door.x) <= passTiles * unitsPerTile,
  )
}

type Begun = Moved & Readonly<{ mouse: MouseState }>

/** Whether the guest is to be up behind their door by now, for somebody to pass it. */
const isToBeUp = (
  world: World,
  around: Around,
  room: string,
  now: number,
  config: Config,
): boolean => {
  if (around.mice[room] === "nesting")
    return (
      isLateForRubbish(now, config) ||
      (isUpForRubbish(now, config) && isUpstairs(world, around, room))
    )
  const before = world.guestRooms[room].mouse?.before
  return (
    before !== undefined &&
    isUpstairs(world, around, room) &&
    // Nobody can make up a closed one, and the guest isn't to wait for ever.
    (isClosed(world, around, before) ||
      isLeftUndone(world, around, before, dayOf(now, config)))
  )
}

/** One room and its guest after a step in which the mouse isn't there yet, or not seen. */
const beforeMouse = (
  world: World,
  around: Around,
  room: string,
  guest: Guest,
  usual: Config,
): Begun => {
  const { step, playFrom, doors } = around
  const now = timeAfter({ step, playFrom }, usual)
  const isNesting = around.mice[room] === "nesting"
  // With nothing left for it there, it has gone as it came.
  const isGone = isNesting && rubbishIn(world, around, room, usual) === 0
  const isDue = !isGone && isToBeUp(world, around, room, now, usual)
  const mouseBefore = isGone ? "gone" : around.mice[room]
  const same = { guest, doors, mouse: mouseBefore }
  if (!isUpForMouse(guest.doing))
    return isDue ? { ...same, guest: called(guest) } : same
  if (!isDue) return { ...same, guest: sentBack(guest) }
  if (isRising(guest.doing)) return same
  const config = { ...usual, guestSpeed: usual.panic.speed }
  const spot = behindDoor(world, room)
  const { x, y } = guest.place
  if (x !== spot.x || y !== spot.y)
    return { ...same, ...runTo(world, around, guest, spot, config) }
  const isAlone = isNesting && isLateForRubbish(now, usual)
  if (!isAlone && !isPassed(world, around, room, config)) return same
  const mouse: Mouse = {
    ...(isNesting
      ? { place: nestIn(world, room, config), nested: true }
      : { place: world.guestRooms[room].guestDestination }),
    // As good as by chance, as nobody passes at a set step
    random: randomBelow(step, 2 ** 31).random,
    sits: 1,
  }
  const says = { line: MOUSE.screams[0], since: step + 1 }
  const door = doorOf(world, room)
  const open = door ? { ...doors, [door.id]: true } : doors
  const bursts: Guest = { ...guest, doing: "panics", says, mouseSteps: 0 }
  const out = stepOut(
    ...([world, { ...around, doors: open }, bursts, room, config] as const),
  )
  return { ...out, mouse }
}

/** The mouse after a step: it is gone for good as the day ends, or down the street. */
const afterStep = (
  world: World,
  around: Around,
  mouse: Mouse,
  config: Config,
): Mouse | null => {
  const { step, playFrom } = around
  const isSameDay =
    todayOf(around, config) === todayOf({ step: step + 1, playFrom }, config)
  return isSameDay ? stepMouse(world, around, mouse, config) : null
}

/**
 * The mice after a step, with the guests whose rooms they were in, of whom the first who
 * stays there minds, and the doors that those use. It goes by where players have
 * walked to.
 */
export const stepMice = (
  world: World,
  around: Around,
  config: Config,
): Changed =>
  Object.keys(around.mice).reduce<Around>((now, room) => {
    const guest = now.guests.find(
      // Percy is up for a mouse of his own: see trevor.ts.
      (each) => each.plan === "stay" && each.room === room && !isPercy(each),
    )
    const withGuest = (changed: Guest) =>
      shared(
        now.guests,
        now.guests.map((each) => (each === guest ? changed : each)),
      )
    const state = now.mice[room]
    if (state === "nesting" && !guest)
      return { ...now, mice: { ...now.mice, [room]: "gone" as const } }
    if (isToCome(state)) {
      if (!guest) return now
      const begun = beforeMouse(world, now, room, guest, config)
      const { mouse, doors } = begun
      const mice = mouse === state ? now.mice : { ...now.mice, [room]: mouse }
      const guests = withGuest(begun.guest)
      return mice === now.mice && doors === now.doors && guests === now.guests
        ? now
        : { ...now, mice, doors, guests }
    }
    const mouse = isLoose(state) ? afterStep(world, now, state, config) : null
    const mice =
      (mouse ?? "gone") === state
        ? now.mice
        : { ...now.mice, [room]: mouse ?? ("gone" as const) }
    // One with a bat in their room is seen to by bat.ts.
    if (!guest || guest.bat || !isInScene(guest.doing))
      return mice === now.mice ? now : { ...now, mice }
    const { guest: changed, doors } = stepScene(
      ...([MOUSE, world, now, room, guest, mouse, config] as const),
    )
    return { ...now, mice, doors, guests: withGuest(changed) }
  }, around)
