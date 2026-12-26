import { CONFIG } from "@/src/sim/config"
import { nextWing } from "@/src/sim/shop"
import { tick } from "@/src/sim/tick"
import type { World } from "@/src/sim/world"
import { worldOf } from "@/src/sim/wings"
import { DAY_OPENED, grownInn, grownState } from "./grownInn"

/*
 * The inn right after the first floor above has opened, with the wing that it is over. As in
 * grownInn.ts, nobody stays in it, and all is done but for what they open with.
 */

export const FLOOR = nextWing(grownInn, grownState)!
/** What there is to know of it before. */
export const floor = grownInn.wings![FLOOR]

export const tallState = tick(
  grownInn,
  {
    ...grownState,
    wings: { ...grownState.wings, [FLOOR]: { opensOn: DAY_OPENED } },
  },
  {},
)
export const tallInn = worldOf(grownInn, tallState)

/** The stairs up out of the first room that has any, and the rooms at their ends. */
export const stairsUpIn = (world: World) =>
  Object.entries(world.rooms).flatMap(([room, { stairs = [] }]) =>
    stairs
      .filter(({ leads }) => leads === "up")
      .map((stairs) => ({ stairs, lower: room, upper: stairs.to })),
  )

export const TILE = CONFIG.unitsPerTile
