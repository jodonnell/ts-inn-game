import {
  Material,
  Mesh,
  PointLight,
  ShaderLib,
  ShaderMaterial,
  type Object3D,
} from "three"

const { vertexShader, fragmentShader } = ShaderLib.lambert
const shaderOf = (material: Material) => {
  if (material instanceof ShaderMaterial)
    return material.vertexShader + material.fragmentShader
  const shader = { uniforms: {}, vertexShader, fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  return shader.vertexShader + shader.fragmentShader
}

/**
 * Every shader that the graphics card needs for a scene, as code, with how many lamps it is
 * made for. three.js makes one anew for each that differs in any of it.
 */
export const shadersOf = (scene: Object3D): ReadonlySet<string> => {
  const materials = new Set<Material>()
  let lamps = 0
  scene.traverse((object) => {
    if (object instanceof PointLight) lamps += 1
    if (!(object instanceof Mesh)) return
    for (const each of [object.material].flat()) materials.add(each as Material)
  })
  return new Set(
    [...materials].map((material) => `${lamps} lamps\n${shaderOf(material)}`),
  )
}
