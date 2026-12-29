import { Group } from "three"
import { BLOCKS, TWISTED_TOWN } from "@/src/outside/town/sim/map/twisted"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { carouselOf } from "./bigThings"
import { REFUGE_SCENERY } from "./roadsideScenery"
import type { Scenery } from "./scenery"
import { fern, fernsIn } from "./undergrowth"

/** One in so many ferns of a forest as thick as elsewhere: this one is far larger. */
const FEW = 3
const tenth = (tiles: number) => Math.round(tiles * 10) / 10
const { from } = TWISTED_TOWN.twists!
/** It stands still, with its horses. */
const CAROUSEL = (() => {
  const { x, y, width, depth } = TWISTED_TOWN.things.find(
    ({ kind }) => kind === "carousel",
  )!
  return { x: x + width / 2, z: y + depth / 2, wide: width }
})()

/** What the town of the refuge looks like, but only of its blocks, and a forest between them. */
const make = (): Scenery => ({
  ...REFUGE_SCENERY,
  mistyWoods: [],
  createGlow: undefined,
  dressing: [
    {
      ...CAROUSEL,
      make: (tools) =>
        tools.m.at(CAROUSEL, () => carouselOf(tools, CAROUSEL.wide / 2 - 0.3)),
    },
    ...REFUGE_SCENERY.dressing.filter(({ x, z }) =>
      BLOCKS.some(({ area }) => isInPiece(area, { x, y: z })),
    ),
    ...fernsIn(TWISTED_TOWN)
      .filter(({ x, seed }) => x > from && seed % FEW === 0)
      .map((spot) => ({ ...spot, x: tenth(spot.x), z: tenth(spot.z) }))
      .map((spot): Scenery["dressing"][number] => ({
        ...{ x: spot.x, z: spot.z },
        // As if it were a tree, for it to go as a whole where a place comes up.
        make: (tools) =>
          tools.m.with({ stem: tools.m.placeOf([spot.x, 0, spot.z]) }, () =>
            fern(tools, spot),
          ),
      })),
  ],
  createLife: () => ({ group: new Group(), show() {}, dispose() {} }),
})
let made: Scenery | null = null
/** It is made once, when it is first asked for, as it takes a moment. */
export const twistedScenery = () => (made ??= make())
