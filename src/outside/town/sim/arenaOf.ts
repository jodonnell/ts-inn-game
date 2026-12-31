import type { Arena, MapId } from "@/src/outside/combat/sim/yard/arena"
import { arenasOf } from "./arenas"
import { mapOf } from "./theMap"

/** The street of the town, where nobody comes in waves. */
export const arenaOf = (map?: MapId): Arena => arenasOf(mapOf(map)).ways
