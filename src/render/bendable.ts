import {
  MeshDepthMaterial,
  Skeleton,
  SkinnedMesh,
  type Bone,
  type BufferGeometry,
  type Material,
  type Sphere,
} from "three"
import { changeShader, replaceIn } from "./shaders"

/**
 * Has a material bend its shapes with these joints, as 16 numbers for each.
 * three.js would give them to the shader in a texture, which takes about 1 ms
 * of a frame to send anew. As numbers they are nearly free, but then everyone
 * needs materials of their own. All with as many joints have one shader.
 */
const bendWith = <T extends Material>(material: T, joints: Float32Array): T => {
  const count = joints.length / 16
  const keyOf = (before: string) => `${count} joints ${before}`
  changeShader(material, keyOf, (shader) => {
    shader.uniforms.uJoints = { value: joints }
    shader.vertexShader = replaceIn(
      shader.vertexShader,
      "#include <skinning_pars_vertex>",
      `uniform mat4 bindMatrix;
      uniform mat4 bindMatrixInverse;
      uniform mat4 uJoints[ ${count} ];
      mat4 getBoneMatrix( const in float i ) { return uJoints[ int( i ) ]; }`,
    )
  })
  return material
}

/** The mesh of a person or an animal: its shape, bent by these joints. */
export const bendable = (
  shape: BufferGeometry,
  /** For nobody else, as it bends with these joints from now on. */
  material: Material,
  { all, roots }: Readonly<{ all: Bone[]; roots: Bone[] }>,
  /** Wherever they may reach. */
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
    /** Frees all but the shape. */
    dispose() {
      for (const each of [skeleton, material, shadow]) each.dispose()
    },
  }
}
