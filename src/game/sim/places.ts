import type { Config } from "@/src/sim/config"
import { generatorIn } from "@/src/sim/power"
import type { Seat } from "@/src/sim/seats"
import { isStuck } from "@/src/sim/walking"
import { frontDoorOf, insideFrontDoor } from "@/src/sim/ways"
import { TOWN_CONFIG } from "./config"
import {
  findRoom,
  placeOf,
  roomAt,
  type Furniture,
  type Place,
  type World,
} from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import type { Rect } from "@/src/shared/sim/places"

/* Where in the inn what has to do with the town is, worked out from what stands there. */

const isFree = (world: World, room: string, place: Place, config: Config) =>
  findRoom(world, place) === room && !isStuck(place, world.rooms[room], config)

/** Beside something, where one can stand: before it, or at another side. */
const besideOf = (
  world: World,
  room: string,
  thing: Rect,
  config: Config,
): Place | null => {
  const off = config.playerHalfSize + 1
  const { x, y } = middleOf(thing)
  const all = [
    { x, y: thing.y + thing.height + off },
    { x: thing.x + thing.width + off, y },
    { x: thing.x - off, y },
    { x, y: thing.y - off },
  ].map((each) => ({ x: Math.round(each.x), y: Math.round(each.y) }))
  return all.find((each) => isFree(world, room, each, config)) ?? null
}

/** Where each player gets up in the morning, one after another. */
export const besideBeds = ({ rooms }: World): readonly Place[] =>
  ["by-bed", "by-daybed"].flatMap((marker) =>
    Object.entries(rooms).flatMap(([room, { markers }]) =>
      Object.hasOwn(markers, marker) ? [placeOf(rooms, { room, marker })] : [],
    ),
  )

/** The piece of furniture of this kind, and the room that it is in, if there is one. */
export const pieceIn = (
  { rooms }: Pick<World, "rooms">,
  kind: Furniture["kind"],
): Readonly<{ room: string; area: Rect }> | null => {
  for (const [room, { furniture }] of Object.entries(rooms)) {
    const area = furniture.find((each) => each.kind === kind)
    if (area) return { room, area }
  }
  return null
}

/** Where the baker stands at work, and where the bread is taken from. */
export const bakesAt = (world: World, config: Config): Place | null => {
  const room = world.kitchen
  if (room === undefined) return null
  const board = world.rooms[room].furniture.find(({ kind }) => kind === "board")
  return board ? besideOf(world, room, board, config) : null
}

/** Where the chef stands at work: at the cooker, */
export const cooksAt = (world: World, config: Config): Place | null => {
  const cooker = pieceIn(world, "cooker")
  return cooker && besideOf(world, cooker.room, cooker.area, config)
}

/** and where as he sets out what he has made, at the table in the lobby. */
export const setsOutAt = (world: World, config: Config): Place | null => {
  const lobby = roomAt(world, world.desk)
  const table = world.rooms[lobby].furniture.find(
    ({ kind }) => kind === "table",
  )
  return table ? besideOf(world, lobby, table, config) : null
}

/** Where one stands who gets something out of the generator, or null in an inn without one. */
export const besideGenerator = (world: World, config: Config): Place | null => {
  const found = generatorIn(world)
  return found && besideOf(world, found.room, found.area, config)
}

/** The seats of the lobby that one sits on. */
export const lobbySeats = (world: World): readonly Seat[] => {
  const lobby = roomAt(world, world.desk)
  return world.seats.filter(
    ({ kind, beside }) => kind !== "spot" && findRoom(world, beside) === lobby,
  )
}

/** Where players stand who come in by the front door, one beside the other. */
export const insideDoor = (world: World, config: Config): readonly Place[] => {
  const inside = insideFrontDoor(world)
  if (!inside) return []
  const { unitsPerTile } = config
  return [0, -1, 1]
    .map((dx) => ({ ...inside, x: inside.x + dx * unitsPerTile }))
    .filter((each) => isFree(world, roomAt(world, inside), each, config))
}

/** How far the step before the front door goes out from the wall, in tiles. */
const STEP = 0.35

/** The step before the front door with the doorway, which is all there is of the outside in there. */
export const doorstepOf = (world: World): Rect | null => {
  const door = frontDoorOf(world)
  if (!door?.doorway) return null
  const { x, y, width, height } = door.doorway
  const out = Math.round(STEP * TOWN_CONFIG.unitsPerTile)
  return { x, y: y - out, width, height: height + out }
}

/** Inside, on both sides of the front door, and a step further in: what hangs there is for who goes out. */
export const besideDoor = (world: World, config: Config): readonly Place[] => {
  const lobby = roomAt(world, world.desk)
  const out = world.wayOut && roomAt(world, world.wayOut)
  const door = world.rooms[lobby].doors.find(({ to }) => to.room === out)
  if (!door) return []
  const { x, y } = middleOf(door)
  const tile = config.unitsPerTile
  const along = (all: readonly number[], dy = 1.2) =>
    all.map((dx) => [dx, dy] as const)
  return [
    along([-2, -3, -4]),
    along([2, 3, 4]),
    // On the way in from there, before one comes to the desk or to a seat
    along([1, 0, -1], 3),
  ].flatMap((side) => {
    const place = side
      .map(([dx, dy]) => ({
        x: Math.round(x + dx * tile),
        y: Math.round(y + dy * tile),
      }))
      .find((each) => isFree(world, lobby, each, config))
    return place ? [place] : []
  })
}
