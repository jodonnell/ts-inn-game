import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import { OLD_TOWN } from "./oldTown"
import type { Plan } from "./plan"
import { REFUGE_TOWN } from "./refuge"
import { ROADSIDE } from "./roadside"
import { TWISTED_TOWN } from "./twisted"

/** The town that is played now, or another one if that is asked for. */
export const planOf = (map: MapId | undefined): Plan =>
  map === undefined
    ? ROADSIDE
    : map === "old"
      ? OLD_TOWN
      : map === "refuge"
        ? REFUGE_TOWN
        : TWISTED_TOWN
