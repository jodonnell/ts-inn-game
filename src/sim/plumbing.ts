import type { Config } from "./config"
import { toiletOf } from "./jobs"
import type { Plumber } from "./plumberTalk"
import { isStuck } from "./walking"
import type { Guest } from "./state"
import type { Place, Rect, World } from "./world"

/** Where to stand to work on the toilet of a guest room: in front of it, or beside it. */
export const besideToilet = (
  world: World,
  room: string,
  config: Config,
): Place | null => {
  const toilet = toiletOf(world, room)
  if (!toilet) return null
  const bathroom = world.rooms[world.guestRooms[room].bathroom!]
  const off = config.playerHalfSize + 1
  const { x, y, width, height } = toilet
  const [across, along] = [x + width / 2, y + height / 2]
  const spots = [
    // Clear of a bath that comes right up to it, on either side
    ...[1, -1].map((side) => ({ x: across + side, y: y + height + off })),
    { x: x + width + off, y: along },
    { x: x - off, y: along },
  ]
  return spots.find((spot) => !isStuck(spot, bathroom, config)) ?? null
}

/** Where a plumber goes next, if he goes to any toilet: see plumber.ts. */
export const nextToilet = (
  world: World,
  plumber: Plumber | undefined,
  config: Config,
): Place | null => {
  const room = plumber?.jobs?.rooms[0]
  return room === undefined ? null : besideToilet(world, room, config)
}

/** The toilet that a plumber is working on now, if he is. */
export const toiletWorkedOn = (
  world: World,
  { plumber }: Pick<Guest, "plumber">,
): Rect | undefined => {
  const { rooms: [room] = [], steps = 0 } = plumber?.jobs ?? {}
  return room !== undefined && steps > 0 ? toiletOf(world, room) : undefined
}
