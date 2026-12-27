import type { Plan } from "./plan"
import { SOUTH_OF_TOWN } from "./roadsideInn"
import { HIGHWAY, NORTH_OF_HIGHWAY } from "./roadsideTown"

/** The dead town along the highway: so far a diner and a gas station. */
export const ROADSIDE: Plan = {
  size: { width: HIGHWAY.width, depth: HIGHWAY.y + SOUTH_OF_TOWN.depth },
  ground: [...NORTH_OF_HIGHWAY.ground, ...SOUTH_OF_TOWN.ground],
  houses: [...NORTH_OF_HIGHWAY.houses, ...SOUTH_OF_TOWN.houses],
  things: [...NORTH_OF_HIGHWAY.things, ...SOUTH_OF_TOWN.things],
  places: [...NORTH_OF_HIGHWAY.places, ...SOUTH_OF_TOWN.places],
  posts: NORTH_OF_HIGHWAY.posts,
  bars: [],
  vaults: NORTH_OF_HIGHWAY.vaults,
  always: {
    // The cold room, the kitchen, and what is on show on the counter
    "shelf 7.4 14.2": "food",
    "fridge 23 14.2": "food",
    "pies 20 21": "food",
    "sack 7.2 18": "flour",
    "cupboard 9.2 18.1": "trophy",
    // In the shop of the gas station, and in the mechanic's locker
    "cupboard 46.2 13.2": "medicine",
    "wardrobe 56 19.2": "painting",
  },
  baker: NORTH_OF_HIGHWAY.baker,
  isQuiet: true,
  door: SOUTH_OF_TOWN.door,
  starts: SOUTH_OF_TOWN.starts,
}
