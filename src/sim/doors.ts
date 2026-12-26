import { isCellarOpen } from "./cellar"
import type { Config } from "./config"
import { isBarOpen } from "./bar"
import { isKitchenOpen, type WhenBought } from "./kitchen"
import { isPassageOpen } from "./passage"
import { isNear, nearest } from "./reach"
import { staffIn } from "./staff"
import { hasStairs, passageOnStairs } from "./stairs"
import type { GameState } from "./state"
import {
  findRoom,
  type Stairs,
  isOverlapping,
  placeOf,
  roomAt,
  type InnDoor,
  type Place,
  type World,
} from "./world"

/** What tells whether a door can be used. */
type Doors = Pick<
  GameState,
  | ("doors" | "players" | "guests" | "maid")
  | ("handyman" | "valuer" | "inspector")
  | ("walker" | "closedRooms" | "kitchen" | "bar" | "step" | "playFrom")
  | "lockedIn"
> &
  Partial<Pick<GameState, "brokenBed">>

/** What a press on a door does: open it, or close it. */
export type DoorTap = Readonly<{
  kind: "door"
  door: string
  opens: boolean
  /** It closes a door that is out of ordinary reach. */
  isFar?: true
}>

/** All doors of an inn as nobody has touched them: shut, but for arches. */
export const untouchedDoors = ({
  rooms,
}: Pick<World, "rooms">): GameState["doors"] =>
  Object.fromEntries(
    Object.values(rooms).flatMap(({ doors }) =>
      doors.map(({ id, isArch = false }) => [id, isArch]),
    ),
  )

/** Whether the body of somebody at a place is in a doorway, or touches it. */
export const isTouching = (
  { doorway }: InnDoor,
  { x, y }: Place,
  { playerHalfSize }: Config,
): boolean => {
  const half = playerHalfSize + 1
  return (
    doorway !== undefined &&
    isOverlapping(
      { x: x - half, y: y - half, width: 2 * half, height: 2 * half },
      doorway,
    )
  )
}

/**
 * Whether anyone's body is in the doorway: then the door can't be closed. Touching it
 * counts, as it does for walls: they couldn't walk away from the closed door. So do
 * the washer, where that walks about, and the spare bed.
 */
export const isInDoorway = (
  door: InnDoor,
  {
    players,
    guests,
    maid,
    handyman,
    cleaners,
    chef,
    valuer,
    inspector,
    walker,
    brokenBed,
    bar,
  }: Pick<
    GameState,
    | "players"
    | "guests"
    | "maid"
    | "handyman"
    | "cleaners"
    | "chef"
    | "valuer"
    | "inspector"
    | "walker"
  > &
    Partial<Pick<GameState, "brokenBed" | "bar">>,
  config: Config,
) =>
  [
    ...[...players, ...guests, ...(bar?.town?.people ?? [])],
    ...[
      ...staffIn({ maid, handyman, cleaners, chef }),
      valuer?.here,
      inspector,
      walker,
    ],
    ...(brokenBed && !brokenBed.takes ? [{ place: brokenBed.spare }] : []),
  ].some((each) => each && isTouching(door, each.place, config))

/**
 * Whether a door doesn't open, as it leads into a closed guest room, or the kitchen, the
 * bar, the passage or the cellar while that is shut.
 */
export const isBoardedUp = (
  world: World,
  state: Pick<GameState, "closedRooms"> & WhenBought,
  door: string,
  config: Config,
): boolean =>
  state.closedRooms.some((room) => doorOf(world, room)?.id === door) ||
  (kitchenDoorOf(world)?.id === door && !isKitchenOpen(state, config)) ||
  (barDoorOf(world)?.id === door && !isBarOpen(state, config)) ||
  (passageDoorOf(world)?.id === door && !isPassageOpen(state, config)) ||
  (cellarDoorOf(world)?.id === door && !isCellarOpen(state, config))

/** Whether nobody can open a door: it is boarded up, or locked with a guest behind it. */
export const isBarred = (
  world: World,
  state: Pick<GameState, "closedRooms" | "lockedIn"> & WhenBought,
  door: string,
  config: Config,
): boolean =>
  state.lockedIn?.door === door || isBoardedUp(world, state, door, config)

/** What a press on a door would do, or null if nothing: nobody is shut in one. */
export const doorTapOf = (
  world: World,
  door: InnDoor,
  state: Doors,
  config: Config,
): DoorTap | null => {
  if (door.isArch || isBarred(world, state, door.id, config)) return null
  const isOpen = state.doors[door.id] ?? false
  if (isOpen && isInDoorway(door, state, config)) return null
  return { kind: "door", door: door.id, opens: !isOpen }
}

/**
 * What a press does with no door in ordinary reach: close the nearest open one of
 * the room, or nothing while anyone is in that, so that no other is closed for it.
 */
export const farCloseTapOf = (
  world: World,
  state: Doors,
  place: Place,
  config: Config,
): DoorTap | null => {
  const open = world.rooms[roomAt(world, place)].doors.filter(
    (door) =>
      state.doors[door.id] &&
      !door.isArch &&
      isNear(place, door, config.closeReach),
  )
  const door = nearest(place, open)
  const tap = door && doorTapOf(world, door, state, config)
  return tap ? { ...tap, isFar: true } : null
}

/**
 * The doors after a press on one, from where everyone is after the step. A
 * press to close it does nothing if someone has stepped into it meanwhile.
 */
export const pressDoor = (
  world: World,
  state: Pick<
    GameState,
    | "doors"
    | "players"
    | "guests"
    | "maid"
    | "handyman"
    | "valuer"
    | "inspector"
  > &
    Partial<Pick<GameState, "brokenBed" | "bar">>,
  { door, opens }: DoorTap,
  config: Config,
): GameState["doors"] => {
  const inn = Object.values(world.rooms).flatMap(({ doors }) => doors)
  const shut = inn.find(({ id }) => id === door)!
  if (!opens && isInDoorway(shut, state, config)) return state.doors
  return state.doors[door] === opens
    ? state.doors
    : { ...state.doors, [door]: opens }
}

/** Worked out once for the rooms of each inn, as they never change. */
const doorsOut = new WeakMap<
  World["rooms"],
  Readonly<{
    guestRooms: World["guestRooms"]
    byRoom: Map<string, InnDoor | undefined>
  }>
>()

/** The door by which a guest room is entered from the hallway. */
export const doorOf = (
  { rooms, guestRooms }: Pick<World, "rooms" | "guestRooms">,
  room: string,
): InnDoor | undefined => {
  let known = doorsOut.get(rooms)
  if (known?.guestRooms !== guestRooms) {
    known = { guestRooms, byRoom: new Map() }
    doorsOut.set(rooms, known)
  }
  const { byRoom } = known
  if (!byRoom.has(room)) {
    const outside = roomAt({ rooms }, guestRooms[room].hallwayEntrance)
    const door = rooms[room].doors.find(({ to }) => to.room === outside)
    byRoom.set(room, door)
  }
  return byRoom.get(room)
}

/** The door by which the kitchen is entered, if there is one. */
export const kitchenDoorOf = ({
  rooms,
  kitchen,
}: Pick<World, "rooms" | "kitchen">): InnDoor | undefined =>
  kitchen === undefined ? undefined : rooms[kitchen].doors[0]

/** The door by which the bar is entered, if there is one. */
export const barDoorOf = ({
  rooms,
  bar,
}: Pick<World, "rooms" | "bar">): InnDoor | undefined =>
  bar === undefined ? undefined : rooms[bar].doors[0]

/** The door between the passage and the room of the desk, if there is one. */
export const passageDoorOf = ({
  rooms,
  passage,
}: Pick<World, "rooms" | "passage">): InnDoor | undefined =>
  passage === undefined ? undefined : rooms[passage].doors[0]

/** The door by which the cellar is entered, if there is one. */
export const cellarDoorOf = ({
  rooms,
  cellar,
}: Pick<World, "rooms" | "cellar">): InnDoor | undefined =>
  cellar === undefined ? undefined : rooms[cellar].doors[0]

/** A way from one room to the next: where to walk, and where that leads. */
export type Passage = Readonly<{
  at: Place
  beyond: Place
  /** It is on stairs: `beyond` is right after it, however far off on the map. */
  isNextStep?: true
}>

/**
 * The doors and stairs out of a room, each with the spot in front of it, which is where
 * the door on its other side leads back to. One with no way back is left out.
 */
const passagesFrom = (
  { rooms }: World,
  room: string,
): (Passage & Readonly<{ door: string; room: string }>)[] => [
  ...rooms[room].doors.flatMap(({ id, to }) => {
    const back = rooms[to.room].doors.find((door) => door.to.room === room)
    return back
      ? [
          {
            ...{ at: placeOf(rooms, back.to), beyond: placeOf(rooms, to) },
            ...{ door: id, room: to.room },
          },
        ]
      : []
  }),
  ...(rooms[room].stairs ?? []).map((stairs) => ({
    ...{ ...passageOnStairs(stairs), door: stairs.id, room: stairs.to },
  })),
]

/**
 * The way out of one room that is the first on the way to the nearest of these,
 * through as few doors as that takes. Of two as short, the one listed first. There
 * is none if no way leads there.
 */
const firstTowards = (world: World, from: string, to: readonly string[]) => {
  const seen = new Set([from])
  const firsts = passagesFrom(world, from).map((first) => ({
    ...{ first, room: first.room },
  }))
  // It grows as it is read, the nearest rooms first.
  for (const { first, room } of firsts) {
    if (seen.has(room)) continue
    if (to.includes(room)) return first
    seen.add(room)
    for (const next of passagesFrom(world, room)) {
      firsts.push({ first, room: next.room })
    }
  }
  return undefined
}

type Known = Map<string, ReturnType<typeof firstTowards> | null>
/** What was found before in each inn, as all who walk ask for it in every step. */
const found = new WeakMap<World["rooms"], Known>()

const firstTo = (world: World, from: string, to: string) => {
  const known: Known = found.get(world.rooms) ?? new Map()
  found.set(world.rooms, known)
  const key = `${from} ${to}`
  const before = known.get(key)
  if (before !== undefined) return before
  const first = firstTowards(world, from, [to]) ?? null
  known.set(key, first)
  return first
}

/** The same as a place to walk to, or none if they are the same room. */
export const passageTowards = (
  world: World,
  from: string,
  to: string,
): Passage | undefined => {
  const first = firstTo(world, from, to)
  if (!first) return undefined
  const { at, beyond, isNextStep } = first
  return { at, beyond, ...(isNextStep && { isNextStep }) }
}

/** The stairs on the way from one place to another, one after another. */
export const flightsBetween = (
  world: World,
  from: Place,
  to: Place,
): Stairs[] => {
  const flights: Stairs[] = []
  if (!hasStairs(world)) return flights
  const there = findRoom(world, to)
  let here = findRoom(world, from)
  while (here !== undefined && there !== undefined && here !== there) {
    const first = firstTo(world, here, there)
    if (!first) return flights
    const { stairs = [] } = world.rooms[here]
    const flight = stairs.find(({ id }) => id === first.door)
    if (flight) flights.push(flight)
    here = first.room
  }
  return flights
}

/** The door that is first on the way to the nearest of these rooms, by its id. */
export const doorTowards = (
  world: World,
  from: string,
  to: readonly string[],
): string | null => firstTowards(world, from, to)?.door ?? null

/** The shut door that is all there is between one room and another, if one is. */
export const shutDoorBetween = (
  { rooms }: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  room: string,
  other: string,
): InnDoor | undefined =>
  rooms[room].doors.find(({ id, to }) => to.room === other && !doors[id])

/**
 * How many shut doors are on the way from one room to another, by the way with the
 * fewest, or null if there is none.
 */
export const shutDoorsBetween = (
  { rooms }: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  from: string,
  to: string,
): number | null => {
  const seen = new Set<string>()
  let next = [from]
  for (let shut = 0; next.length > 0; shut += 1) {
    const behind: string[] = []
    // It grows as it is read, by what is beyond open doors.
    for (const room of next) {
      if (seen.has(room)) continue
      if (room === to) return shut
      seen.add(room)
      for (const { id, to: beyond } of rooms[room].doors)
        (doors[id] ? next : behind).push(beyond.room)
      next.push(...(rooms[room].stairs ?? []).map(({ to: beyond }) => beyond))
    }
    next = behind
  }
  return null
}

/**
 * The rooms one sees: one's own, and every room that an open door joins to it.
 * One's own room comes first, then the others in the order of its doors.
 */
export const roomsInView = (
  { rooms }: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  map: string,
): readonly string[] => [
  map,
  ...rooms[map].doors
    .filter(({ id, doorway }) => doorway && doors[id] === true)
    .map(({ to }) => to.room),
]
