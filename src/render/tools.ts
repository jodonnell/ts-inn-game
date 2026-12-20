import { Group, Vector3, type Mesh } from "three"
import type { Tool } from "./poses"

/** Makes a mesh of each part of a mop. All of those share their shapes. */
export type MakeTools = () => Readonly<Record<"mop" | "handle", Mesh>>

const UP = new Vector3(0, 1, 0)

export type Tools = ReturnType<typeof createTools>

/** What someone can have in their hands for a job, seen only while they do. */
export const createTools = (make: MakeTools) => {
  const { mop, handle } = make()
  const group = new Group()
  mop.add(handle)
  group.add(mop)
  const way = new Vector3()
  return {
    /** In the space of whoever has them. */
    group,
    nameAfter(id: string) {
      mop.name = `${id}: mop`
    },
    show(tool: Tool | null) {
      mop.visible = tool !== null
      if (!tool) return
      mop.position.copy(tool.foot)
      way.copy(tool.grip).sub(tool.foot)
      handle.scale.y = way.length()
      handle.quaternion.setFromUnitVectors(UP, way.normalize())
    },
  }
}
