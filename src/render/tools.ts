import { Group, Matrix4, Vector3, type BufferGeometry, type Mesh } from "three"
import { MOST_DROPS, type Tool, type ToolKind } from "./jobPoses"

/** Each part of every tool: its foot, which is at work, and its handle. */
type Parts<T> = Readonly<
  Record<ToolKind, Readonly<Record<"foot" | "handle", T>>>
>
export type ToolShapes = Readonly<{
  parts: Parts<BufferGeometry>
  /** Of water that is thrown about. */
  drop: BufferGeometry
}>
/** Makes a mesh of each part, and of each drop. All of those share their shapes. */
export type MakeTools = () => Readonly<{
  parts: Parts<Mesh>
  drops: readonly Mesh[]
}>

/** A mesh of each part of all tools and of each drop, from their shapes. */
export const toolMeshes = (
  { parts, drop }: ToolShapes,
  meshOf: (shape: BufferGeometry, name: string) => Mesh,
): ReturnType<MakeTools> => ({
  parts: Object.fromEntries(
    Object.entries(parts).map(([kind, { foot, handle }]) => [
      kind,
      { foot: meshOf(foot, kind), handle: meshOf(handle, "handle") },
    ]),
  ) as Parts<Mesh>,
  drops: Array.from({ length: MOST_DROPS }, () => {
    const mesh = meshOf(drop, "drop")
    // It would look like mud.
    mesh.castShadow = false
    return mesh
  }),
})

const UP = new Vector3(0, 1, 0)

/** How high and how wide something is that is squashed, up to 1, or stretched. */
const givingBy = (gives: number) => ({
  high: 1 - (gives > 0 ? 0.45 : 0.5) * gives,
  wide: 1 + 0.12 * gives,
})

export type Tools = ReturnType<typeof createTools>

/** What someone can have in their hands for a job, seen only while they do. */
export const createTools = (make: MakeTools) => {
  const { parts, drops } = make()
  const kinds = Object.keys(parts) as ToolKind[]
  const group = new Group()
  for (const kind of kinds) {
    const { foot, handle } = parts[kind]
    foot.add(handle)
    handle.matrixAutoUpdate = false
    group.add(foot)
  }
  if (drops.length > 0) group.add(...drops)
  const way = new Vector3()
  const undone = new Matrix4()
  return {
    /** In the space of whoever has them. */
    group,
    nameAfter(id: string) {
      for (const kind of kinds) parts[kind].foot.name = `${id}: ${kind}`
      for (const drop of drops) drop.name = `${id}: drop`
    },
    show(tool: Tool | null) {
      for (const kind of kinds) parts[kind].foot.visible = kind === tool?.kind
      drops.forEach((mesh, i) => {
        const drop = tool?.drops?.[i]
        mesh.visible = drop !== undefined
        if (drop) mesh.position.copy(drop)
        if (drop) mesh.scale.setScalar(drop.size)
      })
      if (!tool) return
      const { foot, handle } = parts[tool.kind]
      foot.position.copy(tool.foot)
      const { high, wide } = givingBy(tool.gives ?? 0)
      foot.scale.set(wide, high, wide)
      way.copy(tool.grip).sub(tool.foot)
      handle.scale.y = way.length()
      handle.quaternion.setFromUnitVectors(UP, way.normalize())
      // Only the foot gives, and the handle that is fixed to it doesn't.
      handle.updateMatrix()
      handle.matrix.premultiply(undone.makeScale(1 / wide, 1 / high, 1 / wide))
    },
  }
}
