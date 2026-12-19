import { Group, Vector3, type Mesh } from "three"
import type { Tool } from "./poses"

/** Makes a mesh of each tool's shape. They all share those. */
export type MakeTools = () => Readonly<Record<Tool["kind"] | "handle", Mesh>>

const UP = new Vector3(0, 1, 0)

export type Tools = ReturnType<typeof createTools>

/** What someone can have in their hands for a job, of which at most one is seen. */
export const createTools = (make: MakeTools) => {
  const tools = make()
  const group = new Group()
  tools.mop.add(tools.handle)
  group.add(tools.mop, tools.bucket)
  const way = new Vector3()
  return {
    /** In the space of whoever has them. */
    group,
    nameAfter(id: string) {
      tools.mop.name = `${id}: mop`
      tools.bucket.name = `${id}: bucket`
    },
    show(tool: Tool | null) {
      tools.mop.visible = tool?.kind === "mop"
      tools.bucket.visible = tool?.kind === "bucket"
      if (tool?.kind === "mop") {
        const { foot, grip } = tool
        tools.mop.position.copy(foot)
        way.copy(grip).sub(foot)
        tools.handle.scale.y = way.length()
        tools.handle.quaternion.setFromUnitVectors(UP, way.normalize())
      } else if (tool) {
        tools.bucket.position.copy(tool.at)
        tools.bucket.scale.setScalar(tool.size)
      }
    },
  }
}
