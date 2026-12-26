import { bedOf, offOf, wayToBed } from "./beds"
import { isAtHome } from "./bringing"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import { roomsInView } from "./doors"
import { luggageIn } from "./litter"
import {
  luggageKindOf,
  luggageSizeOf,
  pieceOf,
  type LuggageKind,
} from "./luggage"
import { isBusy } from "./minding"
import type { GameState, Guest } from "./state"
import { leadsThrough, widerBy } from "./ways"
import {
  isOverlapping,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * What guests do with their luggage once a player has put it down in their room: while they
 * are up there with nothing better to do they put it away, one piece after another, at the
 * foot of the bed or by a wall, and unpack it. Nobody sees them do so, as they wait until
 * no player looks in. On their last day it is packed again. Whether a piece is unpacked is
 * worked out from where it lies, and never kept.
 */

const known = new WeakMap<World, Map<string, readonly Place[]>>()

const findSpots = (
  world: World,
  room: string,
  kind: LuggageKind,
  config: Config,
): readonly Place[] => {
  const { floors, furniture, fixtures, doors, walls, scenery, bin, markers } =
    world.rooms[room]
  const { guestDestination, atDesk } = world.guestRooms[room]
  const [floor] = floors
  const { width, height } = config.luggage.sizes[kind]
  const { unitsPerTile: tile } = config
  const off = offOf(config)
  const bed = bedOf(world, room)
  const beside = wayToBed(world, {}, room, guestDestination, config)?.beside
  const inTheWay: readonly Rect[] = [
    ...[...furniture, ...fixtures, ...walls, ...scenery.standing],
    ...(bin ? [bin] : []),
    ...doors.map((door) => widerBy(tile, door)),
  ]
  // Where they go from the middle of the room
  const goals = [atDesk, beside, ...Object.values(markers)].filter(
    (goal) => goal !== undefined,
  )
  const isClear = (spot: Place) => {
    const area = { ...spot, width, height }
    const around = widerBy(off, area)
    return (
      !inTheWay.some((each) => isOverlapping(each, area)) &&
      !goals.some((goal) => leadsThrough(guestDestination, goal, around))
    )
  }
  const along = (from: number, to: number) => {
    const every = tile / 4
    const count = Math.max(0, Math.floor((to - from) / every) + 1)
    return Array.from({ length: count }, (_, i) => from + i * every)
  }
  const east = floor.x + floor.width - width
  const south = floor.y + floor.height - height
  const across = along(floor.x, east)
  const down = along(floor.y, south)
  return [
    ...(bed
      ? along(bed.x, bed.x + bed.width - width).map((x) => ({
          ...{ x, y: bed.y + bed.height },
        }))
      : []),
    ...down.map((y) => ({ x: east, y })),
    ...across.toReversed().map((x) => ({ x, y: south })),
    ...down.map((y) => ({ x: floor.x, y })),
  ].filter(isClear)
}

/** Where luggage of a kind can be put away in a guest room, by its corner, the best first. */
export const tidySpotsIn = (
  world: World,
  room: string,
  kind: LuggageKind,
  config: Config,
): readonly Place[] => {
  const spots = known.get(world) ?? new Map<string, readonly Place[]>()
  known.set(world, spots)
  const name = `${kind} in ${room}`
  const found = spots.get(name) ?? findSpots(world, room, kind, config)
  spots.set(name, found)
  return found
}

type Belongings = Pick<GameState, "luggage" | "guests">

/** Whether a guest has settled in for longer, and doesn't pack yet. */
const isSettled = ({ plan, asksDown, checkOutAt }: Guest) =>
  plan !== "leave" &&
  plan !== "bringKey" &&
  plan !== "checkOut" &&
  asksDown === undefined &&
  checkOutAt === undefined

/** Whether a piece of luggage has been put away and unpacked by its guest. */
export const isUnpacked = (
  world: World,
  { luggage, guests }: Belongings,
  id: string,
  config: Config,
): boolean => {
  const at = luggage[id]
  if (at.kind !== "floor") return false
  const owner = guests.find((guest) => guest.id === pieceOf(id)?.owner)
  if (!owner || owner.room === null || !isSettled(owner)) return false
  return tidySpotsIn(world, owner.room, luggageKindOf(id), config).some(
    ({ x, y }) => x === at.x && y === at.y,
  )
}

/** The luggage with one more piece of a guest put away, if any isn't and there is room. */
const putAway = (
  world: World,
  state: Belongings,
  room: string,
  owner: string,
  config: Config,
): GameState["luggage"] => {
  const lying = Object.keys(world.rooms)
    .filter((each) => isAtHome(world, each, room))
    .flatMap((each) => luggageIn(world, state, each, config))
  const next = lying.find(
    ({ id }) =>
      pieceOf(id)?.owner === owner && !isUnpacked(world, state, id, config),
  )
  if (!next) return state.luggage
  const size = luggageSizeOf(next.id, config)
  const spot = tidySpotsIn(world, room, luggageKindOf(next.id), config).find(
    (each) =>
      !lying.some(
        (other) => other !== next && isOverlapping({ ...each, ...size }, other),
      ),
  )
  if (!spot) return state.luggage
  return { ...state.luggage, [next.id]: { kind: "floor", ...spot } }
}

/** The luggage after a step, in which guests may have put some of theirs away. */
export const stepUnpacking = (
  world: World,
  state: GameState,
  config: Config,
): GameState["luggage"] => {
  const { step, guests, players, doors } = state
  if (step % stepsIn(config.luggage.unpacksEvery, config) !== 0)
    return state.luggage
  const isSeen = (room: string) =>
    players.some(
      ({ away, place }) =>
        !away &&
        roomsInView(world, doors, roomAt(world, place)).some((each) =>
          isAtHome(world, each, room),
        ),
    )
  return guests.reduce((luggage, guest) => {
    const { id, room, plan, doing, place } = guest
    const isIdle = doing === "reading" || doing === "working"
    return room !== null &&
      plan === "stay" &&
      isIdle &&
      isSettled(guest) &&
      roomAt(world, place) === room &&
      !isBusy(state, guest, config) &&
      !isSeen(room)
      ? putAway(world, { luggage, guests }, room, id, config)
      : luggage
  }, state.luggage)
}
