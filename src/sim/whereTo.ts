import { bedOf, isInBed } from "./beds"
import { isToBeMended } from "./blackout"
import { generatorIn, isOutOfFuel } from "./power"
import { goesTo } from "./bringing"
import { hasCart, onCart } from "./cart"
import { roomsForBucket } from "./bucketTaps"
import type { Config } from "./config"
import {
  cookedOn,
  isAnyOn,
  isClean,
  isVessel,
  placeOfVessel,
  type KitchenPiece,
} from "./cooking"
import { doorTowards, roomsInView } from "./doors"
import { canAct } from "./interaction"
import {
  allCarriedBy,
  placesFor,
  thingOf,
  type PlaceTap,
  type TidiedInto,
} from "./litter"
import { BOX } from "./boxOnDesk"
import { givenAway, storyThingOf } from "./keepsakes"
import { CHILD, childAt } from "./mothersBox"
import { hasWantedShoe, OWNER, ownerAt } from "./shoe"
import { isOrderOn, waitingIn } from "./serving"
import type { Course, GameState, Player, Tray, Want } from "./state"
import { hasCup } from "./cups"
import { strayOf, type Walker } from "./sleepwalking"
import { isRunning, type Machine, type Shelf } from "./laundry"
import { heldOf } from "./loose"
import { strippedIn } from "./linen"
import { keysCarriedBy } from "./keys"
import { hasItsNumber } from "./numbers"
import { isClosed } from "./openRooms"
import { oldKeyOf } from "./oldKeys"
import { isRailBare } from "./towels"
import { closetOf } from "./washer"
import { wantingIn } from "./wishes"
import { COURSES, coursesOf } from "./recipes"
import { roomAt, type World } from "./world"

/*
 * Where what a player has in hand goes, for them to see. It goes by the same rules
 * as a tap beside each place does: see interaction.ts. With empty hands they are shown
 * to the fuse box while the power is out, or to the generator if that is dry, and with the key of a room to its door while the
 * number is off that, to the spare bed while one is broken, and what
 * to do about who walks in their sleep, or to what a guest wants back.
 */

/**
 * Something that what is in hand goes into or onto: a bed by its id, who wants a
 * towel by theirs, and all else by its room, which has one at most.
 */
export type Goal = Readonly<{
  kind:
    | ("bed" | "guest" | "bin" | "can" | "dumpster" | "rail" | "fuses" | "desk")
    | Machine
    | Shelf
    | KitchenPiece
    | TidiedInto
  id: string
}>

export type WhereTo = Readonly<{
  /** Those in view. */
  goals: readonly Goal[]
  /** The id of the door towards the nearest, if none is in the room one is in. */
  door: string | null
}>

const goalOf = (tap: PlaceTap, room: string): Goal[] => {
  switch (tap.kind) {
    case "putBack":
      return [{ kind: "bed", id: tap.bed }]
    case "hangBack":
      return [{ kind: "rail", id: room }]
    case "tidyAway":
      return [{ kind: tap.into, id: room }]
    case "throwAway":
      return [{ kind: "bin", id: room }]
    case "putInCan":
      return [{ kind: "can", id: room }]
    case "dump":
      return [{ kind: "dumpster", id: room }]
    // Players are to know themselves where that is.
    case "setOnDesk":
      return [{ kind: "desk", id: room }]
    case "hangNumber":
    case "canFull":
    case "bigBinFull":
    case "binFull":
      return []
  }
}

/** Who wants something brought to a room, and the bed there. */
const wantedIn = (
  world: World,
  state: GameState,
  room: string,
  what: Want,
): Goal[] => {
  const { up, bed } = wantingIn(world, state, room, what)
  return [
    ...(bed ? [{ kind: "bed", id: bed.id } as const] : []),
    // Who is in bed is handed it over that.
    ...up
      .filter((guest) => !isInBed(guest))
      .map(({ id }) => ({ kind: "guest", id }) as const),
  ]
}

/** Where in a room sheets or towels go that aren't clean: a machine that is free. */
const machineFor = (
  world: World,
  state: GameState,
  is: "used" | "wet",
  room: string,
  config: Config,
): Goal[] => {
  const machine = is === "used" ? "washer" : "dryer"
  return isRunning(state, machine, config) ? [] : pieceIn(world, room, machine)
}

const pieceIn = (
  { rooms }: World,
  room: string,
  kind: Machine | Shelf | KitchenPiece,
): Goal[] =>
  rooms[room].furniture.some((piece) => piece.kind === kind)
    ? [{ kind, id: room }]
    : []

/** Who waits for what is on a tray in a room, or the bed that they are in. */
const eatersIn = (
  world: World,
  state: GameState,
  tray: Tray,
  room: string,
): Goal[] => {
  const waiting = waitingIn(world, state, room).filter(({ breakfast }) =>
    isOrderOn(breakfast, tray),
  )
  const bed = waiting.some(isInBed) ? bedOf(world, room) : undefined
  return [
    ...(bed ? [{ kind: "bed", id: bed.id } as const] : []),
    ...waiting
      .filter((guest) => !isInBed(guest))
      .map(({ id }) => ({ kind: "guest", id }) as const),
  ]
}

/** All that is missing on a tray for somebody who waits for what is on it as a part of more. */
const missingOn = ({ guests }: GameState, tray: Tray): readonly Course[] => {
  const on = COURSES.filter((course) => tray[course] !== undefined)
  const those = guests.flatMap(({ breakfast }) => {
    const what = breakfast ? coursesOf(breakfast.what) : []
    return on.every((course) => what.includes(course)) ? what : []
  })
  return COURSES.filter(
    (course) => those.includes(course) && !on.includes(course),
  )
}

/**
 * Where in the kitchen a tray goes that nobody can be handed now: one that is clean to what
 * is ready, or else back on its shelf. One with a part of a breakfast on it goes where the
 * rest is made. All others go into the sink.
 */
const inKitchen = (
  world: World,
  state: GameState,
  tray: Tray,
  room: string,
  config: Config,
): Goal[] => {
  if (room !== world.kitchen) return []
  const lacks = COURSES.filter((course) => !tray[course])
  const to = (courses: readonly Course[]) =>
    courses.flatMap((course) =>
      pieceIn(world, room, config.recipes[course].madeOn),
    )
  if (isClean(tray)) {
    const ready = to(
      lacks.filter((course) => {
        const how = cookedOn(state, course, config)
        return how === "good" || how === "burnt"
      }),
    )
    return ready.length > 0 ? ready : pieceIn(world, room, "trays")
  }
  const missing = tray.used ? [] : missingOn(state, tray)
  return missing.length > 0 ? to(missing) : pieceIn(world, room, "sink")
}

/**
 * Where something in hand goes in each room. Clean sheets, a clean towel and a coffee go
 * to who or what lacks them anywhere, and only else back. So does a tray to who waits for
 * what is on it. The pan goes to the trash can with eggs in it, and else on the cooker.
 */
const goalsFor = (
  world: World,
  state: GameState,
  player: Player,
  id: string,
  config: Config,
): ((room: string) => Goal[]) => {
  const orBack = (
    wanted: (room: string) => Goal[],
    back: (room: string) => Goal[],
  ) =>
    roomsToGoTo(world, state).some((room) => wanted(room).length > 0)
      ? wanted
      : back
  if (storyThingOf(id))
    return (room) =>
      storyThingOf(id) === "casserole" ? pieceIn(world, room, "linens") : []
  if (Object.hasOwn(state.keepsakes, id) && id !== BOX)
    return (room) => toGiver(world, state, room)
  if (Object.hasOwn(state.linen, id)) {
    const { is } = state.linen[id]
    if (is !== "clean")
      return (room) => machineFor(world, state, is, room, config)
    return orBack(
      (room) => [
        ...wantedIn(world, state, room, "sheets"),
        ...strippedIn(world, state, room).map(
          ({ id }) => ({ kind: "bed", id }) as const,
        ),
      ],
      (room) => pieceIn(world, room, "linens"),
    )
  }
  if (Object.hasOwn(state.towels, id)) {
    const { is } = state.towels[id]
    if (is !== "clean")
      return (room) => machineFor(world, state, is, room, config)
    return orBack(
      (room) => [
        ...wantedIn(world, state, room, "towel"),
        ...(isRailBare(world, state, room)
          ? [{ kind: "rail", id: room } as const]
          : []),
      ],
      (room) => pieceIn(world, room, "towels"),
    )
  }
  if (Object.hasOwn(state.trays, id)) {
    const tray = state.trays[id]
    if (isVessel(id)) {
      const at = isAnyOn(tray) ? "trash" : placeOfVessel(id, config)
      return (room) => pieceIn(world, room, at)
    }
    return orBack(
      (room) => eatersIn(world, state, tray, room),
      (room) => inKitchen(world, state, tray, room, config),
    )
  }
  const placed = (room: string) =>
    placesFor(world, state, id, room, config).flatMap(({ tap }) =>
      goalOf(tap, room),
    )
  return hasCup(state, player.id)
    ? orBack((room) => wantedIn(world, state, room, "coffee"), placed)
    : placed
}

/** Who gave something away and wants it back now, if they are in a room. */
const toGiver = (
  world: World,
  { priscilla, guests }: GameState,
  room: string,
): Goal[] => {
  const her = guests.find(({ id }) => id === priscilla?.guest)
  return priscilla?.wants && her && roomAt(world, her.place) === room
    ? [{ kind: "guest", id: her.id }]
    : []
}

/** Where there is more of that, for who has nothing in hand. */
const toKeepsakes = (
  world: World,
  { priscilla, keepsakes }: GameState,
  here: string,
): WhereTo => {
  if (!priscilla?.wants) return NOWHERE
  const rooms = Object.values(givenAway(keepsakes)).flatMap((thing) =>
    thing.kind === "floor" ? [roomAt(world, thing)] : [],
  )
  const isHere = rooms.length === 0 || rooms.includes(here)
  return isHere ? NOWHERE : { goals: [], door: doorTowards(world, here, rooms) }
}

/** The rooms that anything can be brought to. */
const roomsToGoTo = (world: World, state: GameState) =>
  Object.keys(world.rooms).filter((room) => !isClosed(world, state, room))

const NOWHERE: WhereTo = { goals: [], door: null }

/** Where the fuse box is, for who is to see to it. */
const toFuseBox = (world: World, state: GameState, here: string): WhereTo => {
  const { fuseBox } = world
  if (!fuseBox) return NOWHERE
  const { x, y, width, height } = fuseBox
  const room = roomAt(world, { x: x + width / 2, y: y + height })
  const isInView = roomsInView(world, state.doors, here).includes(room)
  return {
    goals: isInView ? [{ kind: "fuses", id: room }] : [],
    door: doorTowards(world, here, [room]),
  }
}

/** Where the generator is, for who is to fill it. */
const toGenerator = (world: World, here: string): WhereTo => {
  const room = generatorIn(world)?.room
  if (room === undefined || room === here) return NOWHERE
  return { goals: [], door: doorTowards(world, here, [room]) }
}

/** Where the front desk is, for who has eggs to leave at it. */
const toDesk = (world: World, state: GameState, here: string): WhereTo => {
  const room = roomAt(world, world.desk)
  const isInView = roomsInView(world, state.doors, here).includes(room)
  return {
    goals: isInView ? [{ kind: "desk", id: room }] : [],
    door: here === room ? null : doorTowards(world, here, [room]),
  }
}

/** The way to the door that is locked with a guest behind it, for who has an old key. */
const toLock = (
  world: World,
  state: GameState,
  { id }: Player,
  here: string,
): WhereTo | null => {
  const { lockedIn, guests } = state
  if (!lockedIn || oldKeyOf(state, id) === undefined) return null
  const room = guests.find((guest) => guest.id === lockedIn.guest)?.room
  if (!room) return null
  const door = here === room ? lockedIn.door : doorTowards(world, here, [room])
  return { goals: [], door }
}

/**
 * The door that a key in hand fits, or the one towards it, while the number is off that:
 * it is how to find out where a number goes. Else nobody is told what a key is for.
 */
const toDoorOfKey = (
  world: World,
  state: GameState,
  { id }: Player,
  here: string,
): WhereTo => {
  const room = keysCarriedBy(state.keys, id).find(
    (each) => !hasItsNumber(state, each),
  )
  return room === undefined
    ? NOWHERE
    : { goals: [], door: doorTowards(world, here, [room]) }
}

/** Where the washer belongs, for who has it by its cord: see walkingWasher.ts. */
const toCloset = (world: World, state: GameState, here: string): WhereTo => {
  const closet = closetOf(world)
  if (closet === undefined) return NOWHERE
  const isInView = roomsInView(world, state.doors, here).includes(closet)
  return {
    goals: isInView ? pieceIn(world, closet, "washer") : [],
    door: closet === here ? null : doorTowards(world, here, [closet]),
  }
}

/** Who sits in the circle of a séance, for who has the teeth to show them. */
const toCircle = (world: World, state: GameState, here: string): WhereTo => {
  const lobby = roomAt(world, world.desk)
  const isInView = roomsInView(world, state.doors, here).includes(lobby)
  const goals = state.guests
    .filter(
      ({ id, plan }) =>
        plan === "sit" &&
        state.seance?.circle.some(({ guest }) => guest === id),
    )
    .map(({ id }) => ({ kind: "guest", id }) as const)
  return {
    goals: isInView ? goals : [],
    door: here === lobby ? null : doorTowards(world, here, [lobby]),
  }
}

/**
 * The way to who is about in their sleep, and in the hallway the door of their own room,
 * for who is to lead them there.
 */
const toWalker = (
  world: World,
  { room, place }: Walker,
  here: string,
): WhereTo => {
  const hallway = roomAt(world, world.guestRooms[room].hallwayEntrance)
  if (here === hallway)
    return { goals: [], door: doorTowards(world, here, [room]) }
  const there = roomAt(world, place)
  // Whoever is in there with them has to lead them out first.
  const to = here === there ? hallway : there
  return { goals: [], door: doorTowards(world, here, [to]) }
}

/**
 * Where the spare bed is, for who is to fetch it, or the broken one, for who has hold of
 * that: null if neither is anything to them.
 */
const forBrokenBed = (
  world: World,
  { brokenBed, doors }: GameState,
  { id }: Player,
  here: string,
): WhereTo | null => {
  if (!brokenBed || brokenBed.takes) return null
  const { heldBy, room, spare } = brokenBed
  if (!heldBy.includes(id))
    return { goals: [], door: doorTowards(world, here, [roomAt(world, spare)]) }
  const bed = bedOf(world, room)
  const isInView = roomsInView(world, doors, here).includes(room)
  return {
    goals: bed && isInView ? [{ kind: "bed", id: bed.id }] : [],
    door: doorTowards(world, here, [room]),
  }
}

/** The way out to whose shoe it is, who is there or still to come: see shoe.ts. */
const toOwner = (
  world: World,
  state: GameState,
  here: string,
  config: Config,
): WhereTo => {
  if (!world.wayOut) return NOWHERE
  const street = roomAt(world, world.wayOut)
  const isInView = roomsInView(world, state.doors, here).includes(street)
  const isThere = ownerAt(world, state, config) !== null
  return {
    goals: isInView && isThere ? [{ kind: "guest", id: OWNER }] : [],
    door: here === street ? null : doorTowards(world, here, [street]),
  }
}

/** The way to whose mother is in the box, once they are there for it: see mothersBox.ts. */
const toChild = (world: World, state: GameState, here: string): WhereTo => {
  const lobby = roomAt(world, world.desk)
  const isInView = roomsInView(world, state.doors, here).includes(lobby)
  return {
    goals: isInView ? [{ kind: "guest", id: CHILD }] : [],
    door: here === lobby ? null : doorTowards(world, here, [lobby]),
  }
}

/** Where what this player has in hand goes, or what they are to see to without. */
export const whereItGoes = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): WhereTo => {
  const all = allCarriedBy(state, player.id)
  if (!canAct(state, player)) return NOWHERE
  const here = roomAt(world, player.place)
  if (state.walker?.by === player.id) return toCloset(world, state, here)
  const isPushing = hasCart(state, player.id)
  const luggage = isPushing ? onCart(state) : all
  const homes = luggage.flatMap((id) => goesTo(world, state, id) ?? [])
  // Anywhere in there will do.
  if (homes.length > 0 || isPushing)
    return { goals: [], door: doorTowards(world, here, homes) }
  if (state.seance?.teeth.by === player.id) return toCircle(world, state, here)
  if (all.length === 0) {
    if (isToBeMended(state, config) || state.seance?.loose)
      return isOutOfFuel(state)
        ? toGenerator(world, here)
        : toFuseBox(world, state, here)
    if (player.eggs) return toDesk(world, state, here)
    const forBed = forBrokenBed(world, state, player, here)
    if (forBed) return forBed
    const stray = strayOf(state)
    if (stray) return toWalker(world, stray, here)
    const ofKey = toDoorOfKey(world, state, player, here)
    return ofKey === NOWHERE ? toKeepsakes(world, state, here) : ofKey
  }
  const lock = toLock(world, state, player, here)
  if (lock) return lock
  // Of a number, players are to find out themselves where it goes.
  if (all.every((id) => Object.hasOwn(state.numbers, id)))
    return toDoorOfKey(world, state, player, here)
  const [bucket] = heldOf(state.buckets, player.id) ?? []
  // It is seen where it drips, and only the way there isn't.
  if (bucket !== undefined) {
    const there = roomsForBucket(world, state, bucket, config)
    const isHere = there.includes(here)
    return {
      goals: [],
      door: isHere ? null : doorTowards(world, here, there),
    }
  }
  if (hasWantedShoe(state, player)) return toOwner(world, state, here, config)
  if (all.includes(BOX) && childAt(world, state, config)?.does === "waits")
    return toChild(world, state, here)
  const rooms = roomsToGoTo(world, state)
  const each = all.map((id) => goalsFor(world, state, player, id, config))
  // Several things may go in one machine, or in one bin.
  const goalsIn = (room: string) =>
    each
      .flatMap((goals) => goals(room))
      .filter(
        ({ kind, id }, i, those) =>
          those.findIndex((goal) => goal.kind === kind && goal.id === id) === i,
      )
  const goals = roomsInView(world, state.doors, here).flatMap(goalsIn)
  const there = rooms.filter((room) => goalsIn(room).length > 0)
  if (there.includes(here)) return { goals, door: null }
  const those = all.map((id, i) => ({
    own: Object.hasOwn(state.litter, id) ? thingOf(world, id).room : null,
    rooms: rooms.filter((room) => each[i](room).length > 0),
  }))
  // First to the room that anything of it is from
  const first = those.flatMap(({ own, rooms }) =>
    own !== null && rooms.includes(own) ? [own] : [],
  )
  if (first.length > 0) return { goals, door: doorTowards(world, here, first) }
  // Any bin will do, but nobody is sent into another room where a guest stays for that.
  const isFree = (room: string) =>
    !state.guests.some((guest) => guest.room === room)
  const best = those.flatMap(({ own, rooms }) =>
    own === null ? rooms : rooms.filter(isFree),
  )
  return { goals, door: doorTowards(world, here, best) }
}
