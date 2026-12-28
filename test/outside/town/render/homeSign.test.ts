import { BoxGeometry, Mesh, MeshBasicMaterial } from "three"
import { expect, it } from "vitest"
import { createHomeSign } from "@/src/outside/town/render/homeSign"

it("has the word lit that is true, and none without power", () => {
  const box = () => new BoxGeometry()
  const look = {
    sign: () => ({ board: box(), no: box(), vacancy: [box(), box()] }),
    ...{
      isFull: () => false,
      isBuilt: () => true,
      isLit: () => true,
      isDark: () => false,
    },
  }
  const sign = createHomeSign(look, new MeshBasicMaterial(), { x: 0, y: 0 })
  const words = () =>
    sign.group.children
      .slice(1)
      .map((each) => ((each as Mesh).material as MeshBasicMaterial).color.r > 1)
  sign.show(false, 1)
  expect(words()).toEqual([false, true, true])
  sign.show(true, 1)
  expect(words()).toEqual([true, false, false])
  for (const isFull of [true, false]) {
    sign.show(isFull, 1, true)
    expect(words()).toEqual([false, false, false])
  }
  // And it can be lit letter by letter.
  sign.spell([1, 0])
  // What isn't lit can't be read yet.
  expect(sign.group.children.map(({ visible }) => visible)).toEqual([
    ...[true, false, true, false],
  ])
  expect(words()).toEqual([false, true, false])
  sign.show(false, 1)
  expect(words()).toEqual([false, true, true])
  expect(sign.group.children.every(({ visible }) => visible)).toBe(true)
  sign.dispose()
})
