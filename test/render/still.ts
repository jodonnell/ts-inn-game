import { BufferGeometry, Mesh, type Object3D } from "three"
import type { Frame } from "@/src/render/frame"
import type { GameState } from "@/src/sim/state"

/** A state as it is drawn while nothing moves. */
export const still = (state: GameState): Frame => ({
  previous: state,
  current: state,
  alpha: 0,
})

const shapesIn = (scene: Object3D) => {
  const found = new Set<BufferGeometry>()
  scene.traverse((object) => {
    if (object instanceof Mesh) found.add(object.geometry as BufferGeometry)
  })
  return found
}

/** Tells which shapes are in a scene that weren't when this was called. */
export const newShapesIn = (scene: Object3D) => {
  const before = shapesIn(scene)
  return () => [...shapesIn(scene)].filter((shape) => !before.has(shape))
}
