import {
  Mesh,
  SkinnedMesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three"

/*
 * What a scene is made of, to tell one from another.
 */

const meshesIn = (scene: Object3D) => {
  const found: Mesh[] = []
  scene.traverse((object) => {
    if (object instanceof Mesh) found.push(object)
  })
  return found
}

/** Every shape and material in a scene. */
export const partsIn = (scene: Object3D) =>
  new Set(
    meshesIn(scene).flatMap(({ geometry, material }) => [
      geometry as BufferGeometry,
      ...([material].flat() as Material[]),
    ]),
  )

const numbers = new WeakMap<BufferGeometry, string>()
/** A few numbers that are others for any other shape. */
const numberOf = (shape: BufferGeometry) => {
  const known = numbers.get(shape)
  if (known !== undefined) return known
  const sums = Object.entries(shape.attributes).map(([name, { array }]) => {
    let sum = 0
    for (let i = 0; i < array.length; i += 1)
      sum = (sum * 31 + Math.round(array[i] * 1e4)) % 1e9
    return `${name} ${array.length} ${sum}`
  })
  numbers.set(shape, sums.join())
  return sums.join()
}

/** Which way people look goes by where they came from, and so by what was drawn before. */
const placeOf = (object: Mesh) =>
  object.matrixWorld.elements
    .slice(object instanceof SkinnedMesh ? 12 : 0)
    .map((each) => each.toFixed(4))
    .join(" ")

/** All that is to be seen in a scene, in words: what shape it has, and where it is. */
export const seenIn = (scene: Object3D): readonly string[] => {
  scene.updateMatrixWorld(true)
  const seen: string[] = []
  scene.traverseVisible((object) => {
    if (!(object instanceof Mesh)) return
    // Too small to be seen
    if (object.matrixWorld.determinant() === 0) return
    const { name, castShadow, receiveShadow, renderOrder } = object
    const { transparent, opacity } = object.material as Material
    seen.push(
      [
        ...[name, castShadow, receiveShadow, renderOrder],
        ...[transparent, opacity.toFixed(2)],
        placeOf(object),
        numberOf(object.geometry as BufferGeometry),
      ].join("; "),
    )
  })
  return seen.toSorted()
}
