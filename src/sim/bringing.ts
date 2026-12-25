import type { Config } from "./config"
import { keyCarriedBy } from "./keys"
import { luggageIn, type Lying } from "./litter"
import { luggageSizeOf, pieceOf } from "./luggage"
import type { GameState, Guest, Loose } from "./state"
import { isOverlapping, type Rect, type World } from "./world"

/*
 * Where the luggage of guests goes. It waits in the lobby, until a player brings each piece
 * to the room of its guest, where it is put down for good. What they do and think of it is
 * in awaiting.ts.
 */

/** The room of a guest who has one and isn't about to leave it. */
const roomOf = ({ plan, room }: Guest) =>
  plan === "bringKey" || plan === "checkOut" || plan === "leave" ? null : room

/** The room that a piece of luggage is to go to, or null for as long as there is none. */
export const goesTo = (
  { guests }: Pick<GameState, "guests">,
  id: string,
): string | null => {
  const owner = guests.find((guest) => guest.id === pieceOf(id)?.owner)
  return owner ? roomOf(owner) : null
}

/** Whether what lies in a room is where it is to go: there, or in the bathroom of it. */
export const isAtHome = ({ guestRooms }: World, room: string, home: string) =>
  room === home || room === guestRooms[home].bathroom

/**
 * The luggage in a room that is still to be brought elsewhere: none that nobody knows yet
 * where to bring, nor any that is where it goes.
 */
export const luggageToBringIn = (
  world: World,
  state: Pick<GameState, "luggage" | "guests">,
  room: string,
  config: Config,
): Lying[] =>
  luggageIn(world, state, room, config).filter(({ id }) => {
    const home = goesTo(state, id)
    return home !== null && !isAtHome(world, room, home)
  })

/**
 * The same that somebody could pick up. A big one takes both hands, so also the one that
 * a key is in.
 */
export const luggageToTakeIn = (
  world: World,
  state: Pick<GameState, "luggage" | "guests" | "keys">,
  room: string,
  playerId: string,
  config: Config,
): Lying[] => {
  const hasKey = keyCarriedBy(state.keys, playerId) !== undefined
  return luggageToBringIn(world, state, room, config).filter(
    ({ kind }) => !(hasKey && kind === "suitcase"),
  )
}

/** The places for luggage in the lobby, each the size of a tile, in rows. */
const spotsIn = (area: Rect, { unitsPerTile: tile }: Config): Rect[] => {
  const [across, down] = [area.width / tile, area.height / tile].map(Math.floor)
  return Array.from({ length: across * down }, (_, i) => ({
    x: area.x + (i % across) * tile,
    y: area.y + Math.floor(i / across) * tile,
    ...{ width: tile, height: tile },
  }))
}

/**
 * The luggage with one more piece down in the lobby: in the first place there that is free,
 * or if none is, on top of what is in one of them.
 */
export const putInLobby = (
  world: World,
  luggage: GameState["luggage"],
  id: string,
  config: Config,
): GameState["luggage"] => {
  if (!world.luggage) return luggage
  const spots = spotsIn(world.luggage.area, config)
  const lying = Object.entries(luggage).flatMap(([each, at]): Rect[] =>
    at.kind === "floor" && each !== id
      ? [{ x: at.x, y: at.y, ...luggageSizeOf(each, config) }]
      : [],
  )
  const spot =
    spots.find((each) => !lying.some((other) => isOverlapping(each, other))) ??
    spots[lying.length % spots.length]
  const { width, height } = luggageSizeOf(id, config)
  const down: Loose = {
    kind: "floor",
    x: spot.x + Math.floor((spot.width - width) / 2),
    y: spot.y + Math.floor((spot.height - height) / 2),
  }
  return { ...luggage, [id]: down }
}
