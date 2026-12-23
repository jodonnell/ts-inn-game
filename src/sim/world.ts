import { CONFIG, type Config, type PersonalityId } from "./config"
import { boardsIn, websIn, type LooseBoard, type Web } from "./disrepair"
import { coffeeIn, seatsIn, type CoffeeSpot, type Seat } from "./seats"
import { isStuck } from "./walking"

/*
 * Every type here is read-only: all games in a program share one world, so no
 * rule may write to it.
 */

type ByName<T> = Readonly<Record<string, T>>

export type Point = Readonly<{ x: number; y: number }>
export type Rect = Point & Readonly<{ width: number; height: number }>

/**
 * A spot in the inn, in units. The inn is one map: which room a spot is in
 * comes from its floor, as `roomAt` says.
 */
export type Place = Point

/** A named spot in a room. */
export type MarkerRef = Readonly<{ room: string; marker: string }>

/**
 * Opened with a press by someone near it, who arrives at the marker. It is the
 * floor in front of it. `facing` is which way it looks into its room: south from
 * the back wall if missing, east from the left one, west from the right one or
 * north from the front one.
 */
export type Door = Rect &
  Readonly<{ to: MarkerRef; facing?: "south" | "east" | "west" | "north" }>

/**
 * A door in the inn. It is one door with its partner in the room it leads to,
 * and both have the same id, from the names of the two rooms. The gap in the wall
 * between them is its doorway, where the two meet; half of it is in each room.
 */
export type InnDoor = Door & Readonly<{ id: string; doorway?: Rect }>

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
      | "cart"
      | "toilet"
      | "bath"
      | "basin"
      // What the manager sleeps in is no fixture, as nobody has to make it.
      | "bed"
      | "daybed"
      | "bureau"
      | "chair"
      // In a guest room, with the chair to its right: whoever sits there looks
      // west
      | "writing-desk"
      | "desk-chair"
      // Where guests wait
      | "settee"
      | "armchair"
      | "table"
      | "stove"
      // A table to play at, with a chair at both ends
      | "games"
      | "coatstand"
      // A trash can: see `Bin`.
      | "bin"
      // The big bin in the street, where bags go
      | "dumpster"
      // The big trash can that bags are gathered in, in the supply closet
      | "can"
      // Where a guest room's towels hang, in its bathroom
      | "rail"
      // Open shelves in the supply closet, for the sheets of beds and for towels
      | "linens"
      | "towels"
      // Beside them, for used linen
      | "washer"
      | "dryer"
  }>

/**
 * Where the inside of a room is. Its kind matters only to how the room looks and
 * sounds.
 */
export type Floor = Rect &
  Readonly<{
    kind: "hallway" | "bedroom" | "bathroom" | "manager" | "lobby" | "street"
  }>

/**
 * The middle of something on the inside of a wall, which faces south or east
 * like every wall that is seen. It never blocks walking.
 */
export type OnWall = Point & Readonly<{ facing: "south" | "east" }>

/** `width` is along the wall, and `sill` how many tiles up it starts. */
export type Window = OnWall & Readonly<{ width: number; sill: number }>

/**
 * A lamp high on the wall, a small one beside a bed, one at a front door, or
 * one on a post in the street, against the wall.
 */
export type Lamp = OnWall &
  Readonly<{ kind: "wall" | "bedside" | "lantern" | "street" }>

/**
 * It lies flat, so people walk over it. A carpet goes around a corner, so it is
 * two: one from the back, and then the one whose east end it comes to.
 */
export type Rug = Rect &
  Readonly<{
    kind: "runner" | "rug" | "mat" | "kilim" | "carpet" | "doormat" | "welcome"
  }>

/**
 * It never blocks walking, so it must stand where nobody gets to: behind
 * furniture, or in a corner too small for anyone.
 */
export type Standing = Rect &
  Readonly<{ kind: "nightstand" | "trunk" | "umbrellas" | "plant" }>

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
      | "jacket"
      | "shelf"
      | "notes"
      // A shelf with shampoo, lotion, soap and toilet rolls
      | "toiletries"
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
    /** Work makes a bed, or coffee in a coffee machine. */
    type: "bed" | "coffee"
    /** It needs no work at first, like a made bed or a full machine. */
    startsDone: boolean
  }>

/**
 * Something of a room that can lie on its floor, where it doesn't belong, until
 * somebody picks it up. People walk over it.
 */
export type Litter = Rect &
  Readonly<{
    /** Unique in the whole inn. */
    id: string
    kind:
      | "towels"
      | "pillow"
      | "bottle"
      | "tray"
      | "newspaper"
      | "tin"
      | "crisps"
      | "takeaway"
      | "shoe"
      | "sock"
      | "book"
      | "cards"
    /** It isn't on the floor as a game starts, but where it belongs. */
    startsAway?: true
    /**
     * Where its top left corner can be once the guest of its room has gone out for
     * a while and left it on the floor: see makingUp.ts. They leave it there
     * only if there is any such place. Several things may have one place among
     * theirs: only one lands in it at a time.
     */
    landsAt?: readonly Point[]
  }>

/**
 * A trash can, for what lies on a floor and is rubbish. It is listed among its
 * room's furniture too, as it stands in the way like that.
 */
export type Bin = Rect &
  Readonly<{
    /** How many things are in it at first. */
    startsWith: number
  }>

/** Where a room's key hangs when nobody has it. */
export type KeySlot = Rect & Readonly<{ room: string; label: string }>

/**
 * People talk over it, though it is wider than anyone's reach: whoever stands in
 * the area behind it reaches all guests who wait in the one in front. They
 * reach no door or key from there.
 */
export type Counter = Readonly<{ room: string; behind: Rect; front: Rect }>

/*
 * Plans: how rooms are written by hand, in tiles. Each is written from its own
 * top left corner, and says where that corner is in the inn.
 */

/** `seconds` is how long one person takes to finish it. */
export type FixturePlan = StartingFixture & Readonly<{ seconds: number }>

export type RoomPlan = Readonly<{
  /** Where its top left corner is in the inn. */
  at: Point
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
   * The floor in front of the inn's front door, between the lobby and the
   * street, if it is one of this room's doors. It only matters to how it looks.
   */
  frontDoor?: Rect
  fixtures: readonly FixturePlan[]
  litter?: readonly Litter[]
  /** How many more of it lie on the floor as a game starts, drawn by its seed. */
  strewn?: number
  bin?: Bin
  /**
   * The big bin that bags of rubbish are thrown in, for good. It is listed among
   * the furniture too, as it stands in the way like that.
   */
  dumpster?: Rect
  /**
   * A big trash can for the bags of many bins, which come out of it as one. It is
   * listed among the furniture too.
   */
  can?: Rect
  /**
   * A towel rail, which stands on the floor, for the towels of the guest room
   * whose bathroom this is. It is listed among the furniture too.
   */
  rail?: Rect
}>

/** Someone who already stays here as a game starts. */
export type Sleeper = Readonly<{
  personality: PersonalityId
  /**
   * The days they came and check out, as for any guest: see state.ts. They came
   * before the game starts.
   */
  cameOn: number
  checksOut: number
}>

/** A leak in the ceiling of a guest room, that starts during the game: see leaks.ts. */
export type Leak = Readonly<{
  /** The water on the floor under it, which people walk through. */
  puddle: Rect
  /** The guest room that a player is about to go into for it to start. */
  before: string
}>

export type GuestRoomPlan = Readonly<{
  /** In the hallway, in front of the room's door. */
  hallwayEntrance: MarkerRef
  /** The room's own marker, just inside its door. */
  interiorEntrance: string
  /** The room's own marker, where a guest settles. */
  guestDestination: string
  /**
   * The room's own marker right beside the chair at its desk, if it has one:
   * where a guest gets to on foot to sit down.
   */
  atDesk?: string
  keySlot: KeySlot
  /** Its own bathroom, if it has one, where its towels hang on the rail. */
  bathroom?: string
  /** Who is asleep in its bed as a game starts: up to 2 people. */
  sleepers?: readonly Sleeper[]
  /** With its puddle in this room. */
  leak?: Leak
  /** The day on which it is kept for somebody, from 0: see reserved.ts. */
  reservedOn?: number
}>

export type InnPlan = Readonly<{
  rooms: ByName<RoomPlan>
  /** Where each player starts, in their order. More of them share places. */
  playerStarts: readonly MarkerRef[]
  /** Where guests wait for a room, and come back to complain. */
  desk: MarkerRef
  /** Where guests who leave are gone, if there is anywhere. */
  wayOut?: MarkerRef
  /** Where Sally smokes, out front. She only comes to an inn that has one. */
  smokingSpot?: MarkerRef
  /** The one at the desk, if it has any. */
  counter?: Counter
  /** The telephone, on the front desk, if there is one. */
  phone?: Rect & Readonly<{ room: string }>
  /** The fuse box, on the wall at its back, if there is one. */
  fuseBox?: Rect & Readonly<{ room: string }>
  /** The rooms guests can be given, by their names. */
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

/** A room, and all in it, where it is in the inn. */
export type RoomMap = Rect &
  Readonly<{
    /** Furniture and fixtures block walking too. */
    walls: readonly Rect[]
    furniture: readonly Furniture[]
    floors: readonly Floor[]
    /** They only matter to how the room looks. */
    windows: readonly Window[]
    lamps: readonly Lamp[]
    scenery: Scenery
    markers: ByName<Point>
    doors: readonly InnDoor[]
    frontDoor?: Rect
    fixtures: readonly Fixture[]
    litter: readonly Litter[]
    strewn?: number
    bin?: Bin
    dumpster?: Rect
    can?: Rect
    rail?: Rect
    /** Where cobwebs hang in it, and which of its boards are broken, if any: see disrepair.ts. */
    webs?: readonly Web[]
    boards?: readonly LooseBoard[]
  }>

export type GuestRoom = Readonly<{
  hallwayEntrance: Place
  interiorEntrance: Place
  guestDestination: Place
  atDesk?: Place
  keySlot: KeySlot
  bathroom?: string
  sleepers?: readonly Sleeper[]
  leak?: Leak
  reservedOn?: number
}>

export type World = Readonly<{
  rooms: ByName<RoomMap>
  /** In the order of the players. There is at least one. */
  playerStarts: readonly Place[]
  desk: Place
  wayOut?: Place
  smokingSpot?: Place
  counter?: Counter
  /** The telephone on the front desk. */
  phone?: Rect
  /** The fuse box, in the wall it hangs on: see power.ts. */
  fuseBox?: Rect
  /** Where guests can sit in the room of the desk: see seats.ts. */
  seats: readonly Seat[]
  /** The coffee machine of that room, if there is one. */
  coffee?: CoffeeSpot
  /** By their names. */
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

/** Something in a room, moved by where the room's corner is in the inn. */
const moveBy =
  ({ x, y }: Point) =>
  <T extends Point>(thing: T): T => ({
    ...thing,
    x: thing.x + x,
    y: thing.y + y,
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
  move: ReturnType<typeof moveBy>,
  config: Config,
): Scenery => ({
  rugs: rugs.map((rug) => move({ ...rug, ...rectToUnits(rug, config) })),
  standing: standing.map((piece) =>
    move({ ...piece, ...rectToUnits(piece, config) }),
  ),
  hanging: hanging.map((piece) =>
    move({
      ...piece,
      ...pointToUnits(piece, config),
      width: toUnits(piece.width, config),
    }),
  ),
  onTop: onTop.map((piece) =>
    move({ ...piece, ...pointToUnits(piece, config) }),
  ),
})

/** The id of a door, from the room it is in and the one it leads to. */
export const doorIdOf = (room: string, { to }: Pick<Door, "to">) =>
  [room, to.room].toSorted().join("/")

/** The gap a tile deep in the wall that a door is in, behind it. */
const gapBehind = (
  { x, y, width, height, facing = "south" }: Door,
  { unitsPerTile: tile }: Config,
): Rect =>
  ({
    south: { x, y: y - tile, width, height: tile },
    north: { x, y: y + height, width, height: tile },
    east: { x: x - tile, y, width: tile, height },
    west: { x: x + width, y, width: tile, height },
  })[facing]

const isSameRect = (one: Rect, other: Rect) =>
  one.x === other.x &&
  one.y === other.y &&
  one.width === other.width &&
  one.height === other.height

/** Each door with its id, and its doorway if it meets the door it leads to. */
const withDoorways = (
  rooms: Record<string, RoomMap>,
  config: Config,
): Record<string, RoomMap> =>
  mapValues(rooms, (room, name) => ({
    ...room,
    doors: room.doors.map((door) => {
      const gap = gapBehind(door, config)
      const partner = rooms[door.to.room]?.doors.find(
        ({ to }) => to.room === name,
      )
      const meets = partner && isSameRect(gap, gapBehind(partner, config))
      return {
        ...door,
        id: doorIdOf(name, door),
        ...(meets && { doorway: gap }),
      }
    }),
  }))

/** The half of a door's doorway that is in its room: the half beside it. */
const nearHalf = (
  { facing = "south" }: Door,
  { x, y, width, height }: Rect,
): Rect => {
  // Often, as it is asked on every step: so only the one wanted is made
  switch (facing) {
    case "south":
      return { x, y: y + height / 2, width, height: height / 2 }
    case "north":
      return { x, y, width, height: height / 2 }
    case "east":
      return { x: x + width / 2, y, width: width / 2, height }
    case "west":
      return { x, y, width: width / 2, height }
  }
}

const buildRoom = (plan: RoomPlan, config: Config): RoomMap => {
  const corner = pointToUnits(plan.at, config)
  const move = moveBy(corner)
  const rect = <T extends Rect>(thing: T): T =>
    move({ ...thing, ...rectToUnits(thing, config) })
  const point = <T extends Point>(thing: T): T =>
    move({ ...thing, ...pointToUnits(thing, config) })
  const bin = plan.bin && rect(plan.bin)
  const dumpster = plan.dumpster && rect(plan.dumpster)
  const can = plan.can && rect(plan.can)
  const rail = plan.rail && rect(plan.rail)
  const lying = (thing: Litter): Litter => ({
    ...rect(thing),
    ...(thing.landsAt && { landsAt: thing.landsAt.map(point) }),
  })
  return {
    ...corner,
    width: toUnits(plan.width, config),
    height: toUnits(plan.height, config),
    walls: plan.walls.map(rect),
    furniture: [
      ...plan.furniture.map(rect),
      ...(bin
        ? [
            {
              ...box(bin.x, bin.y, bin.width, bin.height),
              kind: "bin" as const,
            },
          ]
        : []),
      ...(dumpster ? [{ ...dumpster, kind: "dumpster" as const }] : []),
      ...(can ? [{ ...can, kind: "can" as const }] : []),
      ...(rail ? [{ ...rail, kind: "rail" as const }] : []),
    ],
    floors: plan.floors.map(rect),
    windows: plan.windows.map((window) => ({
      ...point(window),
      width: toUnits(window.width, config),
    })),
    lamps: plan.lamps.map(point),
    scenery: buildScenery(plan.scenery ?? NO_SCENERY, move, config),
    markers: mapValues(plan.markers, (marker) => point(marker)),
    doors: plan.doors.map((door) => ({ ...rect(door), id: "" })),
    ...(plan.frontDoor && { frontDoor: rect(plan.frontDoor) }),
    fixtures: plan.fixtures.map((fixture) =>
      move(buildFixture(fixture, config)),
    ),
    litter: (plan.litter ?? []).map(lying),
    ...(plan.strewn && { strewn: plan.strewn }),
    ...(bin && { bin }),
    ...(dumpster && { dumpster }),
    ...(can && { can }),
    ...(rail && { rail }),
  }
}

/** Whether two rectangles share any of their insides. */
export const isOverlapping = (one: Rect, other: Rect) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height

/** The middle of a rectangle. */
export const middleOf = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
})

/** Whether a point is in a rectangle: on its top or left edge counts. */
const isOn = ({ x, y }: Point, rect: Rect) =>
  x >= rect.x &&
  x < rect.x + rect.width &&
  y >= rect.y &&
  y < rect.y + rect.height

const isInside = (rect: Rect, room: RoomMap) =>
  rect.x >= room.x &&
  rect.y >= room.y &&
  rect.x + rect.width <= room.x + room.width &&
  rect.y + rect.height <= room.y + room.height

/** What is wrong with the rooms that the types can't rule out. */
const findProblems = (
  rooms: Record<string, RoomMap>,
  {
    playerStarts,
    desk,
    wayOut,
    smokingSpot,
    counter,
    phone,
    fuseBox,
    guestRooms,
  }: InnPlan,
  config: Config,
): string[] => {
  const problems: string[] = []
  const checkSize = (name: string, size: { width: number; height: number }) => {
    const isRight = size.width > 0 && size.height > 0
    if (!isRight) problems.push(`${name}: its size must be above zero`)
    return isRight
  }
  const checkRoomExists = (name: string, room: string) => {
    const exists = Object.hasOwn(rooms, room)
    if (!exists) problems.push(`${name}: there is no room "${room}"`)
    return exists
  }
  const checkMarker = (name: string, { room, marker }: MarkerRef) => {
    if (!checkRoomExists(name, room)) return
    if (!Object.hasOwn(rooms[room].markers, marker)) {
      problems.push(`${name}: room "${room}" has no marker "${marker}"`)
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
  const placed: [string, RoomMap][] = []
  for (const [key, room] of Object.entries(rooms)) {
    const roomName = `Room "${key}"`
    const roomHasSize = checkSize(roomName, room)
    if (roomHasSize) {
      // Two rooms may share a wall, but nobody may stand in both.
      for (const [other, before] of placed) {
        const isOn = (rect: Rect, list: readonly Rect[]) =>
          list.some((each) => isOverlapping(rect, each))
        room.walls.forEach((wall, index) => {
          if (isOn(wall, before.floors)) {
            problems.push(
              `${roomName}, wall ${index + 1}: it is on the floor of room "${other}"`,
            )
          }
        })
        room.floors.forEach((floor, index) => {
          const name = `${roomName}, floor ${index + 1}`
          if (isOn(floor, before.walls)) {
            problems.push(`${name}: it is on a wall of room "${other}"`)
          }
          if (isOn(floor, before.floors)) {
            problems.push(`${name}: it is on the floor of room "${other}"`)
          }
        })
      }
      placed.push([key, room])
    }
    const checkInside = (name: string, rect: Rect) => {
      // In a room with no size, everything would be outside.
      const inside = !roomHasSize || isInside(rect, room)
      if (!inside) problems.push(`${name}: it is outside the room`)
      return inside
    }
    room.walls.forEach((wall, index) =>
      checkSize(`${roomName}, wall ${index + 1}`, wall),
    )
    // Its bins are checked as such, below.
    room.furniture.forEach((piece, index) => {
      if (!["bin", "dumpster", "can", "rail"].includes(piece.kind)) {
        checkSize(`${roomName}, furniture ${index + 1}`, piece)
      }
    })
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
    if (room.bin) {
      const name = `${roomName}, bin`
      const { startsWith } = room.bin
      if (checkSize(name, room.bin)) checkInside(name, room.bin)
      if (!Number.isInteger(startsWith) || startsWith < 0) {
        problems.push(`${name}: it must start with a whole number in it`)
      } else if (startsWith > config.binHolds) {
        problems.push(
          `${name}: it can't start with more than ${config.binHolds} in it`,
        )
      }
    }
    if (room.dumpster) {
      const name = `${roomName}, big bin`
      if (checkSize(name, room.dumpster)) checkInside(name, room.dumpster)
    }
    if (room.can) {
      const name = `${roomName}, can for bags`
      if (checkSize(name, room.can)) checkInside(name, room.can)
    }
    if (room.rail) {
      const name = `${roomName}, towel rail`
      if (checkSize(name, room.rail)) checkInside(name, room.rail)
    }
    for (const thing of room.litter) {
      const name = `${roomName}, litter "${thing.id}"`
      checkSize(name, thing)
      checkInside(name, thing)
      thing.landsAt?.forEach((at, index) =>
        checkInside(`${name}, place ${index + 1}`, { ...thing, ...at }),
      )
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
  if (wayOut) checkMarker("Way out", wayOut)
  if (smokingSpot) checkMarker("Smoking spot", smokingSpot)
  if (counter) {
    checkRoomExists("Counter", counter.room)
    checkSize("Counter, behind it", counter.behind)
    checkSize("Counter, in front of it", counter.front)
  }
  if (phone) {
    checkRoomExists("Phone", phone.room)
    checkSize("Phone", phone)
  }
  if (fuseBox) {
    checkRoomExists("Fuse box", fuseBox.room)
    checkSize("Fuse box", fuseBox)
  }

  for (const [name, room] of Object.entries(guestRooms)) {
    const roomName = `Guest room "${name}"`
    const { interiorEntrance, guestDestination, atDesk, keySlot } = room
    checkMarker(`${roomName}, hallway entrance`, room.hallwayEntrance)
    checkMarker(`${roomName}, interior entrance`, {
      room: name,
      marker: interiorEntrance,
    })
    checkMarker(`${roomName}, guest destination`, {
      room: name,
      marker: guestDestination,
    })
    if (atDesk !== undefined)
      checkMarker(`${roomName}, at the desk`, { room: name, marker: atDesk })
    checkRoomExists(`${roomName}, key slot`, keySlot.room)
    checkSize(`${roomName}, key slot`, rectToUnits(keySlot, config))
    room.sleepers?.forEach(({ cameOn, checksOut }, index) => {
      if (!Number.isInteger(cameOn) || cameOn >= 0) {
        problems.push(
          `${roomName}, sleeper ${index + 1}: the day they came must be a whole number below zero`,
        )
      }
      if (!Number.isInteger(checksOut) || checksOut < 0) {
        problems.push(
          `${roomName}, sleeper ${index + 1}: their day to check out must be a whole number, and not below zero`,
        )
      }
    })
    if (room.leak) {
      const { puddle, before } = room.leak
      const leak = `${roomName}, leak`
      if (checkSize(leak, puddle) && Object.hasOwn(rooms, name)) {
        const area = moveBy(rooms[name])(rectToUnits(puddle, config))
        if (!isInside(area, rooms[name]))
          problems.push(`${leak}: it is outside the room`)
      }
      if (!Object.hasOwn(guestRooms, before))
        problems.push(`${leak}: there is no guest room "${before}"`)
    }
    const bathroom = `${roomName}, bathroom`
    if (
      room.bathroom !== undefined &&
      checkRoomExists(bathroom, room.bathroom)
    ) {
      if (!rooms[room.bathroom].rail) {
        problems.push(`${bathroom}: room "${room.bathroom}" has no towel rail`)
      }
    }
  }
  return problems
}

/** The place of a marker. */
export const placeOf = (
  rooms: ByName<RoomMap>,
  { room, marker }: MarkerRef,
): Place => rooms[room].markers[marker]

/**
 * The room a place is in: the one whose floor it is on, or whose half of a
 * doorway, or else the one it is inside of. There is none outside every room.
 */
export const findRoom = (
  { rooms }: Pick<World, "rooms">,
  place: Point,
): string | undefined => {
  const all = Object.entries(rooms)
  // Each only if the one before found nothing, as it is asked on every step
  return (all.find(([, room]) =>
    room.floors.some((floor) => isOn(place, floor)),
  ) ??
    all.find(([, room]) =>
      room.doors.some(
        (door) => door.doorway && isOn(place, nearHalf(door, door.doorway)),
      ),
    ) ??
    all.find(([, room]) => isOn(place, room)))?.[0]
}

/** The room a place is in, which it must be in. */
export const roomAt = (world: Pick<World, "rooms">, place: Point): string => {
  const room = findRoom(world, place)
  if (room === undefined) {
    throw new Error(`Place ${place.x}, ${place.y} is in no room`)
  }
  return room
}

/** Whether a place is in the street, if there is one. */
export const isInStreet = (world: World, place: Point): boolean =>
  world.wayOut !== undefined &&
  roomAt(world, place) === roomAt(world, world.wayOut)

/** Throws an error listing everything wrong with the plan, a line each. */
export const buildWorld = (plan: InnPlan, config = CONFIG): World => {
  const rooms = withDoorways(
    mapValues(plan.rooms, (room) => buildRoom(room, config)),
    config,
  )
  const problems = findProblems(rooms, plan, config)
  if (problems.length > 0) throw new Error(problems.join("\n"))
  const hooksIn = (name: string) => [
    ...Object.values(plan.guestRooms)
      .filter(({ keySlot }) => keySlot.room === name)
      .map(({ keySlot }) => moveBy(rooms[name])(rectToUnits(keySlot, config))),
    ...[plan.phone, plan.fuseBox].flatMap((thing) =>
      thing?.room === name
        ? [moveBy(rooms[name])(rectToUnits(thing, config))]
        : [],
    ),
  ]
  const worn = mapValues(rooms, (room, name): RoomMap => {
    const webs = websIn(name, room, hooksIn(name), config)
    const boards = boardsIn(name, room, hooksIn(name), config)
    return {
      ...room,
      ...(webs.length > 0 && { webs }),
      ...(boards.length > 0 && { boards }),
    }
  })
  const { counter, phone, fuseBox, smokingSpot } = plan
  const moveTo = (room: string) => moveBy(rooms[room])
  const inRoom = (room: string, rect: Rect) =>
    moveTo(room)(rectToUnits(rect, config))
  const lobby = rooms[plan.desk.room]
  const coffee = coffeeIn(lobby, config)
  return {
    rooms: worn,
    playerStarts: plan.playerStarts.map((start) => placeOf(rooms, start)),
    desk: placeOf(rooms, plan.desk),
    ...(plan.wayOut && { wayOut: placeOf(rooms, plan.wayOut) }),
    ...(smokingSpot && { smokingSpot: placeOf(rooms, smokingSpot) }),
    ...(counter && {
      counter: {
        room: counter.room,
        behind: inRoom(counter.room, counter.behind),
        front: inRoom(counter.room, counter.front),
      },
    }),
    ...(phone && { phone: inRoom(phone.room, phone) }),
    ...(fuseBox && { fuseBox: inRoom(fuseBox.room, fuseBox) }),
    seats: seatsIn(lobby, config),
    ...(coffee && { coffee }),
    guestRooms: mapValues(plan.guestRooms, (room, name) => ({
      hallwayEntrance: placeOf(rooms, room.hallwayEntrance),
      interiorEntrance: placeOf(rooms, {
        room: name,
        marker: room.interiorEntrance,
      }),
      guestDestination: placeOf(rooms, {
        room: name,
        marker: room.guestDestination,
      }),
      ...(room.atDesk !== undefined && {
        atDesk: placeOf(rooms, { room: name, marker: room.atDesk }),
      }),
      keySlot: { ...room.keySlot, ...inRoom(room.keySlot.room, room.keySlot) },
      ...(room.bathroom !== undefined && { bathroom: room.bathroom }),
      ...(room.sleepers && { sleepers: room.sleepers }),
      ...(room.leak && {
        leak: { ...room.leak, puddle: inRoom(name, room.leak.puddle) },
      }),
      ...(room.reservedOn !== undefined && { reservedOn: room.reservedOn }),
    })),
  }
}
