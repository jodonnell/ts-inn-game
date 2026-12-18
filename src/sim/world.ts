import { STEPS_PER_SECOND, UNITS_PER_TILE } from "./config"

export type Point = { x: number; y: number }
export type Rect = Point & { width: number; height: number }

/** A spot in the inn, in units. */
export type Place = Point & { map: string }

/** A named spot in a map. */
export type MarkerRef = { map: string; marker: string }

/** Opened with a press by someone near it, who arrives at the marker. */
export type Door = Rect & { to: MarkerRef }

/** Something to clean or contain that is there from the start. */
type StartingFixture = Rect & {
  /** Unique in the whole inn. */
  id: string
  type: "bed" | "leak"
  /** It needs no work at first, like a made bed. */
  startsDone: boolean
}

/** Where a room's key hangs when nobody has it. */
export type KeySlot = Rect & { map: string; label: string }

/*
 * Plans: how rooms are written by hand, in tiles.
 */

/** `seconds` is how long one person takes to finish it. */
export type FixturePlan = StartingFixture & { seconds: number }

export type RoomPlan = {
  width: number
  height: number
  walls: Rect[]
  /** Spots where people arrive or stand, by name. */
  markers: Record<string, Point>
  doors: Door[]
  fixtures: FixturePlan[]
}

export type GuestRoomPlan = {
  /** In the hallway, in front of the room's door. */
  hallwayEntrance: MarkerRef
  /** The room's own marker, just inside its door. */
  interiorEntrance: string
  /** The room's own marker, where a guest settles. */
  guestDestination: string
  keySlot: KeySlot
}

export type InnPlan = {
  rooms: Record<string, RoomPlan>
  /** The rooms guests can be given, by the name of their map. */
  guestRooms: Record<string, GuestRoomPlan>
}

/** A rectangle, from its left and top. */
export const box = (
  x: number,
  y: number,
  width: number,
  height: number,
): Rect => ({ x, y, width, height })

/*
 * The world: what never changes during a game, in whole units.
 */

/** `workSteps` is how many steps one person takes to finish it. */
export type Fixture = StartingFixture & { workSteps: number }

export type RoomMap = {
  width: number
  height: number
  walls: Rect[]
  markers: Record<string, Point>
  doors: Door[]
  fixtures: Fixture[]
}

export type GuestRoom = {
  hallwayEntrance: Place
  interiorEntrance: Place
  guestDestination: Place
  keySlot: KeySlot
}

export type World = {
  maps: Record<string, RoomMap>
  /** By the name of their map. */
  guestRooms: Record<string, GuestRoom>
}

const toUnits = (tiles: number) => Math.round(tiles * UNITS_PER_TILE)

const pointToUnits = ({ x, y }: Point): Point => ({
  x: toUnits(x),
  y: toUnits(y),
})

const rectToUnits = ({ x, y, width, height }: Rect): Rect => ({
  x: toUnits(x),
  y: toUnits(y),
  width: toUnits(width),
  height: toUnits(height),
})

const toSteps = (seconds: number) => Math.round(seconds * STEPS_PER_SECOND)

const mapValues = <T, U>(
  record: Record<string, T>,
  convert: (value: T, key: string) => U,
): Record<string, U> =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, convert(value, key)]),
  )

const buildFixture = ({ seconds, ...fixture }: FixturePlan): Fixture => ({
  ...fixture,
  ...rectToUnits(fixture),
  workSteps: toSteps(seconds),
})

const buildRoom = (plan: RoomPlan): RoomMap => ({
  width: toUnits(plan.width),
  height: toUnits(plan.height),
  walls: plan.walls.map(rectToUnits),
  markers: mapValues(plan.markers, pointToUnits),
  doors: plan.doors.map((door) => ({ ...door, ...rectToUnits(door) })),
  fixtures: plan.fixtures.map(buildFixture),
})

/** What is wrong with the rooms that the types can't rule out. */
const findProblems = (
  maps: Record<string, RoomMap>,
  guestRooms: Record<string, GuestRoomPlan>,
): string[] => {
  const problems: string[] = []
  const checkSize = (name: string, size: { width: number; height: number }) => {
    if (!(size.width > 0 && size.height > 0)) {
      problems.push(`${name}: its size must be above zero`)
    }
  }
  const checkRoomExists = (name: string, map: string) => {
    const exists = Object.hasOwn(maps, map)
    if (!exists) problems.push(`${name}: there is no room "${map}"`)
    return exists
  }
  const checkMarker = (name: string, { map, marker }: MarkerRef) => {
    if (!checkRoomExists(name, map)) return
    if (!Object.hasOwn(maps[map].markers, marker)) {
      problems.push(`${name}: room "${map}" has no marker "${marker}"`)
    }
  }

  const roomOfFixture = new Map<string, string>()
  for (const [key, room] of Object.entries(maps)) {
    const roomName = `Room "${key}"`
    checkSize(roomName, room)
    room.walls.forEach((wall, index) =>
      checkSize(`${roomName}, wall ${index + 1}`, wall),
    )
    room.doors.forEach((door, index) => {
      const name = `${roomName}, door ${index + 1}`
      checkSize(name, door)
      checkMarker(name, door.to)
    })
    for (const fixture of room.fixtures) {
      const name = `${roomName}, fixture "${fixture.id}"`
      checkSize(name, fixture)
      if (!(fixture.workSteps > 0)) {
        problems.push(`${name}: its work must take at least one step`)
      }
      const usedIn = roomOfFixture.get(fixture.id)
      if (usedIn !== undefined) {
        problems.push(`${name}: its id is already used in room "${usedIn}"`)
      }
      roomOfFixture.set(fixture.id, key)
    }
  }

  for (const [map, room] of Object.entries(guestRooms)) {
    const roomName = `Guest room "${map}"`
    const { interiorEntrance, guestDestination, keySlot } = room
    checkMarker(`${roomName}, hallway entrance`, room.hallwayEntrance)
    checkMarker(`${roomName}, interior entrance`, {
      map,
      marker: interiorEntrance,
    })
    checkMarker(`${roomName}, guest destination`, {
      map,
      marker: guestDestination,
    })
    checkRoomExists(`${roomName}, key slot`, keySlot.map)
    checkSize(`${roomName}, key slot`, rectToUnits(keySlot))
  }
  return problems
}

/** Throws an error listing everything wrong with the plan, a line each. */
export const buildWorld = (plan: InnPlan): World => {
  const maps = mapValues(plan.rooms, buildRoom)
  const problems = findProblems(maps, plan.guestRooms)
  if (problems.length > 0) throw new Error(problems.join("\n"))
  const placeOf = ({ map, marker }: MarkerRef): Place => ({
    map,
    ...maps[map].markers[marker],
  })
  return {
    maps,
    guestRooms: mapValues(plan.guestRooms, (room, map) => ({
      hallwayEntrance: placeOf(room.hallwayEntrance),
      interiorEntrance: placeOf({ map, marker: room.interiorEntrance }),
      guestDestination: placeOf({ map, marker: room.guestDestination }),
      keySlot: { ...room.keySlot, ...rectToUnits(room.keySlot) },
    })),
  }
}
