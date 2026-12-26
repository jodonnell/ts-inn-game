import type { Material, WebGLProgramParametersWithUniforms } from "three"

/** Puts something in place of a part of a shader, which must be there. */
export const replaceIn = (code: string, part: string, by: string) => {
  if (!code.includes(part)) throw new Error(`The shader has no "${part}"`)
  return code.replace(part, by)
}

/**
 * Has a material change its shader further, after all that it did to it before.
 * `keyOf` makes the key of the program from the one it had: programs with the same key
 * are taken for the same, so it must differ whenever what `change` does differs.
 */
export const changeShader = (
  material: Material,
  keyOf: (before: string) => string,
  change: (shader: WebGLProgramParametersWithUniforms) => void,
) => {
  const before = material.onBeforeCompile.bind(material)
  // Without one of its own, its key is the code of `onBeforeCompile`, which changes here.
  const plainKey = material.customProgramCacheKey()
  const key = Object.hasOwn(material, "customProgramCacheKey")
    ? material.customProgramCacheKey.bind(material)
    : () => plainKey
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer)
    change(shader)
  }
  material.customProgramCacheKey = () => keyOf(key())
}
