import type { Config } from "./config"
import { isStuck } from "./walking"
import { isNear, isWithin } from "./reach"
import type { GameState } from "./state"
import {
  distance,
  type Furniture,
  type Place,
  type Rect,
  type RoomMap,
  type World,
} from "./world"

/*
 * Where guests can sit down in the lobby and in the bar, and fetch a coffee: worked out from the
 * furniture that is there, once, as the world is built.
 */

type Facing = "south" | "east" | "north" | "west"

export type Seat = Readonly<{
  /** Its kind, and which of that kind it is. */
  id: string
  /** A spot is none to sit on: one stands there while all others are taken. */
  kind: "settee" | "armchair" | "games" | "spot" | "stool" | "barchair"
  /** Where who sits there is, and which way they look. */
  down: Place
  facing: Facing
  /** Where they sit down from, and stand once they have got up. */
  beside: Place
}>

/** The coffee machine of a room, and where who fetches a cup from it stands. */
export type CoffeeSpot = Readonly<{ machine: string; beside: Place }>

/** All who can have a seat, whether they are guests of the inn or not. */
export type Seated = Pick<GameState, "guests" | "wedding" | "party"> &
  Readonly<{
    stories?: GameState["stories"]
    bar?: GameState["bar"]
    /** What somebody has whom these rules know nothing of. It is given for a step, and never kept. */
    keptSeats?: readonly string[]
  }>

/**
 * The seats, and spots to stand at, that somebody has: they are there, or on the way. All who
 * send somebody to a seat go by this.
 */
export const takenSeats = ({
  guests,
  stories,
  wedding,
  party,
  bar,
  keptSeats = [],
}: Seated): ReadonlySet<string> =>
  new Set(
    [
      ...guests.map(({ seat }) => seat),
      ...(stories?.cast ?? []).map(({ seat }) => seat),
      ...(wedding?.seats ?? []).map((shown) => shown?.seat),
      ...(bar?.town?.people ?? []).map(({ seat }) => seat),
      ...keptSeats,
      // Friends of a guest hide there: see surpriseParty.ts.
      ...(party?.friends ?? []).map(({ spot }) => spot),
    ].filter((seat) => seat !== undefined),
  )

type Sat = Pick<Seat, "down" | "facing" | "beside">

/** The seats of a piece of furniture, if it has any. */
const seatsOf = (
  { kind, x, y, width, height }: Furniture,
  off: number,
  { unitsPerTile: tile }: Config,
): readonly Sat[] => {
  const middle = y + height / 2
  switch (kind) {
    // A bit off the middle of its front, as it may stand along a wall
    case "armchair":
      return [
        {
          ...{ down: { x: x + width / 2, y: middle }, facing: "east" },
          beside: { x: x + width + off, y: middle - 1 },
        },
      ]
    // From its two ends, as a table stands close in front of it
    case "settee":
      return [
        { across: x + width / 4, side: x - off },
        { across: x + (3 * width) / 4, side: x + width + off },
      ].map(({ across, side }) => ({
        ...{ down: { x: across, y: middle }, facing: "south" },
        beside: { x: side, y: middle },
      }))
    // A chair at both ends, with the table before it: so from the open side
    case "games":
      return ([y + tile / 2, y + height - tile / 2] as const).map(
        (at, index) => ({
          down: { x: x + width / 2, y: at },
          facing: index === 0 ? "south" : "north",
          beside: { x: x - off, y: at },
        }),
      )
    // From behind, as the counter is before it
    case "barstool":
      return [
        {
          ...{ down: { x: x + width / 2, y: middle }, facing: "north" },
          beside: { x: x + width / 2, y: y + height + off },
        },
      ]
    // A chair at its west and its east, from the side of the counter
    case "bartable":
      return ([x + tile / 2, x + width - tile / 2] as const).map(
        (at, index) => ({
          down: { x: at, y: middle },
          facing: index === 0 ? "east" : "west",
          beside: { x: at, y: y - off },
        }),
      )
    default:
      return []
  }
}

/** The seat with this id, if there is one. */
export const seatWith = (
  { seats, spots = [], barSeats = [] }: World,
  id: string | undefined,
): Seat | undefined =>
  id === undefined
    ? undefined
    : [...seats, ...spots, ...barSeats].find((seat) => seat.id === id)

/** How far, in tiles, a spot to stand at is from the next, */
const APART = 1
/** and from doors, from ways through the room, and from where others stand for something. */
const CLEAR = { doors: 1, ways: 0.5, others: 1 }

/**
 * Where people can stand about in a room, clear of what stands there and of each other,
 * and in nobody's way: not in front of its doors, or on one of these ways or in these
 * areas, or right where one gets up from a seat or uses something.
 */
export const spotsIn = (
  room: RoomMap,
  areas: readonly Rect[],
  taken: readonly Place[],
  config: Config,
): readonly Seat[] => {
  const { unitsPerTile: tile } = config
  const isClear = (spot: Place) =>
    !isStuck(spot, room, config) &&
    !room.doors.some((door) => isNear(spot, door, CLEAR.doors * tile)) &&
    !areas.some((area) => isNear(spot, area, CLEAR.ways * tile)) &&
    !taken.some((other) => distance(spot, other) < CLEAR.others * tile)
  const all = Array.from({ length: Math.floor(room.height / tile) }, (_, row) =>
    Array.from({ length: Math.floor(room.width / tile) }, (_, column) => ({
      x: room.x + (column + 0.5) * tile,
      y: room.y + (row + 0.5) * tile,
    })),
  ).flat()
  const inside = all.filter((spot) =>
    room.floors.some((floor) => isWithin(spot, floor)),
  )
  return inside
    .reduce<readonly Place[]>(
      (spots, spot) =>
        isClear(spot) &&
        !spots.some((other) => distance(spot, other) < APART * tile)
          ? [...spots, spot]
          : spots,
      [],
    )
    .map((spot, i) => ({
      ...{ id: `spot-${i + 1}`, kind: "spot", facing: "south" },
      ...{ down: spot, beside: spot },
    }))
}

/** What one sits on there is called otherwise than the piece of furniture. */
const IN_BAR: Partial<Record<Furniture["kind"], Seat["kind"]>> = {
  barstool: "stool",
  bartable: "barchair",
}

/** All seats of a room that one can stand beside. */
export const seatsIn = (room: RoomMap, config: Config): readonly Seat[] => {
  const off = config.playerHalfSize + 1
  const counted = new Map<Furniture["kind"], number>()
  return room.furniture.flatMap((piece) =>
    seatsOf(piece, off, config).flatMap((sat): Seat[] => {
      const number = (counted.get(piece.kind) ?? 0) + 1
      counted.set(piece.kind, number)
      const kind = IN_BAR[piece.kind] ?? (piece.kind as Seat["kind"])
      return isStuck(sat.beside, room, config)
        ? []
        : [{ id: `${kind}-${number}`, kind, ...sat }]
    }),
  )
}

/** Where the coffee machine of a room is, if there is one to stand beside. */
export const coffeeIn = (
  room: RoomMap,
  config: Config,
): CoffeeSpot | undefined => {
  const machine = room.fixtures.find(({ type }) => type === "coffee")
  if (!machine) return undefined
  const { id, x, y, width, height } = machine
  const off = config.playerHalfSize + 1
  const middle = { x: x + width / 2, y: y + height / 2 }
  // From its side, where nobody hides it who looks from the front
  const beside = [
    { x: x - off, y: middle.y },
    { x: x + width + off, y: middle.y },
    { x: middle.x, y: y + height + off },
  ].find((spot) => !isStuck(spot, room, config))
  return beside && { machine: id, beside }
}
