import { moved, partAt } from "./part"
import type { Plan } from "./plan"
import { SOUTH, SOUTH_PART } from "./roadsideInn"
import { NORTH_OF_HIGHWAY } from "./roadsideTown"

/** Where what is south of the town begins. */
export const SOUTH_AT = { x: 0, y: NORTH_OF_HIGHWAY.size.depth }
const south = partAt(SOUTH_AT, SOUTH_PART)
const { size, houses, things, ground, places, posts, ...town } =
  NORTH_OF_HIGHWAY

/** What is left of a town in the woods along the highway: so far a diner and a gas station. */
export const ROADSIDE: Plan = {
  ...town,
  size: { width: size.width, depth: size.depth + SOUTH.size.depth },
  ground: [...ground, ...south.ground],
  houses: [...houses, ...south.houses],
  things: [...things, ...south.things],
  places: [...places, ...south.places],
  posts: [...posts, ...south.posts],
  bars: [],
  isQuiet: true,
  door: moved(SOUTH.door, SOUTH_AT),
  starts: SOUTH.starts.map((start) => moved(start, SOUTH_AT)),
}
