import {
  InstancedMesh,
  Material,
  Mesh,
  PointLight,
  ShaderLib,
  ShaderMaterial,
  SkinnedMesh,
  type Object3D,
} from "three"

const { vertexShader, fragmentShader } = ShaderLib.lambert

const codeOf = (material: Material) => {
  if (material instanceof ShaderMaterial)
    return material.vertexShader + material.fragmentShader
  if (material.type !== "MeshLambertMaterial") return ""
  const shader = { uniforms: {}, vertexShader, fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  return shader.vertexShader + shader.fragmentShader
}

/** What three.js makes a shader by, of what this game uses: see its WebGLPrograms.js. */
const shaderOf = (object: Mesh, material: Material) =>
  JSON.stringify([
    ...[material.type, material.customProgramCacheKey(), material.side],
    ...[material.transparent, material.blending, material.vertexColors],
    ...[material.alphaTest > 0, material.toneMapped, material.defines],
    ...[object instanceof SkinnedMesh, object instanceof InstancedMesh],
    codeOf(material),
  ])

/**
 * Every shader that the graphics card needs for a scene, with how many lamps it is made for.
 * three.js makes one anew for each that differs in any of it.
 */
export const shadersOf = (scene: Object3D): ReadonlySet<string> => {
  const shaders = new Set<string>()
  const seen = new Set<Material>()
  let lamps = 0
  scene.traverse((object) => {
    if (object instanceof PointLight) lamps += 1
  })
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    for (const each of [object.material].flat() as Material[]) {
      if (seen.has(each)) continue
      seen.add(each)
      shaders.add(`${lamps} lamps ${shaderOf(object, each)}`)
    }
  })
  return shaders
}
