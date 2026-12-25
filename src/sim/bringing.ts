import type { Config } from "./config"
import { luggageSizeOf, pieceOf } from "./luggage"
import type { GameState, Guest, Loose } from "./state"
import { isOverlapping, type Rect, type World } from "./world"

/*
 * What becomes of the luggage of guests. They put it down in the lobby as they come in, and
 * take it along as they leave, wherever it is by then. So none is ever left behind.
 */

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

/** Whether a guest stands where luggage is put down as one comes in. */
const isByLuggage = (world: World, { plan, place }: Guest) =>
  plan === "comeIn" &&
  place.x === world.luggage?.beside.x &&
  place.y === world.luggage.beside.y

/**
 * The luggage after guests have walked: put down by who has come in with it, in the hands
 * of who leaves, and gone with who has left.
 */
export const stepLuggage = (
  world: World,
  { luggage, guests }: Pick<GameState, "luggage" | "guests">,
  config: Config,
): GameState["luggage"] =>
  Object.entries(luggage).reduce((all, [id, at]) => {
    const owner = pieceOf(id)?.owner
    const guest = guests.find((each) => each.id === owner)
    if (!guest) {
      const { [id]: _, ...others } = all
      void _
      return others
    }
    const isHeld = at.kind === "carried" && at.by === guest.id
    if (guest.plan === "leave" && !isHeld)
      return { ...all, [id]: { kind: "carried", by: guest.id } }
    return isHeld && isByLuggage(world, guest)
      ? putInLobby(world, all, id, config)
      : all
  }, luggage)
