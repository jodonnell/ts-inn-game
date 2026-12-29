import type { Object3D } from "three"
import type { Point } from "@/src/shared/sim/places"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { createFades } from "./fades"
import { createFog, type Viewer } from "./fog"

/*
 * What the picture of a fight has besides when one goes out: one sees only what is before
 * one.
 */

export const createRaidView = (arena: Arena) => {
  const fog = createFog(arena)
  const fades = createFades()
  let passed = 0

  return {
    /** All that is asked about what stands in the way goes by this from now on. */
    goOnIn: fog.goOnIn,
    cover: (scene: Object3D) => fog.cover(scene),
    /** From where the player sees, as they are drawn, so many seconds after the last picture. */
    look(viewer: Viewer, now: number, seconds: number) {
      passed = seconds
      fog.look(viewer, now, seconds)
    },
    /** From 0 at night to 1 by day, how light it is where nobody looks. */
    lighten: fog.lighten,
    /** How much of their flashlight is to be seen, from 0 to 1. */
    shine: fog.shine,
    /** Until it is lightened again nothing is darker for not being seen. */
    showAll: fog.showAll,
    keepWithin: fog.keepWithin,
    isInSight: fog.isInSight,
    /** How much is to be seen of somebody at this place, from 0 to 1. */
    shown: (id: string, place: Point) =>
      fades.show(id, fog.isInSight(place), passed),
    keep: fades.keep,
    /** For another try. */
    forget() {
      fades.keep({})
      fog.forget()
    },
    dispose: fog.dispose,
  }
}
export type RaidView = ReturnType<typeof createRaidView>
