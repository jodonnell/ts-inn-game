import type { Config } from "./config"
import { isStuck } from "./walking"
import { insideFrontDoor } from "./ways"
import {
  distance,
  partWay,
  placeOf,
  roomAt,
  type Place,
  type World,
} from "./world"

/*
 * Somebody who comes in from the street, waits in the lobby and leaves again, and is no
 * guest: see mothersBox.ts and otherLobby.ts. Where they are follows from the step, so nothing
 * of that is in the state.
 */

/** From which step on they come, and since which they leave, if they do. */
export type Visit = Readonly<{
  comes: number
  leaves?: number
  /** Somebody else stands where they would wait, so they do so on the other side. */
  isSecond?: boolean
}>

export type Stranger = Readonly<{
  place: Place
  does: "comes" | "waits" | "leaves" | "isGone"
  /** Whether they pass through the front door. */
  isAtDoor: boolean
}>

/** They wait so many tiles beside the way in, */
const ASIDE = 1.4
/** and the front door is open for them for so many steps on either side of it. */
const AT_DOOR = 12

/** Where they wait: beside the way from the front door to the desk. */
export const waitingSpotIn = (
  world: World,
  config: Config,
  isSecond = false,
): Place | null => {
  const inside = insideFrontDoor(world)
  if (!inside) return null
  const room = world.rooms[roomAt(world, inside)]
  const off = Math.round(ASIDE * config.unitsPerTile)
  const free = [off, -off, 2 * off, -2 * off]
    .map((by) => ({ ...inside, x: inside.x + by }))
    .filter((spot) => !isStuck(spot, room, config))
  return free[isSecond ? 1 : 0] ?? inside
}

/** Up to the front door, and from there on inside. */
const wayIn = (world: World, config: Config, isSecond?: boolean) => {
  const { rooms, wayOut, desk } = world
  const spot = waitingSpotIn(world, config, isSecond)
  const inside = insideFrontDoor(world)
  if (!wayOut || !spot || !inside) return null
  const street = roomAt(world, wayOut)
  const out = rooms[roomAt(world, desk)].doors.find(
    ({ to }) => to.room === street,
  )
  return (
    out && [
      { from: wayOut, to: placeOf(rooms, out.to) },
      { from: inside, to: spot },
    ]
  )
}

/** The parts of the way, with how many steps each takes. */
const legsIn = (world: World, config: Config, isSecond?: boolean) =>
  wayIn(world, config, isSecond)?.map(({ from, to }) => ({
    ...{ from, to },
    steps: Math.max(1, Math.ceil(distance(from, to) / config.guestSpeed)),
  }))

/** How many steps they take from the street to where they wait. */
export const stepsInside = (world: World, config: Config): number =>
  (legsIn(world, config) ?? []).reduce((sum, { steps }) => sum + steps, 0)

/** Where they are and what they do in a step, or null before they come. */
export const strangerAt = (
  world: World,
  { comes, leaves, isSecond }: Visit,
  step: number,
  config: Config,
): Stranger | null => {
  const legs = legsIn(world, config, isSecond)
  if (!legs || step < comes) return null
  const [street, lobby] = legs
  const takes = street.steps + lobby.steps
  const gone =
    leaves !== undefined && step >= leaves
      ? takes - (step - leaves)
      : Math.min(takes, step - comes)
  const isLeaving = leaves !== undefined && step >= leaves
  const does = isLeaving
    ? gone <= 0
      ? "isGone"
      : "leaves"
    : gone < takes
      ? "comes"
      : "waits"
  const place =
    gone < street.steps
      ? partWay(street.from, street.to, Math.max(0, gone) / street.steps)
      : partWay(lobby.from, lobby.to, (gone - street.steps) / lobby.steps)
  const isAtDoor = does !== "waits" && Math.abs(gone - street.steps) <= AT_DOOR
  return { place, does, isAtDoor }
}
