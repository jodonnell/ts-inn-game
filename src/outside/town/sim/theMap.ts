import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { TownMap } from "./place"
import { playedOn } from "./map/played"
import { planOf } from "./map/plans"
import type { Town } from "./map/town"

const played = new Map<MapId | undefined, ReturnType<typeof playedOn>>()
/** Each is made once, when it is first asked for. */
const playedOf = (map: MapId | undefined) => {
  const known = played.get(map) ?? playedOn(planOf(map))
  played.set(map, known)
  return known
}

/** The map that is played, or the one that is asked for. */
export const mapOf = (map?: MapId): TownMap => playedOf(map).map
/** The same, to draw it by. */
export const playedTownOf = (map?: MapId): Town => playedOf(map).town

/** The map that is played unless another one is asked for. */
export const TOWN: TownMap = mapOf()
