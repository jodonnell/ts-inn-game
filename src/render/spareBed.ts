import type { Material } from "three"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { createTrack } from "./animalTrack"
import { stripBed } from "./beds"
import type { Frame } from "./frame"
import { readyMesh, SHADED } from "./readyMesh"
import type { Here } from "./stage"

/*
 * The spare bed for who has a broken one: on its side, as it goes through doors, with its
 * mattress and quilt strapped on. It points the way it is brought.
 */

export const SPARE_BED = "spare bed"

/** For one, or it would be too large for the hallway. */
const SIZE = { width: 1.15, depth: 1.95 }
/** How far off the floor two carry it, and how far up its front is as one drags it. */
const CARRIED = { lift: 0.16, tip: -0.12, tipLift: 0.11 }

const spareShape = () => {
  const { width, depth } = SIZE
  const shape = stripBed({ x: -width / 2, z: -depth / 2, width, depth })
  shape.rotateZ(Math.PI / 2)
  shape.computeBoundingBox()
  const { min, max } = shape.boundingBox!
  // On the floor, with its middle over the origin
  return shape.translate(-(min.x + max.x) / 2, -min.y, 0)
}

export const createSpareBedView = (
  here: Here,
  config: Config,
  material: Material,
) => {
  const mesh = readyMesh(spareShape(), material, SPARE_BED, SHADED)
  mesh.rotation.order = "YXZ"
  const follow = createTrack(here, config)
  const spareIn = ({ brokenBed }: GameState) =>
    brokenBed && !brokenBed.takes ? brokenBed : null

  return {
    mesh,
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
    ) {
      const { previous, current } = frame
      const now = spareIn(current)
      mesh.visible =
        now !== null && shown.includes(roomAt(here.world, now.spare))
      if (!now) return
      const { spare, heldBy } = now
      const [one, other] = current.players
        .filter(({ id }) => heldBy.includes(id))
        .map(({ place }) => place)
      // Between the two who have it, or towards the one. It lies along the wall at first.
      const ahead = one ?? { ...spare, x: spare.x + 1 }
      const { x, z } = follow(
        ...([frame, spareIn(previous)?.spare ?? spare, spare] as const),
        ...([seconds, ahead] as const),
      )
      const lift = other ? CARRIED.lift : one ? CARRIED.tipLift : 0
      mesh.position.set(x, lift, z)
      const far = [ahead.x - spare.x, ahead.y - spare.y]
      if (Math.hypot(...far) > 0) mesh.rotation.y = Math.atan2(far[0], far[1])
      mesh.rotation.x = one && !other ? CARRIED.tip : 0
    },
  }
}
