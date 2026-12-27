import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import { OLD_TOWN } from "./oldTown"
import type { Plan } from "./plan"
import { ROADSIDE } from "./roadside"

/** The town that is played now, or the old one if that is asked for. */
export const planOf = (map: MapId | undefined): Plan =>
  map === "old" ? OLD_TOWN : ROADSIDE
