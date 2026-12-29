import type { BufferGeometry } from "three"
import { folkAt, folkInside } from "@/src/game/render/refuge/folk"
import { inTown } from "@/src/game/sim/refuge/places"
import { isFlying } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Folk } from "@/src/outside/combat/render/yard/looks"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"

const WEST = TURN / 2

/** Who is in the diner besides the players, for this one. Who flies over it sees themselves at the desk. */
export const folkFor = (
  state: SpotterState,
  id: string,
  look: BufferGeometry,
): readonly (Folk & Point)[] => {
  if (!isFlying(state, id)) return folkAt(state)
  const self = {
    ...{ id, look, way: WEST, does: "works" as const },
    ...inTown(state.yard.map, STATION),
  }
  return [...folkInside(state), self]
}
