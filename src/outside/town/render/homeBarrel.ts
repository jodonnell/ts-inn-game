import { Mesh, type BufferGeometry, type Material } from "three"
import { LAKESIDE_THINGS } from "@/src/outside/town/sim/map/lakeside"
import { PAINT } from "./building"
import { HOME } from "./homeBlocks"
import { createMason, type Mason } from "./mason"
import type { Make } from "./streetThings"

/*
 * The barrel beside the front door, under the gutter of the manager's room. It has always stood
 * there. Once it is built up there is a pipe from the gutter to it, and water in it.
 */

const P = PAINT
/** How high it is, and how wide at its top. */
const [HIGH, WIDE] = [0.95, 0.31]
/** Where the water is at the least, and at the most. */
const WATER = { low: 0.45, high: 0.9 }
/** How high the gutter over it is. */
const GUTTER = 1.62

/** Without its lid, so that one sees into it from above. */
export const rainBarrel: Make = ({ m }) => {
  m.with({ layer: "planks" }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [WIDE - 0.01, 0],
        [WIDE + 0.05, HIGH / 2],
        [WIDE, HIGH],
        [WIDE - 0.05, HIGH],
        [WIDE - 0.05, WATER.low - 0.05],
      ],
      ...([0x8a5f38, 14] as const),
    )
    m.lathe(
      [0, WATER.low - 0.05, 0],
      [
        [WIDE - 0.05, 0],
        [0, 0.001],
      ],
      ...([P.dark, 14] as const),
    )
  })
  m.with({ gloss: 0.6 }, () => {
    for (const y of [0.16, 0.7])
      m.lathe(
        [0, y, 0],
        [
          [WIDE + 0.035, 0],
          [WIDE + 0.03, 0.07],
        ],
        ...([P.iron, 14] as const),
      )
  })
}

export const createHomeBarrel = (
  corner: Readonly<{ x: number; y: number }>,
  material: Material,
) => {
  const all: Mesh<BufferGeometry>[] = []
  let level: number | null = null
  const put = () => {
    const [pipe, water] = all
    if (!pipe) return
    pipe.visible = level !== null
    water.visible = level !== null && level > 0
    water.position.y = WATER.low + (WATER.high - WATER.low) * (level ?? 0)
  }
  const old = LAKESIDE_THINGS.find(({ kind }) => kind === "rainBarrel")!
  const meshOf = (name: string, make: (m: Mason) => void) => {
    const m = createMason()
    make(m)
    const mesh = new Mesh(m.finish()!, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    mesh.position.set(
      ...([corner.x + old.x + old.width / 2, 0] as const),
      corner.y + old.y + old.depth / 2,
    )
    all.push(mesh)
    return mesh
  }
  return {
    /** To be put into the town once it is made. */
    make(): readonly Mesh[] {
      const west = -old.width / 2
      meshOf("pipe to the barrel", (m) =>
        m.with({ gloss: 0.6 }, () => {
          m.rod(
            [
              [west - 0.02, GUTTER, 0],
              [west + 0.06, GUTTER - 0.12, 0],
              [west + 0.06, HIGH + 0.22, 0],
              [-0.06, HIGH + 0.08, 0],
            ],
            ...([0.055, HOME.gutter, 6] as const),
          )
        }),
      )
      meshOf("water in the barrel", (m) =>
        m.with({ gloss: 1, glow: 0.12 }, () =>
          m.lathe(
            [0, 0, 0],
            [
              [WIDE - 0.055, 0],
              [0, 0.001],
            ],
            ...([0x6fa9c9, 14] as const),
          ),
        ),
      )
      put()
      return all
    },
    /** How full it is, from 0 to 1, or null as long as it isn't built. */
    show(next: number | null) {
      level = next
      put()
    },
    dispose() {
      for (const { geometry } of all) geometry.dispose()
    },
  }
}
