import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { leakSpots } from "@/src/sim/leaks"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { rainOn } from "@/src/sim/weather"
import type { Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, fridayNight, HOUR } from "./saturday"

/*
 * A later day on which it rains, and the roof leaks from an hour after that on.
 */

const DAY_OF_LEAKS = 2
const { from, over } = rainOn(DAY_OF_LEAKS, CONFIG)!
export const RAIN = { from, until: over }
export const LEAKS_AT = from + HOUR

/** So many minutes from then on in an empty inn, with a player at each of these places. */
export const leakyDay = (
  minutes: number,
  places: readonly Place[] = [],
): GameState => {
  const players = ["ann", "bob"].slice(0, Math.max(1, places.length))
  const night = at(fridayNight(world, { players }), LEAKS_AT + minutes)
  return {
    ...{ ...night, guests: [], phone: { ...night.phone, calls: [] } },
    keys: Object.fromEntries(Object.keys(night.keys).map((id) => [id, "rack"])),
    maid: { random: 1, day: DAY_OF_LEAKS },
    players: night.players.map((player, i) => {
      const { x, y } = places[i] ?? player.place
      return { ...player, place: { x, y } }
    }),
    troubles: {
      ...{ random: 7, day: DAY_OF_LEAKS, seen: ["roof-leaks"] },
      due: [{ id: "roof-leaks", at: LEAKS_AT }],
    },
  }
}

/** The same with these leaks only, which drip already, and these buckets. */
export const dripping = (
  spots: readonly string[],
  {
    places = [],
    buckets = {},
  }: Readonly<{
    places?: readonly Place[]
    buckets?: GameState["buckets"]
  }> = {},
): GameState => ({
  ...leakyDay(60, places),
  leaks: Object.fromEntries(spots.map((spot) => [spot, 0])),
  buckets,
})

/** The state after so many steps of these inputs. */
export const after = (
  state: GameState,
  steps: number,
  inputs: Inputs = {},
): GameState => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = frozenTick(world, now, inputs)
  return now
}

const spots = leakSpots(world, CONFIG)
/** A spot over a floor of this room, and that over the bed of a guest room. */
export const overFloor = (room: string) =>
  spots.find((spot) => spot.room === room && spot.bed === undefined)!
export const overBed = (room: string) =>
  spots.find((spot) => spot.room === room && spot.bed !== undefined)!

/** A bucket that stands right under a leak, with so much in it. */
export const bucketAt = ({ x, y }: Place, water = 0) => {
  const { width, height } = CONFIG.leaks.bucketSize
  return {
    ...{ kind: "floor" as const, water },
    ...{ x: x - width / 2, y: y - height / 2 },
  }
}
