import { bedOf } from "@/src/sim/beds"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config, type InnItemId } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { fridayNight } from "./saturday"

/*
 * What is loud in the inn, and who sleeps near it: for tests of racket.ts.
 */

/** Everybody asleep, and nobody near anything, with this for the inn. */
export const asleepWith = (
  innOwns: readonly InnItemId[],
  change: Partial<GameState> = {},
): GameState => {
  const night = fridayNight(world)
  const far = world.guestRooms["room-5"].hallwayEntrance
  return {
    ...{ ...night, innOwns },
    players: night.players.map((each) => ({ ...each, place: far })),
    ...change,
  }
}

/** The rooms whose beds are within so many tiles of a place, and all others. */
export const roomsBy = (at: Place, tiles: number) => {
  const all = Object.keys(world.guestRooms)
  const near = all.filter((room) => {
    const bed = middleOf(bedOf(world, room)!)
    const far = Math.hypot(bed.x - at.x, bed.y - at.y)
    return far <= tiles * CONFIG.unitsPerTile
  })
  return { near, far: all.filter((room) => !near.includes(room)) }
}

export const wait = (start: GameState, minutes: number, config = CONFIG) => {
  let state = start
  for (let i = 0; i < stepsIn(minutes, config); i += 1)
    state = frozenTick(world, state, {}, config)
  return state
}

/** The same config, in which something loud wakes everybody near it, or nobody. */
export const wakingBy = (id: "fasterWasher", percent: number): Config => ({
  ...CONFIG,
  innShop: {
    ...CONFIG.innShop,
    [id]: {
      ...CONFIG.innShop[id],
      loud: { ...CONFIG.innShop[id].loud, percent },
    },
  },
})
