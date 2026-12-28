import type { BufferGeometry, Mesh } from "three"
import { join } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/** A mesh whose shape is made anew as this changes, and which is gone while there is none. */
export const changing = (
  { meshOf, materialOf }: Stage,
  map: string,
  name: string,
  addTo: { add: (mesh: Mesh) => unknown },
) => {
  let mesh: Mesh | undefined
  let was = ""
  return (is: string, make: () => BufferGeometry[]) => {
    if (is === was) return
    was = is
    const shapes = is === "" ? [] : make()
    if (mesh) mesh.visible = shapes.length > 0
    if (shapes.length === 0) return
    const shape = join(shapes)
    if (!mesh) {
      mesh = meshOf(shape, name, materialOf(map))
      addTo.add(mesh)
      return
    }
    mesh.geometry.dispose()
    mesh.geometry = shape
  }
}
