import { describe, expect, it, vi } from "vitest"
import { ShaderLib, type DataArrayTexture, type Material } from "three"
import { paintPatterns } from "@/src/shared/render/patterns"
import { createSurfaces } from "@/src/shared/render/surfaces"

vi.mock("@/src/shared/render/patterns", async (original) => {
  const real = await original<typeof import("@/src/shared/render/patterns")>()
  return { ...real, paintPatterns: vi.fn(real.paintPatterns) }
})

/** All that a material has for the graphics card. */
const compiled = (material: Material) => {
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const uniforms: Record<string, { value: unknown }> = {}
  const shader = { uniforms, vertexShader, fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  return shader
}
/** What a material has for its pixels. */
const shaderOf = (material: Material) => compiled(material).fragmentShader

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

describe("the patterns on everything", () => {
  it("are painted only as the first picture asks for them, as that takes long", () => {
    const stillHere = vi.fn()
    const { material } = createSurfaces(stillHere)
    const patterns = compiled(material).uniforms.uPatterns
      .value as DataArrayTexture
    const { width, height, depth } = patterns.image
    expect(paintPatterns).not.toHaveBeenCalled()
    expect(patterns.image.data).toHaveLength(width * height * depth * 4)
    expect(paintPatterns).toHaveBeenCalledWith(stillHere)
    expect(patterns.image.data).toBe(paintPatterns())
  })
})
