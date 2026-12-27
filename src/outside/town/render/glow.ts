import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
} from "three"

/*
 * Light that lies on the ground and is seen from everywhere, also where nobody looks. It only
 * adds to what is there, and the cone of who looks goes over it as over all else.
 */

/** Just over the ground */
const UP = 0.035
const SIDES = 28

export type Corner = readonly [x: number, z: number, bright: number]

export const createGlow = () => {
  const places: number[] = []
  const colors: number[] = []
  const three = (color: number, ...all: readonly [Corner, Corner, Corner]) => {
    const own = new Color(color)
    for (const [x, z, bright] of all) {
      places.push(x, UP, z)
      colors.push(own.r * bright, own.g * bright, own.b * bright)
    }
  }
  return {
    three,
    /** Bright in its middle, and nothing at its edge. */
    pool(x: number, z: number, wide: number, bright: number, color: number) {
      const rings = Array.from({ length: 9 }, (_, i) => {
        const far = i / 8
        return [far, (1 - far * far) ** 2.5] as const
      })
      rings.slice(1).forEach(([far, dim], i) => {
        const [near, full] = rings[i]
        for (let side = 0; side < SIDES; side += 1) {
          const on = (by: number, out: number, light: number): Corner => {
            const angle = ((side + by) / SIDES) * 2 * Math.PI
            return [
              x + Math.sin(angle) * out * wide,
              z + Math.cos(angle) * out * wide,
              light * bright,
            ]
          }
          three(color, on(0, far, dim), on(1, far, dim), on(1, near, full))
          if (near > 0)
            three(color, on(0, far, dim), on(1, near, full), on(0, near, full))
        }
      })
    },
    /** As bright all over a piece of ground, and nothing so far around it. */
    sheet(
      [x, z, width, depth]: readonly [number, number, number, number],
      fades: number,
      bright: number,
      color: number,
    ) {
      const from = [x - fades, x, x + width / 2, x + width, x + width + fades]
      const down = [z - fades, z, z + depth / 2, z + depth, z + depth + fades]
      const at = (column: number, line: number): Corner => {
        const isIn = [column, line].every((by) => by > 0 && by < 4)
        return [from[column], down[line], isIn ? bright : 0]
      }
      for (let i = 0; i < 4; i += 1)
        for (let by = 0; by < 4; by += 1) {
          const [a, b] = [at(i, by), at(i + 1, by)]
          const [c, d] = [at(i + 1, by + 1), at(i, by + 1)]
          // Cut across so that corners fade too
          if (i < 2 === by < 2) {
            three(color, d, b, a)
            three(color, d, c, b)
          } else {
            three(color, a, c, b)
            three(color, a, d, c)
          }
        }
    },
    finish(name: string) {
      const shape = new BufferGeometry()
      shape.setAttribute("position", new Float32BufferAttribute(places, 3))
      shape.setAttribute("color", new Float32BufferAttribute(colors, 3))
      const material = new MeshBasicMaterial({
        ...{ vertexColors: true, blending: AdditiveBlending },
        ...{ transparent: true, depthWrite: false, side: DoubleSide },
      })
      const mesh = new Mesh(shape, material)
      mesh.name = name
      return {
        mesh,
        /** How bright all of it is now: 1 as it was made. */
        shine: (bright: number) => void material.color.setScalar(bright),
        dispose() {
          shape.dispose()
          material.dispose()
        },
      }
    },
  }
}
