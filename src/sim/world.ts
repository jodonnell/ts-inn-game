import { middleOf, type Point, type Rect } from "@/src/shared/sim/places"
import type { PersonalityId } from "./config"
import type { LooseBoard, Web } from "./disrepair"
import type { CoffeeSpot, Seat } from "./seats"

/*
 * Every type here is read-only: all games in a program share one world, so no
 * rule may write to it.
 */

type ByName<T> = Readonly<Record<string, T>>

export { middleOf, type Point, type Rect }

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
 * north from the front one. An arch has no leaf, so it stands open for good.
 */
/** A door that nobody can open, and the floor in front of it. */
export type StuckDoor = Rect & Pick<Door, "facing">

export type Door = Rect &
  Readonly<{
    to: MarkerRef
    facing?: "south" | "east" | "west" | "north"
    isArch?: true
  }>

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
      // For luggage. As it is pushed about, it is no furniture of a room: see `cart` in World.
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
      // Lower ones there for food and water, see src/game/render/larder.ts
      | "larder"
      // Beside them, for used linen
      | "washer"
      | "dryer"
      // Along the back wall of the kitchen: a shelf for trays, and what toast and eggs
      // are made on
      | "trays"
      | "toaster"
      | "cooker"
      // Where trays are washed up
      | "sink"
      // In the bar: shelves of bottles along its back wall, and a sink beside them. Then the
      // counter, stools before it, and a table with a chair at both sides
      | "bottles"
      | "barsink"
      | "counter"
      | "barstool"
      | "bartable"
      | "jukebox"
      // Where they stand wet after that
      | "rack"
      // Where food goes in there that nobody is to have
      | "trash"
      // Along its front, bare until it is bought: a press for juice, a hot plate, a pot for
      // soup, and what goes on sandwiches. See menu.ts.
      | ("juicer" | "griddle" | "pot")
      | ("ham" | "cheese" | "tomato")
      // The counter that trays stand ready on, and what the chef chops and sits on: see pass.ts
      | ("pass" | "board" | "stool")
      // What makes the inn's electricity, and the pallet that fuel for it stands on
      | ("generator" | "fuel")
      // The sides of a staircase, and what is under it: see `Stairs`
      | "stairs"
      // Old things under a sheet, where stairs to a further floor would begin
      | "stored"
  }>

/**
 * Where the inside of a room is. Its kind matters only to how the room looks and
 * sounds.
 */
export type Floor = Rect &
  Readonly<{
    kind:
      | ("hallway" | "bedroom" | "bathroom" | "manager" | "lobby" | "street")
      | ("kitchen" | "cellar" | "passage" | "bar")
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
 * one on a post in the street, against the wall. A candle stands on a table out from its wall.
 */
export type Lamp = OnWall &
  Readonly<{
    kind: "wall" | "bedside" | "lantern" | "street" | "bare" | "candle"
  }>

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
      // In the bar, with two darts in it
      | "dartboard"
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

/** Where a room's key hangs when nobody has it: on a wall that faces south, unless it says. */
export type KeySlot = Rect &
  Readonly<{ room: string; label: string; facing?: "east" }>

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

/** Something old in the way, for players to break up: see junk.ts. */
export type Junk = Rect &
  Readonly<{ id: string; kind: "chair" | "wardrobe" | "bedframe" }>

/**
 * Steps down in a room whose floor is `rise` lower than its door: from a landing before the
 * door, along the back wall, down to the right. They are in one room, so they are no way
 * between two, as `Stairs` are.
 */
export type Descent = Readonly<{ landing: Rect; steps: Rect; rise: number }>

export type RoomPlan = Readonly<{
  /** Where its top left corner is in the inn. */
  at: Point
  width: number
  height: number
  walls: readonly Rect[]
  furniture: readonly Furniture[]
  /** It blocks walking too, until it is gone. */
  junk?: readonly Junk[]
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
  /** A door that leads nowhere yet: see stuckDoor.ts. */
  stuckDoor?: StuckDoor
  descent?: Descent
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
  /** The room as it was before it was rebuilt, if its cobwebs and broken boards are still those. */
  ranDownAs?: RoomPlan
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

/** A mouse that comes into a guest room during the game: see panic.ts. */
export type MousePlan = Readonly<{
  /** The guest room to make up that players are on the way to as it does. */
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
  mouse?: MousePlan
  /** The day on which it is kept for somebody, from 0: see reserved.ts. */
  reservedOn?: number
  /** The day on which the storm gets into it, from 0: see stormDamage.ts. */
  closesOn?: number
}>

/** A part of the inn that isn't there until it is bought and built: see wings.ts. */
export type Wing = Readonly<{
  hallway: string
  /** The rooms guests can be given there, by their names. */
  guestRooms: readonly string[]
  /** Those that are still boarded up as it opens. */
  boardedUp: readonly string[]
  /** The wing or floor that it lies over, if it is a floor. */
  over?: string
  /** Who can be hired to clean them, by their id in the config. */
  cleaner?: string
  /** Where the door to it is to be, in a wall of a room, once there is that room. */
  site?: Rect & Readonly<{ room: string; facing: NonNullable<Door["facing"]> }>
}>

/** Stairs between two rooms: the steps in the lower one, and their corner in the upper one. */
export type StairsPlan = Readonly<{
  lower: Readonly<{ room: string; steps: Rect }>
  upper: Readonly<{ room: string; at: Point }>
  /** How high the upper room is above the lower one */
  rise: number
}>

export type InnPlan = Readonly<{
  rooms: ByName<RoomPlan>
  stairs?: readonly StairsPlan[]
  /** All that it can have, in the order in which they are built. */
  wings?: ByName<Wing>
  /** Where each player starts, in their order. More of them share places. */
  playerStarts: readonly MarkerRef[]
  /** Where guests wait for a room, and come back to complain. */
  desk: MarkerRef
  /** Where guests who leave are gone, if there is anywhere. */
  wayOut?: MarkerRef
  /**
   * Where guests put down their luggage as they come in: an area of a room, clear of all
   * that is used there, and where they stand as they do.
   */
  luggage?: Readonly<{ room: string; area: Rect; beside: Point }>
  /** Where Sally smokes, out front. She only comes to an inn that has one. */
  smokingSpot?: MarkerRef
  /** Where the good things stand, in the order of `GOODS` in goods.ts, if it has any. */
  goods?: readonly MarkerRef[]
  /** The one at the desk, if it has any. */
  counter?: Counter
  /** The telephone, on the front desk, if there is one. */
  phone?: Rect & Readonly<{ room: string }>
  /** The fuse box, on the wall at its back, if there is one. */
  fuseBox?: Rect & Readonly<{ room: string }>
  /**
   * The neon sign out front, where it stands against the wall at its back, and the switch
   * of it, on such a wall in another room, if there is one: see vacancy.ts.
   */
  vacancy?: Readonly<
    Record<"sign" | "switch", Rect & Readonly<{ room: string }>>
  >
  /** The room that is the kitchen, by its name, if there is one: see kitchen.ts. */
  kitchen?: string
  /** And that is the bar: see bar.ts. */
  bar?: string
  /** The room that leads from that of the desk to it, if there is one: see passage.ts. */
  passage?: string
  /** The room that is the junk cellar, by its name, if there is one: see cellar.ts. */
  cellar?: string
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

/** Stairs as they are in the room at one end of them: see stairs.ts. */
export type Stairs = Readonly<{
  /** From the names of the two rooms, as of a door */
  id: string
  /** The room at their other end */
  to: string
  leads: "up" | "down"
  /** All of them, which go up to the left */
  steps: Rect
  /** How far off they are in the other room */
  apart: Point
  rise: number
}>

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
    stairs?: readonly Stairs[]
    frontDoor?: Rect
    stuckDoor?: StuckDoor
    descent?: Descent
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
    junk?: readonly Junk[]
  }>

export type GuestRoom = Readonly<{
  hallwayEntrance: Place
  interiorEntrance: Place
  guestDestination: Place
  atDesk?: Place
  keySlot: KeySlot
  bathroom?: string
  sleepers?: readonly Sleeper[]
  mouse?: MousePlan
  reservedOn?: number
  closesOn?: number
}>

export type World = Readonly<{
  rooms: ByName<RoomMap>
  wings?: ByName<Wing>
  /** In the order of the players. There is at least one. */
  playerStarts: readonly Place[]
  desk: Place
  wayOut?: Place
  smokingSpot?: Place
  /** Where guests put down their luggage as they come in, and stand as they do. */
  luggage?: Readonly<{ area: Rect; beside: Place }>
  /** Where the luggage cart is as a game starts, if there is one: see cart.ts. */
  cart?: Rect
  goods?: readonly Place[]
  counter?: Counter
  /** The telephone on the front desk. */
  phone?: Rect
  /** The fuse box, in the wall it hangs on: see power.ts. */
  fuseBox?: Rect
  /** The neon sign out front, and its switch, in the wall that is on: see vacancy.ts. */
  vacancy?: Readonly<Record<"sign" | "switch", Rect>>
  /** The room that is the kitchen, by its name. */
  kitchen?: string
  /** And the bar. */
  bar?: string
  /** The room that leads there, by its name. */
  passage?: string
  /** The room that is the junk cellar, by its name. */
  cellar?: string
  /** Where guests can sit in the room of the desk: see seats.ts. */
  seats: readonly Seat[]
  /** Where people stand about there who find none free, if anywhere: see stormIn.ts. */
  spots?: readonly Seat[]
  /** Where they can in the bar, if there is one: none of them is for anything else. */
  barSeats?: readonly Seat[]
  /** The coffee machine of that room, if there is one. */
  coffee?: CoffeeSpot
  /** By their names. */
  guestRooms: ByName<GuestRoom>
}>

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

/** Whether two rectangles share any of their insides. */
export const isOverlapping = (one: Rect, other: Rect) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height

/** Whether a point is in a rectangle: on its top or left edge counts. */
export const isOn = ({ x, y }: Point, rect: Rect) =>
  x >= rect.x &&
  x < rect.x + rect.width &&
  y >= rect.y &&
  y < rect.y + rect.height

/** How far it is from one place to another. */
export const distance = (from: Point, to: Point): number =>
  // Unlike Math.hypot, Math.sqrt gives the same result in every browser.
  Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2)

/** The place this share of the way from one to another. */
export const partWay = (from: Point, to: Point, share: number): Place => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
})

/** The place of a marker. */
export const placeOf = (
  rooms: ByName<RoomMap>,
  { room, marker }: MarkerRef,
): Place => rooms[room].markers[marker]

/** A part of a room, with the name of that. */
type Part = Readonly<{ room: string; rect: Rect }>

/** How wide and deep the squares are that the inn is divided into to find a room, in units. */
const SQUARE = 12_800
/** More squares than any inn is wide */
const ACROSS = 2 ** 20
const squareAt = (x: number, y: number) =>
  Math.floor(x / SQUARE) + Math.floor(y / SQUARE) * ACROSS

/**
 * What a place in each square can be in, the first first: all floors, then the halves of
 * doorways, and then whole rooms, each in the order of the rooms.
 */
const dividedUp = (
  rooms: World["rooms"],
): ReadonlyMap<number, readonly Part[]> => {
  const all = Object.entries(rooms)
  const parts = [
    ...all.flatMap(([room, { floors }]) =>
      floors.map((rect): Part => ({ room, rect })),
    ),
    ...all.flatMap(([room, { doors }]) =>
      doors.flatMap((door): Part[] =>
        door.doorway ? [{ room, rect: nearHalf(door, door.doorway) }] : [],
      ),
    ),
    ...all.map(([room, rect]): Part => ({ room, rect })),
  ]
  const squares = new Map<number, Part[]>()
  for (const part of parts) {
    const { x, y, width, height } = part.rect
    const from = { x: Math.floor(x / SQUARE), y: Math.floor(y / SQUARE) }
    for (let i = from.x; i * SQUARE < x + width; i += 1)
      for (let j = from.y; j * SQUARE < y + height; j += 1) {
        const square = squareAt(i * SQUARE, j * SQUARE)
        const before = squares.get(square)
        if (before) before.push(part)
        else squares.set(square, [part])
      }
  }
  return squares
}

/** Worked out once for the rooms of each world, as they never change. */
const divided = new WeakMap<
  World["rooms"],
  ReadonlyMap<number, readonly Part[]>
>()

/**
 * The room a place is in: the one whose floor it is on, or whose half of a
 * doorway, or else the one it is inside of. There is none outside every room.
 * It is asked many times in each step, so it takes no longer in a bigger inn.
 */
export const findRoom = (
  { rooms }: Pick<World, "rooms">,
  place: Point,
): string | undefined => {
  let squares = divided.get(rooms)
  if (!squares) {
    squares = dividedUp(rooms)
    divided.set(rooms, squares)
  }
  return squares
    .get(squareAt(place.x, place.y))
    ?.find(({ rect }) => isOn(place, rect))?.room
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

/** Which guest room each is, or is the bathroom of, worked out once for each world. */
const suites = new WeakMap<
  World["guestRooms"],
  ReadonlyMap<string | undefined, string>
>()

/** The guest room that a room is, or is the bathroom of, if any. */
export const suiteOf = (
  { guestRooms }: Pick<World, "guestRooms">,
  room: string,
): string | undefined => {
  const known =
    suites.get(guestRooms) ??
    new Map(
      Object.entries(guestRooms).flatMap(([name, { bathroom }]) => [
        [name, name] as const,
        [bathroom, name] as const,
      ]),
    )
  suites.set(guestRooms, known)
  return known.get(room)
}
