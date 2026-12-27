import {
  ARENAS,
  type Arena,
  type ArenaId,
  type MapId,
} from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { arenasOf } from "./arenas"
import { townOn } from "./map/town"
import { mapOf } from "./theMap"

/** Any arena, those in the town too. A stroll has another one for each night. */
export const arenaOf = (id: ArenaId, night = 0, map?: MapId): Arena => {
  if (id === "stroll") return townOn(night, map).arena
  // The street of the town, where nobody comes in waves
  return id === "street" ? arenasOf(mapOf(map)).ways : ARENAS[id]
}
/** That in which a fight goes on. */
export const arenaIn = ({
  arena,
  stroll,
  map,
}: Pick<Yard, "arena" | "stroll" | "map">) => arenaOf(arena, stroll?.night, map)
