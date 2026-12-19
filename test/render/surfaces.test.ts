import { describe, expect, it } from "vitest"
import { ShaderLib, type Material } from "three"
import { createSurfaces } from "@/src/render/surfaces"

/** What a material has for its pixels. */
const shaderOf = (material: Material) => {
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const shader = { uniforms: {}, vertexShader, fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  return shader.fragmentShader
}

describe("the soft light on people", () => {
  const { material, makeMaterial } = createSurfaces()

  it("is in nothing else, which then never gets their shader", () => {
    expect(shaderOf(material)).not.toBe(shaderOf(makeMaterial()))
    expect(material.customProgramCacheKey()).not.toBe(
      makeMaterial().customProgramCacheKey(),
    )
  })

  it("is the same on all of them, so they share one shader", () => {
    const [one, other] = [makeMaterial(), makeMaterial()]
    expect(shaderOf(one)).toBe(shaderOf(other))
    expect(one.customProgramCacheKey()).toBe(other.customProgramCacheKey())
  })
})
