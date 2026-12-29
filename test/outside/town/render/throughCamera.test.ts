import { expect, it } from "vitest"
import {
  isShadowless,
  shadowsAt,
  sharpnessFor,
} from "@/src/outside/town/render/throughCamera"
import { QUALITY_STEPS } from "@/src/shared/render/quality"

it("draws no more pixels for a camera than its picture is worth", () => {
  for (const { ratio } of QUALITY_STEPS) {
    expect(sharpnessFor(ratio, false)).toBe(ratio)
    expect(sharpnessFor(ratio, true)).toBeLessThanOrEqual(1)
  }
})

it("has shadows fade as a camera goes up, before they are no longer drawn", () => {
  const all = [1, 0.6, 0.45, 0.35, 0.2, 0.1].map(shadowsAt)
  expect(all).toEqual(all.toSorted((one, other) => other - one))
  expect(all[0]).toBe(1)
  expect(all.at(-1)).toBe(0)
  for (const zoom of [1, 0.6, 0.45, 0.35, 0.2, 0.1])
    expect(isShadowless(zoom)).toBe(shadowsAt(zoom) === 0)
})
