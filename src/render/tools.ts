import { Group, Vector3, type BufferGeometry, type Mesh } from "three"
import type { Tool, ToolKind } from "./poses"

/** Each part of every tool: its foot, which is at work, and its handle. */
type Parts<T> = Readonly<
  Record<ToolKind, Readonly<Record<"foot" | "handle", T>>>
>
export type ToolShapes = Parts<BufferGeometry>
/** Makes a mesh of each part. All of those share their shapes. */
export type MakeTools = () => Parts<Mesh>

/** A mesh of each part of all tools, from their shapes. */
export const toolMeshes = (
  shapes: ToolShapes,
  meshOf: (shape: BufferGeometry, name: string) => Mesh,
) =>
  Object.fromEntries(
    Object.entries(shapes).map(([kind, { foot, handle }]) => [
      kind,
      { foot: meshOf(foot, kind), handle: meshOf(handle, "handle") },
    ]),
  ) as Parts<Mesh>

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
