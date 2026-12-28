import { MeshLambertMaterial, ShaderLib, type Material } from "three"
import { afterEach, expect, it } from "vitest"
import { clayTick, inClay, setClay, toClay } from "@/src/shared/render/clay"

const compiled = (material: Material) => {
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const shader = { uniforms: {}, vertexShader, fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  return shader
}

afterEach(() => setClay(false))

it("leaves all as it is, unless clay was asked for", () => {
  const plain = new MeshLambertMaterial()
  const key = plain.customProgramCacheKey()
  const made = toClay(plain)
  expect(inClay()).toBe(false)
  expect(made.customProgramCacheKey()).toBe(key)
  expect(compiled(made).fragmentShader).toBe(ShaderLib.lambert.fragmentShader)
})

it("gives a material a shader of its own once it is asked for", () => {
  const key = new MeshLambertMaterial().customProgramCacheKey()
  setClay(true)
  const made = toClay(new MeshLambertMaterial())
  expect(made.customProgramCacheKey()).not.toBe(key)
  expect(compiled(made).fragmentShader).not.toBe(
    ShaderLib.lambert.fragmentShader,
  )
})

it("holds each pose for several pictures", () => {
  const pictures = Array.from({ length: 60 }, (_, i) => (i * 1000) / 60)
  const poses = new Set(pictures.map(clayTick))
  expect(poses.size).toBe(12)
})
