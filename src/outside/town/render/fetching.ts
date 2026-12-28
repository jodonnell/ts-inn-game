import { Mesh, type BufferGeometry, type Material } from "three"
import { BAYS } from "@/src/outside/town/sim/map/lakeside"
import { createShine } from "./building"
import { van } from "./cars"
import { createMason } from "./mason"

/*
 * The van that comes for somebody who can't stay at the inn. It stands before the front door,
 * past the last of the bays, with its nose to the highway, and drives off that way.
 */

/** Its middle, from the corner of all that is by the lake, and how large it is. */
const AT = { x: BAYS.x + BAYS.many * BAYS.width + 3.8, z: 15.6 }
const SIZE = { width: 1.8, depth: 3.8 }
/** So many tiles away it is gone from the picture. */
const FAR = 24
/** One of the colours that they come in. */
const LOOK = 3

export const createFetching = (
  corner: Readonly<{ x: number; y: number }>,
  material: Material,
) => {
  let mesh: Mesh<BufferGeometry> | null = null
  let gone: number | null = null
  const put = () => {
    if (!mesh) return
    mesh.visible = gone !== null
    // It is slow at first.
    const away = FAR * (gone ?? 0) ** 2
    mesh.position.set(corner.x + AT.x, 0, corner.y + AT.z - away)
  }
  return {
    /** To be put into the town once it is made. */
    make(): Mesh {
      const m = createMason()
      const tools = {
        m,
        // Lamps stay where they were put, and it doesn't.
        shine: createShine([], m.placeOf),
        sign: () => {},
      }
      m.at({ turn: 2 }, () => van(tools, SIZE.width, SIZE.depth, LOOK))
      mesh = new Mesh(m.finish()!, material)
      mesh.name = "van that fetches somebody"
      mesh.castShadow = mesh.receiveShadow = true
      put()
      return mesh
    },
    /** How far of its way it has gone, from 0 to 1, or null if there is none. */
    show(next: number | null) {
      gone = next
      put()
    },
    dispose: () => mesh?.geometry.dispose(),
  }
}
