import type { Material } from "three"
import type { Config } from "@/src/sim/config"
import { basinWithRing, ringIn } from "@/src/sim/ring"
import type { Rect } from "@/src/sim/world"
import { secondsOf, type Frame } from "./frame"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { polished, rod, type Corner3 } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Here } from "./stage"

/*
 * The ring that hops up out of the drain of a basin, to be caught: see ring.ts in
 * src/sim/. It is one mesh, made at the start, and is in view for no longer than that.
 */

const GOLD = 0xffc533
/** Bigger than any ring, to be seen from where the camera is. */
const RADIUS = 0.11
/** How far the middle of the bowl is from the back of a basin's tile, in tiles. */
const BOWL = 0.33
/** How high the drain is, and how far up from it the ring hops. */
const DRAIN = 0.62
const HOPS = 0.75
/** How often it turns over in a second. */
const TURNS = 1.5

/** The middle of the bowl of a basin, on the floor. */
export const bowlOf = (
  { x, y, width }: Rect,
  { unitsPerTile }: Pick<Config, "unitsPerTile">,
) => ({ x: x + width / 2, y: y + BOWL * unitsPerTile })

const makeShape = () =>
  polished(
    rod(
      Array.from({ length: 17 }, (_, i): Corner3 => {
        const round = (i * Math.PI) / 8
        return [RADIUS * Math.sin(round), RADIUS * Math.cos(round), 0]
      }),
      0.028,
      GOLD,
      24,
    ),
  )

export const createRingView = (
  here: Here,
  material: Material,
  config: Config,
) => {
  const mesh = readyMesh(makeShape(), material, "ring in the basin", SHADED)
  return {
    mesh,
    // Its shape goes with those of the rooms: see innScene.ts.
    dispose: () => material.dispose(),
    show(frame: Frame, shown: readonly string[], isCalm: boolean) {
      const ring = ringIn(frame.current)
      const at = basinWithRing(here.world, frame.current)
      const isSeen =
        ring?.up !== undefined && at !== null && shown.includes(at.bathroom)
      mesh.visible = isSeen
      if (!isSeen) return
      const seconds = secondsOf(frame, config)
      const passed = seconds * config.stepsPerSecond - ring.up
      const share = Math.min(1, Math.max(0, passed / config.ring.upSteps))
      // Up fast, a moment in the air, and down
      const height = isCalm ? 1 : 1 - (2 * share - 1) ** 4
      const { x, z } = toSpace(bowlOf(at.basin, config), 0, config)
      mesh.position.set(x, DRAIN + HOPS * height, z)
      mesh.rotation.y = isCalm ? 0.6 : 2 * Math.PI * TURNS * seconds
    },
  }
}
