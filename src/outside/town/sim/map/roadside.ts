import { VIEWS } from "./forest"
import type { TownThing } from "./kinds"
import { EXTENT, lakesideAt } from "./lakeside"
import { isInPiece } from "./places"
import type { Plan } from "./plan"
import { NORTH_OF_HIGHWAY } from "./roadsideTown"

/** The highway, the inn and the lake, right where the forest ends in the south. */
const { ground, things, places, posts, ...inn } = lakesideAt({
  ...{ x: 0, y: NORTH_OF_HIGHWAY.size.depth },
})
const { size, ...town } = NORTH_OF_HIGHWAY

/** A fir at the edge of the lakeside that stands before what is to be seen. */
const hides = ({ kind, x, y }: TownThing) =>
  kind === "pine" && VIEWS.some((view) => isInPiece(view, { x, y }))

/** A town in the woods along the highway: the inn by the lake, a diner and a gas station. */
export const ROADSIDE: Plan = {
  ...{ ...town, ...inn },
  size: { width: size.width, depth: size.depth + EXTENT.depth },
  ground: [...town.ground, ...ground],
  things: [...town.things, ...things.filter((each) => !hides(each))],
  // What is north of the highway counts first.
  places: [...town.places, ...places],
  posts: [...town.posts, ...posts],
  ...{ bars: [], isQuiet: true },
}
