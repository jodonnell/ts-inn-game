import type { Object3D } from "three"
import type { Point } from "@/src/shared/sim/places"
import { turned, wayOf } from "@/src/outside/combat/sim/yard/geometry"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { createFades } from "./fades"
import { createFog, type Viewer } from "./fog"

/*
 * What the picture of a fight has besides when one goes out: one sees only what is before
 * one.
 */

/** A friend's aim comes in steps, and is drawn so much of the way to it in a second. */
const FOLLOWS = 0.05

export const createRaidView = (arena: Arena) => {
  const fog = createFog(arena)
  const fades = createFades()
  const aims = new Map<string, number>()
  let passed = 0

  return {
    cover: (scene: Object3D) => fog.cover(scene),
    /** Those who see, where they are drawn, so many seconds after the last picture. */
    look(
      viewers: readonly (Viewer & Readonly<{ id: string }>)[],
      now: number,
      seconds: number,
    ) {
      passed = seconds
      const share = 1 - Math.exp(-seconds / FOLLOWS)
      fog.look(
        viewers.map((viewer, i) => {
          const was = aims.get(viewer.id)
          // One's own follows the hand at once.
          const aim =
            i === 0 || was === undefined
              ? viewer.aim
              : was + turned(Math.round(was), Math.round(viewer.aim)) * share
          aims.set(viewer.id, wayOf(Math.round(aim * 16) / 16))
          return { ...viewer, aim }
        }),
        now,
        seconds,
      )
    },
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
