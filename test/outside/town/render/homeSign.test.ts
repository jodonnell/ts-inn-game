import { BoxGeometry, Mesh, MeshBasicMaterial } from "three"
import { expect, it } from "vitest"
import { createHomeSign } from "@/src/outside/town/render/homeSign"

it("has the word lit that is true, and none without power", () => {
  const box = () => new BoxGeometry()
  const look = {
    sign: () => ({ board: box(), no: box(), vacancy: box() }),
    ...{ isFull: () => false, isBuilt: () => true, isDark: () => false },
  }
  const sign = createHomeSign(look, new MeshBasicMaterial(), { x: 0, y: 0 })
  const words = () =>
    sign.group.children
      .slice(1)
      .map((each) => ((each as Mesh).material as MeshBasicMaterial).color.r > 1)
  sign.show(false, 1)
  expect(words()).toEqual([false, true])
  sign.show(true, 1)
  expect(words()).toEqual([true, false])
  for (const isFull of [true, false]) {
    sign.show(isFull, 1, true)
    expect(words()).toEqual([false, false])
  }
  sign.dispose()
})
