import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshDepthMaterial,
  Skeleton,
  SkinnedMesh,
  Vector3,
  type Material,
  type Sphere,
} from "three"
import { replaceIn } from "./shaders"
import { paint, type Corner3 } from "./shapes"

/*
 * What the animals are made with: smooth shapes, and a single mesh that bends
 * with joints, so that each is drawn at once. How they move is in
 * `animalMoves.ts`.
 */

/**
 * For an animal with these joints: has a shape go along with one of them, or each
 * corner with a share of a second.
 */
export const goingWith =
  <Joint extends string>(all: readonly Joint[]) =>
  (
    shape: BufferGeometry,
    joint: Joint,
    next?: (x: number, y: number, z: number) => readonly [Joint, Joint, number],
  ) => {
    const places = shape.getAttribute("position")
    const joints = new Uint8Array(places.count * 4)
    const weights = new Float32Array(places.count * 4)
    for (let i = 0; i < places.count; i += 1) {
      const [one, other, share] = next?.(
        places.getX(i),
        places.getY(i),
        places.getZ(i),
      ) ?? [joint, joint, 0]
      joints.set([all.indexOf(one), all.indexOf(other)], i * 4)
      weights.set([1 - share, share], i * 4)
    }
    return shape
      .setAttribute("skinIndex", new BufferAttribute(joints, 4))
      .setAttribute("skinWeight", new BufferAttribute(weights, 4))
  }

/** Gives each corner a colour by where it is. */
export const tint = (
  shape: BufferGeometry,
  colorAt: (x: number, y: number, z: number) => number,
) => {
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const color = new Color()
  for (let i = 0; i < places.count; i += 1) {
    color.set(colorAt(places.getX(i), places.getY(i), places.getZ(i)))
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  return shape
}

/** Goes smoothly through these rows of numbers, for `v` from 0 to 1. */
export const through =
  (rows: readonly (readonly number[])[]) =>
  (v: number): number[] => {
    const at = Math.min(1, Math.max(0, v)) * (rows.length - 1)
    const i = Math.min(rows.length - 2, Math.floor(at))
    const t = at - i
    const row = (by: number) =>
      rows[Math.min(rows.length - 1, Math.max(0, i + by))]
    return rows[0].map((_, column) => {
      const [a, b, c, d] = [-1, 0, 1, 2].map((by) => row(by)[column])
      return (
        b +
        (t *
          (c -
            a +
            t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) /
          2
      )
    })
  }

/**
 * Something round and closed: `at` says where its skin is, so far round it and
 * so far along it, from one end to the other. Smooth all over, whichever way
 * round it goes.
 */
export const closed = (
  sides: number,
  rows: number,
  at: (round: number, v: number) => Corner3,
  color: number,
) => {
  const places: number[] = []
  const normals: number[] = []
  const corners: number[] = []
  const [here, a, b] = [new Vector3(), new Vector3(), new Vector3()]
  const between = (to: Vector3, one: Corner3, other: Corner3) =>
    to.set(...other).sub(here.set(...one))
  const little = 0.002
  for (let row = 0; row <= rows; row += 1) {
    for (let side = 0; side <= sides; side += 1) {
      const round = (2 * Math.PI * side) / sides
      const v = row / rows
      places.push(...at(round, v))
      // Its ends are points, where nothing goes round.
      const inside = Math.min(1 - little, Math.max(little, v))
      between(a, at(round - 0.01, inside), at(round + 0.01, inside))
      between(b, at(round, inside - little), at(round, inside + little))
      normals.push(...a.cross(b).normalize().toArray())
      if (row === rows || side === sides) continue
      const first = row * (sides + 1) + side
      const above = first + sides + 1
      corners.push(first, first + 1, above, first + 1, above + 1, above)
    }
  }
  const spot = (corner: number, to: Vector3) => to.fromArray(places, corner * 3)
  let volume = 0
  for (let i = 0; i < corners.length; i += 3) {
    spot(corners[i + 1], a).cross(spot(corners[i + 2], b))
    volume += spot(corners[i], here).dot(a)
  }
  if (volume < 0) {
    corners.reverse()
    normals.forEach((value, i) => (normals[i] = -value))
  }
  const array = (values: number[], size: number) =>
    new BufferAttribute(new Float32Array(values), size)
  return paint(
    new BufferGeometry()
      .setIndex(corners)
      .setAttribute("position", array(places, 3))
      .setAttribute("normal", array(normals, 3))
      .setAttribute("uv", array(new Array((places.length / 3) * 2).fill(0), 2)),
    color,
  )
}

/** Something round that lies along z: z, height, half its width, half its height. */
export const lying = (
  rows: readonly (readonly [number, number, number, number])[],
  [sides, steps]: readonly [number, number],
  color: number,
) => {
  const along = through(rows)
  return closed(
    sides,
    steps,
    (round, v) => {
      const [z, y, wide, tall] = along(v)
      return [Math.cos(round) * wide, y + Math.sin(round) * tall, z]
    },
    color,
  )
}

/** A joint here, which hangs from another if it is given. */
export const jointAt = (x: number, y: number, z: number, parent?: Bone) => {
  const bone = new Bone()
  bone.position.set(x, y, z)
  bone.rotation.order = "YXZ"
  parent?.add(bone)
  return bone
}

/**
 * Has a material bend its shape with these joints, as numbers and not in a
 * texture, which is slow to send: see `bendWith` in `figures.ts`.
 */
const bendWith = <T extends Material>(material: T, joints: Float32Array): T => {
  const count = joints.length / 16
  const own = material.onBeforeCompile.bind(material)
  const ownKey = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    own(shader, renderer)
    shader.uniforms.uJoints = { value: joints }
    shader.vertexShader = replaceIn(
      shader.vertexShader,
      "#include <skinning_pars_vertex>",
      `uniform mat4 bindMatrix;
      uniform mat4 bindMatrixInverse;
      uniform mat4 uJoints[ ${count} ];
      mat4 getBoneMatrix( const in float i ) { return uJoints[ int( i ) ]; }`,
    )
  }
  material.customProgramCacheKey = () => `animal ${count} joints ${ownKey}`
  return material
}

/** The mesh of an animal: its shape, bent by these joints. */
export const bendable = (
  shape: BufferGeometry,
  /** For no other animal, as it bends with its joints from now on. */
  material: Material,
  { all, roots }: Readonly<{ all: Bone[]; roots: Bone[] }>,
  /** Wherever it may reach. */
  reach: Sphere,
) => {
  const mesh = new SkinnedMesh(shape, material)
  mesh.add(...roots)
  mesh.updateMatrixWorld(true)
  const skeleton = new Skeleton(all)
  mesh.bind(skeleton)
  // three.js would do so later, and put the joints in another list then.
  skeleton.computeBoneTexture()
  const joints = skeleton.boneMatrices!.subarray(0, 16 * all.length)
  bendWith(material, joints)
  const shadow = bendWith(new MeshDepthMaterial(), joints)
  mesh.customDepthMaterial = shadow
  mesh.boundingSphere = reach
  return {
    mesh,
    /** Frees the animal and its material, but not its shape. */
    dispose() {
      for (const each of [skeleton, material, shadow]) each.dispose()
    },
  }
}
