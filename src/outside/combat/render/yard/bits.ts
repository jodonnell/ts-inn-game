import {
  Color,
  DynamicDrawUsage,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three"

/** How a kind of small thing flies about. Lengths are in tiles, and times in seconds. */
export type BitKind = Readonly<{
  most: number
  falls: number
  /** How much of its speed is left after a second. */
  drag: number
  /** For how long it is there. In the last quarter it shrinks away. */
  lasts: number
  /** How much of its speed it has after it met the ground. */
  bounces?: number
  /** It sails to and fro as it comes down. */
  sails?: boolean
  /** It grows to so many times its size. */
  grows?: number
  casts?: boolean
}>

export type Throw = Readonly<{
  x: number
  y: number
  z: number
  /** Which way it flies, in tiles a second. */
  vx: number
  vy: number
  vz: number
  size?: number
  spin?: number
  color?: number
}>

const FIELDS = 13
const [X, Y, Z, VX, VY, VZ, SIZE, SPIN, TURN, AXIS, AGE, SEED, REST] =
  Array.from({ length: FIELDS }, (_, i) => i)
const WHITE = new Color(1, 1, 1)

/**
 * So many small things of one kind at once, in one drawing. A new one takes the place of the
 * oldest if there are too many. Nothing is made anew while the game runs.
 */
export const createBits = (
  shape: BufferGeometry,
  material: Material,
  kind: BitKind,
) => {
  const { most, falls, drag, lasts, bounces = 0.35, sails, grows = 1 } = kind
  const mesh = new InstancedMesh(shape, material, most)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.castShadow = kind.casts ?? false
  for (let i = 0; i < most; i += 1) mesh.setColorAt(i, WHITE)
  mesh.instanceColor!.setUsage(DynamicDrawUsage)
  mesh.count = 0
  const all = new Float32Array(most * FIELDS)
  const colors = new Float32Array(most * 3)
  let next = 0
  let there = 0
  const matrix = new Matrix4()
  const place = new Vector3()
  const scale = new Vector3()
  const turn = new Quaternion()
  const euler = new Euler()
  const paint = new Color()

  return {
    mesh,
    throw(one: Throw) {
      const at = next * FIELDS
      if (there < most && all[at + AGE] === 0) there += 1
      all[at + X] = one.x
      all[at + Y] = one.y
      all[at + Z] = one.z
      all[at + VX] = one.vx
      all[at + VY] = one.vy
      all[at + VZ] = one.vz
      all[at + SIZE] = one.size ?? 1
      all[at + SPIN] = one.spin ?? 0
      all[at + TURN] = Math.random() * 6.3
      all[at + AXIS] = Math.random() * 6.3
      all[at + AGE] = 1e-6
      all[at + SEED] = Math.random() * 6.3
      all[at + REST] = 0
      paint.set(one.color ?? 0xffffff)
      colors.set([paint.r, paint.g, paint.b], next * 3)
      next = (next + 1) % most
    },
    /** Has all of it go on for so many seconds. */
    show(passed: number) {
      let count = 0
      const slows = drag ** passed
      for (let i = 0; i < most; i += 1) {
        const at = i * FIELDS
        if (all[at + AGE] === 0) continue
        all[at + AGE] += passed
        const age = all[at + AGE]
        if (age >= lasts) {
          all[at + AGE] = 0
          there -= 1
          continue
        }
        if (all[at + REST] === 0) {
          all[at + VY] -= falls * passed
          all[at + VX] *= slows
          all[at + VZ] *= slows
          if (sails && all[at + VY] < -0.7) all[at + VY] = -0.7
          all[at + X] += all[at + VX] * passed
          all[at + Y] += all[at + VY] * passed
          all[at + Z] += all[at + VZ] * passed
          all[at + TURN] += all[at + SPIN] * passed
          if (sails)
            all[at + X] += Math.sin(age * 4 + all[at + SEED]) * 0.5 * passed
          if (all[at + Y] < 0.03 && falls > 0) {
            all[at + Y] = 0.03
            if (all[at + VY] < -1.2 && !sails) {
              all[at + VY] *= -bounces
              all[at + VX] *= 0.6
              all[at + VZ] *= 0.6
              all[at + SPIN] *= 0.6
            } else all[at + REST] = 1
          }
        }
        const share = age / lasts
        const shrinks = share > 0.75 ? (1 - share) * 4 : 1
        const size =
          all[at + SIZE] * shrinks * (1 + (grows - 1) * Math.sqrt(share))
        const isLying = all[at + REST] === 1
        if (isLying) euler.set(0, all[at + AXIS], 0)
        else euler.set(all[at + TURN], all[at + AXIS], all[at + TURN] * 0.7)
        matrix.compose(
          place.set(all[at + X], all[at + Y], all[at + Z]),
          ...([turn.setFromEuler(euler), scale.setScalar(size)] as const),
        )
        mesh.setMatrixAt(count, matrix)
        mesh.setColorAt(count, paint.fromArray(colors, i * 3))
        count += 1
      }
      mesh.count = count
      mesh.visible = count > 0
      if (count === 0) return
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    },
    clear: () => all.fill(0),
    dispose: () => mesh.dispose(),
  }
}
export type Bits = ReturnType<typeof createBits>
