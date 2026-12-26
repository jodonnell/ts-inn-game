import { needsNoLamp } from "./beds"
import type { Config } from "./config"
import { isPowerOut } from "./power"
import { isNear, nearest } from "./reach"
import type { Bat, GameState } from "./state"
import { isInStreet, roomAt, type Place, type World } from "./world"

/*
 * What a bat in the inn means to everybody else: bat.ts has how it gets about. It flies to
 * the light, so while one is about players can put out the lamps of a room, and light them
 * again. They are all lit once it is gone.
 */

/** What a tap by a lamp does: it lights all lamps of that room, or puts them out. */
export type LampTap = Readonly<{ kind: "lamp"; room: string; lights: boolean }>

/** Whether all who stay in a guest room, or in the one whose bathroom this is, sleep. */
const isDarkForSleep = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  room: string,
): boolean => {
  const own = Object.keys(world.guestRooms).find(
    (each) => each === room || world.guestRooms[each].bathroom === room,
  )
  const staying = guests.filter(
    (guest) => guest.plan === "stay" && guest.room === own,
  )
  return own !== undefined && staying.length > 0 && staying.every(needsNoLamp)
}

/** Whether there is light in a room for a bat to fly to. In the street there always is. */
export const isLampLit = (
  world: World,
  state: Pick<GameState, "bat" | "guests" | "power">,
  room: string,
): boolean => {
  if (world.wayOut && room === roomAt(world, world.wayOut)) return true
  return (
    world.rooms[room].lamps.length > 0 &&
    !isPowerOut(state) &&
    !state.bat?.dark.includes(room) &&
    !isDarkForSleep(world, state, room)
  )
}

/** The lamp that a player can reach from here while a bat is about. */
export const lampTapOf = (
  world: World,
  { bat }: Pick<GameState, "bat">,
  from: Place,
  { bat: { lampTiles }, unitsPerTile }: Config,
): LampTap | null => {
  if (!bat || isInStreet(world, from)) return null
  const room = roomAt(world, from)
  // None gets down to the cellar.
  if (room === world.cellar) return null
  const lamps = world.rooms[room].lamps
    .map(({ x, y }) => ({ x, y, width: 0, height: 0 }))
    .filter((lamp) => isNear(from, lamp, lampTiles * unitsPerTile))
  return lamps.length > 0
    ? { kind: "lamp", room, lights: bat.dark.includes(room) }
    : null
}

/** The wall by the lamp that such a tap is for. */
export const lampAt = (world: World, room: string, from: Place): Place =>
  nearest(
    from,
    world.rooms[room].lamps.map(({ x, y }) => ({ x, y, width: 0, height: 0 })),
  )!

/** The bat, once a player has seen to the lamps of a room. A second finds that done. */
export const seeToLamps = (
  bat: Bat | null,
  { room, lights }: LampTap,
): Bat | null => {
  if (!bat || bat.dark.includes(room) !== lights) return bat
  const others = bat.dark.filter((each) => each !== room)
  return { ...bat, dark: lights ? others : [...others, room] }
}
