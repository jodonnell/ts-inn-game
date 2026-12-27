import { EXTENT, lakesideAt } from "./lakeside"
import { moved } from "./part"
import type { Plan } from "./plan"
import { NORTH_OF_HIGHWAY } from "./roadsideTown"
import { standing } from "./things"

/** The highway, the inn and the lake, right where the forest ends in the south. */
const { ground, things, places, posts, ...inn } = lakesideAt({
  ...{ x: 0, y: NORTH_OF_HIGHWAY.size.depth },
})
const { size, ...town } = NORTH_OF_HIGHWAY

/** What was left standing on the highway, as cover on the way over. */
const COVER = standing([
  ["car", 58, 2.4, 3.8, 1.8],
  ["van", 74, 6, 4.4, 2],
  ["car", 96, 3, 3.8, 1.8],
]).map((thing) => moved(thing, inn.lakeside))

/** A town in the woods along the highway: the inn by the lake, a diner and a gas station. */
export const ROADSIDE: Plan = {
  ...{ ...town, ...inn },
  size: { width: size.width, depth: size.depth + EXTENT.depth },
  ground: [...town.ground, ...ground],
  things: [...town.things, ...things, ...COVER],
  places: [...town.places, ...places],
  posts: [...town.posts, ...posts],
  ...{ bars: [], isQuiet: true },
}
