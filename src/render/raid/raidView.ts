import type { Material, Object3D } from "three"
import type { Point } from "@/src/sim/world"
import type { Raid } from "@/src/sim/raid/state"
import { turned, wayOf } from "@/src/sim/yard/geometry"
import type { Arena } from "@/src/sim/yard/arena"
import { createFades } from "./fades"
import { createFog, type Viewer } from "./fog"
import { createLies } from "./lies"

/*
 * What the picture of a fight has besides when one goes out: one sees only what is before
 * one, and what lies there to be taken.
 */

/** A friend's aim comes in steps, and is drawn so much of the way to it in a second. */
const FOLLOWS = 0.05

export const createRaidView = (arena: Arena, material: Material) => {
  const fog = createFog(arena)
  const fades = createFades()
  const lies = createLies(material)
  const aims = new Map<string, number>()
  let passed = 0

  return {
    lies: lies.group,
    /** What lies there is seen only for as long as somebody looks at it. */
    showLies: (all: Raid["lies"], now: number) =>
      lies.show(all, now, (id, lie) =>
        fades.show(id, fog.isInSight(lie), passed),
      ),
    showEverything: lies.showEverything,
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
    dispose() {
      fog.dispose()
      lies.dispose()
    },
  }
}
export type RaidView = ReturnType<typeof createRaidView>
