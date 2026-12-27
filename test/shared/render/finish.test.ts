import {
  Mesh,
  OrthographicCamera,
  Scene,
  type Object3D,
  type ShaderMaterial,
} from "three"
import { expect, it } from "vitest"
import { createFinish } from "@/src/shared/render/finish"
import { QUALITY_STEPS } from "@/src/shared/render/quality"
import { FakeRenderer } from "./fakeRenderer"

/** How strong corner shade is in the last picture that was finished. */
const shadeIn = (use: (finish: ReturnType<typeof createFinish>) => void) => {
  let shade: unknown = null
  class Watched extends FakeRenderer {
    override render(object: Object3D) {
      if (!(object instanceof Mesh)) return
      const { uniforms } = object.material as ShaderMaterial
      if ("uShade" in uniforms) shade = uniforms.uShade.value
    }
  }
  const finish = createFinish(
    ...([new Watched({} as never) as never, new Scene()] as const),
    new OrthographicCamera(),
  )
  use(finish)
  finish.render(false)
  finish.dispose()
  return shade
}

it("has all of its corner shade, unless some of it is lost in fog", () => {
  expect(shadeIn(() => {})).toBe(1)
  expect(shadeIn((finish) => finish.setShade(0.4))).toBe(0.4)
})

it("has none where the computer is too slow for it, whatever the fog", () => {
  const without = QUALITY_STEPS.find(({ shade }) => !shade)!
  const shade = shadeIn((finish) => {
    finish.setQuality(without)
    finish.setShade(0.4)
  })
  expect(shade).toBe(0)
})
