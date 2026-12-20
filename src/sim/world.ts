import { CONFIG, type Config } from "./config"
import { isStuck } from "./walking"

/*
 * Every type here is read-only: all games in a program share one world, so no
 * rule may write to it.
 */

type ByName<T> = Readonly<Record<string, T>>

export type Point = Readonly<{ x: number; y: number }>
export type Rect = Point & Readonly<{ width: number; height: number }>

/** A spot in the inn, in units. */
export type Place = Point & Readonly<{ map: string }>

/** A named spot in a map. */
export type MarkerRef = Readonly<{ map: string; marker: string }>

/**
 * Opened with a press by someone near it, who arrives at the marker. It is the
 * floor in front of it. `facing` is which way it looks into its room: south from
 * the back wall if missing, east from the left one, west from the right one or
 * north from the front one.
 */
export type Door = Rect &
  Readonly<{ to: MarkerRef; facing?: "south" | "east" | "west" | "north" }>

/** Something that stands on the floor and only blocks walking, like a wall. */
export type Furniture = Rect &
  Readonly<{
    kind:
      | "cabinet"
      | "desk"
      | "wardrobe"
      | "nightstand"
      | "vase"
      | "plant"
      | "toilet"
      // What the manager sleeps in is no fixture, as nobody has to make it.
      | "bed"
      | "daybed"
      | "bureau"
      | "chair"
      // Where guests wait
      | "settee"
      | "armchair"
      | "table"
      | "stove"
      // A table to play at, with a chair at both ends
      | "games"
      | "coatstand"
  }>

/** Where the inside of a room is. It only matters to how the room looks. */
export type Floor = Rect &
  Readonly<{ kind: "hallway" | "bedroom" | "bathroom" | "manager" | "lobby" }>

/**
 * The middle of something on the inside of a wall, which faces south or east
 * like every wall that is seen. It never blocks walking.
 */
export type OnWall = Point & Readonly<{ facing: "south" | "east" }>

/** `width` is along the wall, and `sill` how many tiles up it starts. */
export type Window = OnWall & Readonly<{ width: number; sill: number }>

/** A lamp high on the wall, a small one beside a bed, or one at a front door. */
export type Lamp = OnWall & Readonly<{ kind: "wall" | "bedside" | "lantern" }>

/**
 * It lies flat, so people walk over it. A carpet goes around a corner, so it is
 * two: one from the back, and then the one whose east end it comes to.
 */
export type Rug = Rect &
  Readonly<{ kind: "runner" | "rug" | "mat" | "kilim" | "carpet" | "doormat" }>

/**
 * It never blocks walking, so it must stand where nobody gets to: behind
 * furniture, or in a bathroom.
 */
export type Standing = Rect &
  Readonly<{
    kind: "nightstand" | "trunk" | "umbrellas" | "plant" | "bath" | "basin"
  }>

/**
 * `width` is along the wall. Curtains go to both sides of a window, and a
 * valance goes over it.
 */
export type Hanging = OnWall &
  Readonly<{
    width: number
    kind:
      | "curtains"
      | "valance"
      | "landscape"
      | "seascape"
      | "portrait"
      | "map"
      | "mirror"
      | "hooks"
      | "towel"
      | "jacket"
      | "shelf"
      | "notes"
      // It shows the game's time, and hangs only on walls that face south.
      | "clock"
  }>

/** The middle of a small thing on a piece of furniture. */
export type OnTop = Point &
  Readonly<{
    kind:
      | "flowers"
      | "fern"
      | "books"
      | "case"
      | "lamp"
      | "bell"
      | "register"
      | "papers"
      | "post"
      | "newspapers"
      | "mug"
      | "phone"
  }>

/** What is only there to look at. No rule knows of it. */
export type Scenery = Readonly<{
  rugs: readonly Rug[]
  standing: readonly Standing[]
  hanging: readonly Hanging[]
  onTop: readonly OnTop[]
}>

/**
 * Something to work on that is there from the start. Nobody can walk
 * through it, just like a wall, though it isn't listed in the room's walls.
 */
type StartingFixture = Rect &
  Readonly<{
    /** Unique in the whole inn. */
    id: string
    type: "bed"
    /** It needs no work at first, like a made bed. */
    startsDone: boolean
  }>

/**
 * Something on the floor that doesn't belong there, from the start until somebody
 * picks it up. People walk over it.
 */
export type Litter = Rect &
  Readonly<{
    /** Unique in the whole inn. */
    id: string
    kind: "towels" | "pillow" | "bottle" | "tray"
  }>

/** Where a room's key hangs when nobody has it. */
export type KeySlot = Rect & Readonly<{ map: string; label: string }>

/**
 * People talk over it, though it is wider than anyone's reach: whoever stands in
 * the area behind it reaches all guests who wait in the one in front. They
 * reach no door or key from there.
 */
export type Counter = Readonly<{ map: string; behind: Rect; front: Rect }>

/*
 * Plans: how rooms are written by hand, in tiles.
 */

/** `seconds` is how long one person takes to finish it. */
export type FixturePlan = StartingFixture & Readonly<{ seconds: number }>

export type RoomPlan = Readonly<{
  width: number
  height: number
  walls: readonly Rect[]
  furniture: readonly Furniture[]
  floors: readonly Floor[]
  windows: readonly Window[]
  lamps: readonly Lamp[]
  scenery?: Scenery
  /** Spots where people arrive or stand, by name. */
  markers: ByName<Point>
  doors: readonly Door[]
  /**
   * The floor in front of the door to the outside, in the back wall. It is shut
   * to players, so no rule knows of it yet.
   */
  frontDoor?: Rect
  fixtures: readonly FixturePlan[]
  litter?: readonly Litter[]
}>

export type GuestRoomPlan = Readonly<{
  /** In the hallway, in front of the room's door. */
  hallwayEntrance: MarkerRef
  /** The room's own marker, just inside its door. */
  interiorEntrance: string
  /** The room's own marker, where a guest settles. */
  guestDestination: string
  keySlot: KeySlot
}>

export type InnPlan = Readonly<{
  rooms: ByName<RoomPlan>
  /** Where each player starts, in their order. More of them share places. */
  playerStarts: readonly MarkerRef[]
  /** Where guests wait for a room, and come back to complain. */
  desk: MarkerRef
  /** The one at the desk, if it has any. */
  counter?: Counter
  /** The rooms guests can be given, by the name of their map. */
  guestRooms: ByName<GuestRoomPlan>
}>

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
export type Fixture = StartingFixture & Readonly<{ workSteps: number }>

export type RoomMap = Readonly<{
  width: number
  height: number
  /** Furniture and fixtures block walking too. */
  walls: readonly Rect[]
  furniture: readonly Furniture[]
  floors: readonly Floor[]
  /** They only matter to how the room looks. */
  windows: readonly Window[]
  lamps: readonly Lamp[]
  scenery: Scenery
  markers: ByName<Point>
  doors: readonly Door[]
  frontDoor?: Rect
  fixtures: readonly Fixture[]
  litter: readonly Litter[]
}>

export type GuestRoom = Readonly<{
  hallwayEntrance: Place
  interiorEntrance: Place
  guestDestination: Place
  keySlot: KeySlot
}>

export type World = Readonly<{
  maps: ByName<RoomMap>
  /** In the order of the players. There is at least one. */
  playerStarts: readonly Place[]
  desk: Place
  counter?: Counter
  /** By the name of their map. */
  guestRooms: ByName<GuestRoom>
}>

const toUnits = (tiles: number, config: Config) =>
  Math.round(tiles * config.unitsPerTile)

const pointToUnits = ({ x, y }: Point, config: Config): Point => ({
  x: toUnits(x, config),
  y: toUnits(y, config),
})

const rectToUnits = (rect: Rect, config: Config): Rect => ({
  ...pointToUnits(rect, config),
  width: toUnits(rect.width, config),
  height: toUnits(rect.height, config),
})

const mapValues = <T, U>(
  record: Record<string, T>,
  convert: (value: T, key: string) => U,
): Record<string, U> =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, convert(value, key)]),
  )

const buildFixture = (
  { seconds, ...fixture }: FixturePlan,
  config: Config,
): Fixture => ({
  ...fixture,
  ...rectToUnits(fixture, config),
  workSteps: Math.round(seconds * config.stepsPerSecond),
})

export const NO_SCENERY: Scenery = {
  ...{ rugs: [], standing: [], hanging: [], onTop: [] },
}

const buildScenery = (
  { rugs, standing, hanging, onTop }: Scenery,
  config: Config,
): Scenery => ({
  rugs: rugs.map((rug) => ({ ...rug, ...rectToUnits(rug, config) })),
  standing: standing.map((piece) => ({
    ...piece,
    ...rectToUnits(piece, config),
  })),
  hanging: hanging.map((piece) => ({
    ...piece,
    ...pointToUnits(piece, config),
    width: toUnits(piece.width, config),
  })),
  onTop: onTop.map((piece) => ({ ...piece, ...pointToUnits(piece, config) })),
})

const buildRoom = (plan: RoomPlan, config: Config): RoomMap => ({
  width: toUnits(plan.width, config),
  height: toUnits(plan.height, config),
  walls: plan.walls.map((wall) => rectToUnits(wall, config)),
  furniture: plan.furniture.map((piece) => ({
    ...piece,
    ...rectToUnits(piece, config),
  })),
  floors: plan.floors.map((floor) => ({
    ...floor,
    ...rectToUnits(floor, config),
  })),
  windows: plan.windows.map((window) => ({
    ...window,
    ...pointToUnits(window, config),
    width: toUnits(window.width, config),
  })),
  lamps: plan.lamps.map((lamp) => ({
    ...lamp,
    ...pointToUnits(lamp, config),
  })),
  scenery: buildScenery(plan.scenery ?? NO_SCENERY, config),
  markers: mapValues(plan.markers, (point) => pointToUnits(point, config)),
  doors: plan.doors.map((door) => ({ ...door, ...rectToUnits(door, config) })),
  ...(plan.frontDoor && { frontDoor: rectToUnits(plan.frontDoor, config) }),
  fixtures: plan.fixtures.map((fixture) => buildFixture(fixture, config)),
  litter: (plan.litter ?? []).map((thing) => ({
    ...thing,
    ...rectToUnits(thing, config),
  })),
})

const isInside = (rect: Rect, room: RoomMap) =>
  rect.x >= 0 &&
  rect.y >= 0 &&
  rect.x + rect.width <= room.width &&
  rect.y + rect.height <= room.height

/** What is wrong with the rooms that the types can't rule out. */
const findProblems = (
  maps: Record<string, RoomMap>,
  { playerStarts, desk, counter, guestRooms }: InnPlan,
  config: Config,
): string[] => {
  const problems: string[] = []
  const checkSize = (name: string, size: { width: number; height: number }) => {
    const isRight = size.width > 0 && size.height > 0
    if (!isRight) problems.push(`${name}: its size must be above zero`)
    return isRight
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

  const roomOf = new Map<string, string>()
  const checkId = (name: string, id: string, key: string) => {
    const usedIn = roomOf.get(id)
    if (usedIn !== undefined) {
      problems.push(`${name}: its id is already used in room "${usedIn}"`)
    }
    roomOf.set(id, key)
  }
  for (const [key, room] of Object.entries(maps)) {
    const roomName = `Room "${key}"`
    const roomHasSize = checkSize(roomName, room)
    const checkInside = (name: string, rect: Rect) => {
      // In a room with no size, everything would be outside.
      const inside = !roomHasSize || isInside(rect, room)
      if (!inside) problems.push(`${name}: it is outside the room`)
      return inside
    }
    room.walls.forEach((wall, index) =>
      checkSize(`${roomName}, wall ${index + 1}`, wall),
    )
    room.furniture.forEach((piece, index) =>
      checkSize(`${roomName}, furniture ${index + 1}`, piece),
    )
    room.floors.forEach((floor, index) =>
      checkSize(`${roomName}, floor ${index + 1}`, floor),
    )
    for (const [marker, point] of Object.entries(room.markers)) {
      const name = `${roomName}, marker "${marker}"`
      if (
        checkInside(name, { ...point, width: 0, height: 0 }) &&
        isStuck(point, room, config)
      ) {
        problems.push(`${name}: a player there would be stuck`)
      }
    }
    room.doors.forEach((door, index) => {
      const name = `${roomName}, door ${index + 1}`
      checkSize(name, door)
      checkInside(name, door)
      checkMarker(name, door.to)
    })
    for (const fixture of room.fixtures) {
      const name = `${roomName}, fixture "${fixture.id}"`
      checkSize(name, fixture)
      checkInside(name, fixture)
      if (!(fixture.workSteps > 0)) {
        problems.push(`${name}: its work must take at least one step`)
      }
      checkId(name, fixture.id, key)
    }
    for (const thing of room.litter) {
      const name = `${roomName}, litter "${thing.id}"`
      checkSize(name, thing)
      checkInside(name, thing)
      checkId(name, thing.id, key)
    }
  }

  if (playerStarts.length === 0) {
    problems.push("There is no place for players to start")
  }
  playerStarts.forEach((start, index) =>
    checkMarker(`Player start ${index + 1}`, start),
  )
  checkMarker("Desk", desk)
  if (counter) {
    checkRoomExists("Counter", counter.map)
    checkSize("Counter, behind it", counter.behind)
    checkSize("Counter, in front of it", counter.front)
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
    checkSize(`${roomName}, key slot`, rectToUnits(keySlot, config))
  }
  return problems
}

/** The place of a marker. */
export const placeOf = (
  maps: ByName<RoomMap>,
  { map, marker }: MarkerRef,
): Place => ({ map, ...maps[map].markers[marker] })

/** Throws an error listing everything wrong with the plan, a line each. */
export const buildWorld = (plan: InnPlan, config = CONFIG): World => {
  const maps = mapValues(plan.rooms, (room) => buildRoom(room, config))
  const problems = findProblems(maps, plan, config)
  if (problems.length > 0) throw new Error(problems.join("\n"))
  const { counter } = plan
  return {
    maps,
    playerStarts: plan.playerStarts.map((start) => placeOf(maps, start)),
    desk: placeOf(maps, plan.desk),
    ...(counter && {
      counter: {
        map: counter.map,
        behind: rectToUnits(counter.behind, config),
        front: rectToUnits(counter.front, config),
      },
    }),
    guestRooms: mapValues(plan.guestRooms, (room, map) => ({
      hallwayEntrance: placeOf(maps, room.hallwayEntrance),
      interiorEntrance: placeOf(maps, { map, marker: room.interiorEntrance }),
      guestDestination: placeOf(maps, { map, marker: room.guestDestination }),
      keySlot: { ...room.keySlot, ...rectToUnits(room.keySlot, config) },
    })),
  }
}
