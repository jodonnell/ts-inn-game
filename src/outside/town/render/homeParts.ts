import { Group, Mesh, type BufferGeometry, type Material } from "three"
import {
  PART_IDS,
  WINGS,
  type PartId,
} from "@/src/outside/town/sim/map/lakeside"
import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { createShine, type Tools } from "./building"
import { buildPart } from "./home"
import type { Lamp } from "./lampMap"
import { moonOnTrees } from "./lakesideLight"
import { createMason, type Mason } from "./mason"
import { putThing } from "./putThing"

/*
 * What of the inn is there only once it was bought. Until then firs stand in its place, as
 * thick as elsewhere in the woods. Both are made at once, as a town is built only once for
 * all the nights of a game, and one of them is shown.
 */

export type IsBuilt = (part: PartId) => boolean

/** The firs in the place of a part. */
const firsOf = (part: PartId): readonly TownThing[] =>
  WINGS.filter((wing) => wing.part === part).map(
    ({ x, y, width, depth }): TownThing => ({
      ...{ kind: "woods", faces: "south", x, y, width, depth },
    }),
  )

export const createHomeParts = (
  /** Where the corner is of all that is by the lake. */
  corner: Readonly<{ x: number; y: number }>,
  /** That of the inn, which is seen from everywhere, as the moon on trees is. */
  materials: Readonly<Record<"inn" | "woods", Material>>,
) => {
  const group = new Group()
  group.name = "parts of the inn"
  const shapes: BufferGeometry[] = []
  const made = new Map<
    PartId,
    Readonly<{ inn: Mesh[]; firs: Mesh[]; lamps: readonly Lamp[] }>
  >()
  let built: ReadonlySet<PartId> = new Set(PART_IDS)
  const show = () => {
    for (const [part, { inn, firs }] of made) {
      for (const each of inn) each.visible = built.has(part)
      for (const each of firs) each.visible = !built.has(part)
    }
  }
  const drawn = (
    name: string,
    material: Material,
    make: (tools: Tools) => void,
    lamps: Lamp[] = [],
  ): Mesh[] => {
    const m: Mason = createMason()
    const tools: Tools = {
      ...{ m, shine: createShine(lamps, m.placeOf) },
      // Nothing is written on any of it.
      sign: () => {},
    }
    m.at({ x: corner.x, z: corner.y }, () => make(tools))
    const shape = m.finish()
    if (!shape) return []
    shapes.push(shape)
    const mesh = new Mesh(shape, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return [mesh]
  }
  return {
    group,
    /** Makes all of them, bit by bit. */
    *build() {
      for (const part of PART_IDS) {
        const lamps: Lamp[] = []
        const inn = drawn(
          ...([`inn: ${part}`, materials.inn] as const),
          (tools) => buildPart(tools, part),
          lamps,
        )
        yield
        const things = firsOf(part)
        const name = `firs: ${part}`
        const firs = [
          ...drawn(name, materials.woods, (tools) => {
            for (const thing of things) putThing(tools, thing, [])
          }),
          ...drawn(name, materials.inn, (tools) => moonOnTrees(tools, things)),
        ]
        made.set(part, { inn, firs, lamps })
        show()
        yield
      }
    },
    /** Shows what is there by now, and says whether that is anything else than before. */
    stand(isBuilt: IsBuilt): boolean {
      const next = new Set(PART_IDS.filter(isBuilt))
      if (PART_IDS.every((part) => next.has(part) === built.has(part)))
        return false
      built = next
      show()
      return true
    },
    isBuilt: (part: PartId) => built.has(part),
    /** Of what stands there. */
    lamps: (): readonly Lamp[] =>
      [...made].flatMap(([part, { lamps }]) => (built.has(part) ? lamps : [])),
    dispose() {
      for (const shape of shapes) shape.dispose()
    },
  }
}
