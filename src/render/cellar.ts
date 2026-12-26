import type { BufferGeometry } from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import type { RoomMap } from "@/src/sim/world"
import { block, cover, mixed } from "./shapes"
import { doorPlaces } from "./walls"

/*
 * The cellar: see src/sim/cellar.ts.
 */

const STEP = { count: 3, deep: 0.32, wide: 1.7, rise: 0.022, color: 0x9a9184 }

/**
 * The steps down from its door. The floor is as high as everywhere, so they are nearly flat:
 * the edge of each is dark, and each is darker than the one over it.
 */
export const stepShapes = (
  room: RoomMap,
  config: Config = CONFIG,
): BufferGeometry[] =>
  room.floors[0].kind !== "cellar"
    ? []
    : doorPlaces(room, config).flatMap(({ middle, wall }) =>
        Array.from({ length: STEP.count }, (_, i) => {
          const at = {
            ...{ x: middle - STEP.wide / 2, width: STEP.wide },
            z: wall + 0.04 + i * STEP.deep,
          }
          const top = (STEP.count - i) * STEP.rise
          const color = mixed(STEP.color, 0x2a2622, 0.22 * i)
          const edge = { ...at, z: at.z + STEP.deep - 0.05, depth: 0.05 }
          return [
            block({ ...at, depth: STEP.deep - 0.05 }, 0, top, color, 0),
            block(edge, 0, top, mixed(color, 0x14110f, 0.75), 0),
          ].map((shape) => cover(shape, "plaster", 0))
        }).flat(),
      )
