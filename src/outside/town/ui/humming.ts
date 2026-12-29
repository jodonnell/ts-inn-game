import type { MapId, TwistedId } from "@/src/outside/combat/sim/yard/arena"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { movesIn } from "@/src/outside/town/sim/map/twisted"
import { planOf } from "@/src/outside/town/sim/map/plans"
import type { HouseId, Piece } from "@/src/outside/town/sim/map/kinds"
import { TILE } from "@/src/outside/town/sim/place"
import { pumpNoise } from "@/src/outside/town/sim/pumping"
import type { Night } from "@/src/outside/town/sim/state"
import { mapOf } from "@/src/outside/town/sim/theMap"

/* What the places of the town are heard by from afar, all night. */

/** Something that is heard all the time, and where it is in tiles. */
export type Hum = Readonly<{
  what: "neon" | "jukebox" | "tubes" | "pump"
  x: number
  z: number
}>

const middle = ({ x, y, width, depth }: Piece) => ({
  x: x + width / 2,
  z: y + depth / 2,
})

const lastingIn = (map: MapId | undefined): readonly Hum[] => {
  const plan = planOf(map)
  const { houses, things } = plan
  /** Where it is by now, if the places of the town change theirs. */
  const placed = (hum: Hum): Hum => {
    const at = plan.twists?.blocks.findIndex((block) =>
      isInPiece(block, { x: hum.x, y: hum.z }),
    )
    if (at === undefined || at < 0) return hum
    const { x, y } = movesIn(map as TwistedId)[at]
    return { ...hum, x: hum.x + x, z: hum.z + y }
  }
  const house = (id: HouseId) => houses.filter((each) => each.id === id)
  return [
    ...house("diner").map((each) => ({
      ...{ what: "neon" as const, ...middle(each) },
      // Its tubes are along the front.
      z: each.y + each.depth,
    })),
    ...house("canopy").map((each) => ({
      ...{ what: "tubes" as const, ...middle(each) },
    })),
    ...things
      .filter(({ kind }) => kind === "jukebox")
      .map((each) => ({ what: "jukebox" as const, ...middle(each) })),
  ].map(placed)
}
const lasting = new Map<MapId | undefined, readonly Hum[]>()

export const hummingIn = (
  map: MapId | undefined,
  night: Night | undefined,
): readonly Hum[] => {
  if (!lasting.has(map)) lasting.set(map, lastingIn(map))
  const all = lasting.get(map)!
  if (!night?.pump) return all
  return [
    ...all,
    ...pumpNoise(mapOf(map), night).map(({ x, y }) => ({
      ...{ what: "pump" as const, x: x / TILE, z: y / TILE },
    })),
  ]
}
