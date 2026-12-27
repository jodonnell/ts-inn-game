import { EXTENT, lakesideAt } from "./lakeside"
import { VIEWS } from "./forest"
import type { TownThing } from "./kinds"
import { isInPiece } from "./places"
import type { Plan } from "./plan"
import { NORTH_OF_HIGHWAY } from "./roadsideTown"

const { size, houses, things, ground, places, posts, ...town } =
  NORTH_OF_HIGHWAY
/** The highway and the inn by the lake begin where the forest ends. */
export const LAKESIDE = lakesideAt({ x: 0, y: size.depth })

/** A fir at the edge of the lakeside that stands before a sign. */
const hides = ({ kind, x, y }: TownThing) =>
  kind === "pine" && VIEWS.some((view) => isInPiece(view, { x, y }))

const KINDS = { r: "runner", s: "spitter" } as const

/** What is left of a town in the woods along the highway: so far a diner and a gas station. */
export const ROADSIDE: Plan = {
  ...town,
  ...LAKESIDE,
  size: { width: size.width, depth: size.depth + EXTENT.depth },
  houses,
  ground: [...ground, ...LAKESIDE.ground],
  things: [...things, ...LAKESIDE.things.filter((each) => !hides(each))],
  // What is north of the highway counts first.
  places: [...places, ...LAKESIDE.places],
  posts: [
    ...posts,
    ...LAKESIDE.posts.map(({ place, kind, x, y }, i) => ({
      ...{ id: `${place} ${i}`, kind: KINDS[kind], x, y },
    })),
  ],
  bars: [],
  isQuiet: true,
}
