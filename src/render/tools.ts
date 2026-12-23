import { Group, Vector3, type Mesh } from "three"
import type { Tool, ToolKind } from "./poses"

/**
 * Makes a mesh of each part of every tool: its foot, which is at work, and its
 * handle. All of those share their shapes.
 */
export type MakeTools = () => Readonly<
  Record<ToolKind, Readonly<Record<"foot" | "handle", Mesh>>>
>

const UP = new Vector3(0, 1, 0)

export type Tools = ReturnType<typeof createTools>

/** What someone can have in their hands for a job, seen only while they do. */
export const createTools = (make: MakeTools) => {
  const tools = make()
  const kinds = Object.keys(tools) as ToolKind[]
  const group = new Group()
  for (const kind of kinds) {
    const { foot, handle } = tools[kind]
    foot.add(handle)
    group.add(foot)
  }
  const way = new Vector3()
  return {
    /** In the space of whoever has them. */
    group,
    nameAfter(id: string) {
      for (const kind of kinds) tools[kind].foot.name = `${id}: ${kind}`
    },
    show(tool: Tool | null) {
      for (const kind of kinds) tools[kind].foot.visible = kind === tool?.kind
      if (!tool) return
      const { foot, handle } = tools[tool.kind]
      foot.position.copy(tool.foot)
      way.copy(tool.grip).sub(tool.foot)
      handle.scale.y = way.length()
      handle.quaternion.setFromUnitVectors(UP, way.normalize())
    },
  }
}
