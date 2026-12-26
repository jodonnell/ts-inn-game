import type { Picture } from "@/src/render/gameView"
import { viewFrom } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"
import {
  createGame,
  type GameState,
  type Guest,
  type Player,
} from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { worldOf } from "@/src/sim/wings"
import { inRoom } from "../places"
import { dusted } from "../dusted"

/*
 * Moments of a game in the real inn, for what is shown over it.
 */

/** A spot in a room, in tiles. */
export const at = (room: string, x: number, y: number): Place =>
  inRoom(room, { x: x * CONFIG.unitsPerTile, y: y * CONFIG.unitsPerTile })

/** Near the first door, which is all there is to use. */
export const BY_DOOR = at("hallway", 9, 7.5)
/** Near the guest, and nothing else. */
export const BY_GUEST = at("lobby", 6.3, 8.9)
/** Across the desk from the guest. */
export const BEHIND_DESK = at("lobby", 5, 6.5)
/** Right under the hook of a room's key */
const byHookOf = (room: string): Place => {
  const { x, width } = innWorld.guestRooms[room].keySlot
  return { x: x + width / 2, y: at("lobby", 0, 4.6).y }
}
export const BY_HOOK_3 = byHookOf("room-3")
export const BY_HOOK_1 = byHookOf("room-1")
/** Near nothing. */
export const IN_HALLWAY = at("hallway", 18, 9.3)
export const IN_LOBBY = at("lobby", 10, 11)
export const IN_ROOM_1 = at("room-1", 9, 12)
/** In front of the manager's door, which is all there is to use. */
export const BY_MANAGER_DOOR = at("lobby", 3, 4.6)
/** Near nothing. */
export const IN_MANAGER_ROOM = at("manager-room", 4.4, 7.2)
/** Near the bed that nobody has made, and nothing else. */
export const BY_BED = at("room-1", 13.875, 9.875)

/** A patch of mud in front of the first door, and near it. */
export const MUD = {
  ...at("hallway", 8.6, 7.2),
  ...{ id: "mud-1", width: 2400, height: 1200, work: 0 },
}

type Someone = Omit<Player, "id">

/**
 * The walk-in under another name, as any guest who asks for a room: the first one
 * never leaves, and there is less to say to them. See firstGuest.ts.
 */
export const anyGuestOf = ({ guests: [walkIn] }: GameState): Guest => ({
  ...walkIn,
  id: "gus",
})

/**
 * A new game with each player somewhere, and clean floors, changed as given.
 */
export const gameWith = (
  players: Readonly<Record<string, Someone>>,
  change: Partial<GameState> = {},
): GameState => ({
  ...createGame(innWorld, { seed: 1, players: [] }),
  players: Object.entries(players).map(([id, player]) => ({ id, ...player })),
  mud: [],
  ...dusted(innWorld),
  ...change,
})

/** How a player sees a state, or the way to it from the one before. */
export const pictureOf = (
  current: GameState,
  playerId = "ann",
  { previous = current, alpha = 1, width = 1440, height = 900 } = {},
): Picture => {
  const { place } = current.players.find(({ id }) => id === playerId)!
  return {
    frame: { previous, current, alpha },
    view: viewFrom(worldOf(innWorld, current), place, { width, height }),
  }
}
