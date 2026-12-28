import { Group, Mesh, type BufferGeometry, type Material } from "three"
import {
  EXTENT,
  PART_IDS,
  WINGS,
  type PartId,
} from "@/src/outside/town/sim/map/lakeside"
import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { createShine, type Tools } from "./building"
import { buildPart } from "./home"
import type { Lamp } from "./lampMap"
import { createMason, type Mason } from "./mason"
import { growWood, MOONLIT } from "./trees"

/*
 * What of the inn is there only once it was bought, or stands there dark until it is won back. Until then firs stand in its place, as
 * thick as elsewhere in the woods. Both are made at once, as a town is built only once for
 * all the nights of a game, and one of them is shown.
 */

export type IsBuilt = (part: PartId) => boolean

/** The firs in the place of a part: none is upstairs, or past the edge of the map. */
const firsOf = (part: PartId): readonly TownThing[] =>
  WINGS.filter((wing) => wing.part === part && !wing.isUpstairs).map(
    ({ x, y, width, depth }): TownThing => ({
      ...{ kind: "woods", faces: "south", x, y, depth },
      width: Math.min(width, EXTENT.width - x),
    }),
  )

export const createHomeParts = (
  /** Where the corner is of all that is by the lake. */
  corner: Readonly<{ x: number; y: number }>,
  /**
   * That of the inn, which is seen from everywhere, as the moon on trees is, and that of what is
   * dark of it.
   */
  materials: Readonly<Record<"inn" | "dark" | "woods", Material>>,
) => {
  const group = new Group()
  group.name = "parts of the inn"
  const shapes: BufferGeometry[] = []
  const made = new Map<
    PartId,
    Readonly<{ inn: Mesh[]; firs: Mesh[]; lamps: readonly Lamp[] }>
  >()
  let built: ReadonlySet<PartId> = new Set(PART_IDS)
  let lit = built
  const show = () => {
    for (const [part, { inn, firs }] of made) {
      for (const each of inn) {
        each.visible = built.has(part)
        each.material = lit.has(part) ? materials.inn : materials.dark
      }
      for (const each of firs) each.visible = !built.has(part)
    }
  }
  const take = (m: Mason, name: string, material: Material): Mesh[] => {
    const shape = m.finish()
    if (!shape) return []
    shapes.push(shape)
    const mesh = new Mesh(shape, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    // It is put there only once it is known whether it is to be seen.
    mesh.visible = false
    group.add(mesh)
    return [mesh]
  }
  return {
    group,
    /** Makes all of them, bit by bit. */
    *build() {
      for (const part of PART_IDS) {
        const lamps: Lamp[] = []
        const walls = createMason()
        const tools: Tools = {
          ...{ m: walls, shine: createShine(lamps, walls.placeOf) },
          // Nothing is written on any of it.
          sign: () => {},
        }
        walls.at({ x: corner.x, z: corner.y }, () => buildPart(tools, part))
        const inn = take(walls, `inn: ${part}`, materials.inn)
        yield
        const wood = createMason()
        for (const { x, y, ...thing } of firsOf(part))
          yield* growWood(
            ...([
              wood,
              { ...thing, x: x + corner.x, y: y + corner.y },
            ] as const),
            { gloss: MOONLIT },
          )
        const firs = take(wood, `firs: ${part}`, materials.woods)
        made.set(part, { inn, firs, lamps })
        show()
        yield
      }
    },
    /** Shows what is there by now, and says whether that is anything else than before. */
    stand(isBuilt: IsBuilt, isLit: IsBuilt = () => true): boolean {
      const next = new Set(PART_IDS.filter(isBuilt))
      const shining = new Set(PART_IDS.filter(isLit))
      const isSame = PART_IDS.every(
        (part) =>
          next.has(part) === built.has(part) &&
          shining.has(part) === lit.has(part),
      )
      if (isSame) return false
      built = next
      lit = shining
      show()
      return true
    },
    isBuilt: (part: PartId) => built.has(part),
    /** Of what stands there, and is lit. */
    lamps: (): readonly Lamp[] =>
      [...made].flatMap(([part, { lamps }]) =>
        built.has(part) && lit.has(part) ? lamps : [],
      ),
    dispose() {
      for (const shape of shapes) shape.dispose()
    },
  }
}
