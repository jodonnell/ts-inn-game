import { describe, expect, it } from "vitest"
import { Color, MeshLambertMaterial, ShaderChunk, ShaderLib } from "three"
import { daylightAt } from "@/src/render/daylight"
import { createWindowLight } from "@/src/render/windowLight"

/** How bright windows are in what is glossy, for each bit of their sky. */
const sheenAt = (hour: number) => {
  const windows = createWindowLight(1, ShaderChunk.lights_fragment_begin)
  const material = new MeshLambertMaterial()
  windows.light(material)
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const shader = {
    uniforms: {} as Record<string, { value: Color }>,
    ...{ vertexShader, fragmentShader },
  }
  material.onBeforeCompile(shader as never, undefined as never)
  const daylight = daylightAt(hour * 60)
  windows.follow(daylight)
  const { uPaneHigh, uPaneLow } = shader.uniforms
  return [
    uPaneHigh.value.b / daylight.pane.high.b,
    uPaneLow.value.b / daylight.pane.low.b,
  ]
}

describe("windows in the varnish", () => {
  it.each([5 + 32 / 60, 20.2, 23])(
    "are as bright as their sky without sun, at %d",
    (hour) => {
      for (const share of sheenAt(hour)) expect(share).toBeCloseTo(1)
    },
  )

  it.each([8.5, 12.5, 16])(
    "are fainter beside the light of the sun, at %d",
    (hour) => {
      // Or they look like a stain there.
      for (const share of sheenAt(hour)) {
        expect(share).toBeGreaterThan(0.4)
        expect(share).toBeLessThan(0.6)
      }
    },
  )
})

describe("the light of a neon sign", () => {
  it("comes in by the one window that it is before, in its colour", () => {
    const windows = createWindowLight(1, ShaderChunk.lights_fragment_begin)
    const material = new MeshLambertMaterial()
    windows.light(material)
    const { vertexShader, fragmentShader } = ShaderLib.lambert
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      ...{ vertexShader, fragmentShader },
    }
    material.onBeforeCompile(shader as never, undefined as never)
    windows.shineIn({ x: 1, y: 2, z: 3 }, new Color(0xff0000))
    expect(shader.uniforms.uNeonAt.value).toMatchObject({ x: 1, y: 2, z: 3 })
    expect(shader.uniforms.uNeon.value).toMatchObject({ r: 1, g: 0, b: 0 })
  })
})

describe("a material that is freed", () => {
  it("isn't seen to any more, while others are", () => {
    const windows = createWindowLight(1, ShaderChunk.lights_fragment_begin)
    const [kept, freed] = [new MeshLambertMaterial(), new MeshLambertMaterial()]
    for (const each of [kept, freed]) windows.light(each, {})
    const before = freed.version
    freed.dispose()
    windows.setPlain(true)
    expect(freed.version).toBe(before)
    expect(kept.version).toBeGreaterThan(before)
  })
})
