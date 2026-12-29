import type { MapId, TwistedId } from "@/src/outside/combat/sim/yard/arena"
import type { TownMap } from "./place"
import { placedOn } from "./map/placed"
import { playedOn } from "./map/played"
import { planOf } from "./map/plans"
import type { Plan } from "./map/plan"
import type { Town } from "./map/town"

const played = new Map<Plan, ReturnType<typeof playedOn>>()
/** Each is made once, when it is first asked for. */
const playedOf = (map: MapId | undefined) => {
  const plan = planOf(map)
  const known = played.get(plan) ?? playedOn(plan)
  played.set(plan, known)
  return known
}

const isTwisted = (map: MapId | undefined): map is TwistedId =>
  map !== undefined && map.startsWith("twisted ")
/** There are too many ways that a twisted one can be to keep them all: these are the last. */
const twisted = new Map<TwistedId, TownMap>()
const KEEPS = 6
const twistedOf = (id: TwistedId): TownMap => {
  const known = twisted.get(id) ?? placedOn(playedOf(id).map, id)
  twisted.delete(id)
  twisted.set(id, known)
  for (const oldest of twisted.keys()) {
    if (twisted.size <= KEEPS) break
    twisted.delete(oldest)
  }
  return known
}

/** The map that is played, or the one that is asked for. */
export const mapOf = (map?: MapId): TownMap =>
  isTwisted(map) ? twistedOf(map) : playedOf(map).map
/** The same, to draw it by. */
export const playedTownOf = (map?: MapId): Town => playedOf(map).town

/** The map that is played unless another one is asked for. */
export const TOWN: TownMap = mapOf()
