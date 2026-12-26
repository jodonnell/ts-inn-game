import { describe, expect, it } from "vitest"
import { Color, type Mesh, type ShaderMaterial } from "three"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Kitchen } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { shownIn } from "../shared/render/looking"
import { builtOnce, find, game } from "./shownInn"
import { still } from "./still"

/*
 * What pancakes look like as they are made: see src/render/griddle.ts.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const [first, second] = CONFIG.recipes.pancakes.steps
const STEP = 5000
const menu = { juice: 0, pancakes: 0 }
const inn = builtOnce()

/** The kitchen with them on one of their sides for so many minutes. */
const show = (minutes: number, stage = 0) => {
  const { scene, show } = inn()
  const kitchen: Kitchen = {
    ...{ opensOn: 0, menu, pancakes: STEP - stepsIn(minutes, CONFIG) },
    ...(stage > 0 && { stage: { pancakes: stage } }),
  }
  show(still(game({ ann: entrance }, { kitchen, step: STEP })), "ann", true)
  const cake = find(scene, "pancake in the skillet") as Mesh
  const colors = cake.geometry.getAttribute("color")
  const all = Array.from({ length: colors.count }, (_, i) =>
    new Color().fromBufferAttribute(colors, i),
  )
  const light =
    all.reduce((sum, { r, g, b }) => sum + 0.3 * r + 0.59 * g + 0.11 * b, 0) /
    all.length
  const bubbles = find(scene, "bubbles on the pancake") as Mesh
  const puffs = find(scene, "over the skillet") as Mesh
  const { uThick, uColor } = (puffs.material as ShaderMaterial).uniforms
  return {
    ...{ light, high: cake.scale.y },
    bubbles: bubbles.visible ? bubbles.geometry.drawRange.count : 0,
    puffs: puffs.visible ? (uThick.value as number) : 0,
    puffLight: (uColor.value as Color).r,
  }
}

describe("pancakes in the skillet", () => {
  it("bubble more and more until they are to be turned", () => {
    const [new_, half, ready] = [0.1, 0.6, 1].map((share) =>
      show(share * first.takes),
    )
    expect(new_.bubbles).toBe(0)
    expect(half.bubbles).toBeGreaterThan(0)
    expect(ready.bubbles).toBeGreaterThan(half.bubbles)
    expect(ready.puffs).toBeGreaterThan(half.puffs)
  })

  it("are golden once turned, and rise until they are done", () => {
    const [turned, done] = [show(0.5, 1), show(second.takes, 1)]
    expect(turned.bubbles).toBe(0)
    expect(turned.light).toBeLessThan(show(0.5).light)
    expect(done.high).toBeGreaterThan(1.2 * turned.high)
    expect(done.puffs).toBeGreaterThan(turned.puffs)
  })

  it.each([0, 1])("go black under dark smoke, on side %i", (side) => {
    const { takes, burnsAfter } = CONFIG.recipes.pancakes.steps[side]
    const fine = show(takes, side)
    const burnt = show(takes + burnsAfter! + 1, side)
    expect(burnt.light).toBeLessThan(0.4 * fine.light)
    expect(burnt.puffs).toBeGreaterThan(0.5)
    expect(burnt.puffLight).toBeLessThan(0.5 * fine.puffLight)
  })

  it("leave with their skillet, which looks the same in hand", () => {
    const { scene, show } = inn()
    const seen = (change: Parameters<typeof game>[1]) => {
      const kitchen = { opensOn: 0, menu }
      show(still(game({ ann: entrance }, { kitchen, ...change })), "ann")
      return shownIn(scene)
    }
    expect(seen({})).toContain("skillet on its plate")
    const carried = { kind: "carried", by: "ann" } as const
    const away = seen({ trays: { skillet: { ...carried } } })
    expect(away).not.toContain("skillet on its plate")
    const partsOf = (names: readonly string[]) =>
      names.filter((name) => name === "skillet").length
    expect(partsOf(away)).toBeGreaterThan(0)
    const full = { ...carried, pancakes: "burnt", since: 1 } as const
    expect(partsOf(seen({ trays: { skillet: full } }))).toBeGreaterThan(
      partsOf(away),
    )
  })
})
