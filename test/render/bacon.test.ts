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
 * Bacon beside the eggs in the pan: see src/render/bacon.ts.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const [{ takes, burnsAfter }] = CONFIG.recipes.bacon.steps
const STEP = 5000
const menu = { juice: 0, pancakes: 0, fullBreakfast: 0 }
const inn = builtOnce()

/** The kitchen with eggs just on, and bacon on for so many minutes. */
const show = (minutes: number | null) => {
  const { scene, show } = inn()
  const kitchen: Kitchen = {
    ...{ opensOn: 0, menu, eggs: STEP - 1 },
    ...(minutes !== null && { bacon: STEP - stepsIn(minutes, CONFIG) }),
  }
  show(still(game({ ann: entrance }, { kitchen, step: STEP })), "ann", true)
  const strips = find(scene, "bacon in the pan") as Mesh
  const colors = strips.geometry.getAttribute("color")
  const all = Array.from({ length: colors.count }, (_, i) =>
    new Color().fromBufferAttribute(colors, i),
  )
  const puffs = find(scene, "over the pan") as Mesh
  const { uThick, uColor } = (puffs.material as ShaderMaterial).uniforms
  return {
    visible: strips.visible,
    curls: strips.scale.y,
    light:
      all.reduce((sum, { r, g, b }) => sum + r + g + b, 0) / (3 * all.length),
    puffs: puffs.visible ? (uThick.value as number) : 0,
    puffLight: (uColor.value as Color).r,
  }
}

describe("bacon in the pan", () => {
  it("is there while it is made, and curls up as it gets done", () => {
    expect(show(null).visible).toBe(false)
    const [raw, done] = [show(1), show(takes)]
    expect(raw.visible).toBe(true)
    expect(done.curls).toBeGreaterThan(2 * raw.curls)
    expect(done.light).toBeLessThan(raw.light)
    expect(done.puffs).toBeGreaterThan(raw.puffs)
  })

  it("burns under dark smoke, while the eggs are still raw", () => {
    const [done, burnt] = [show(takes), show(takes + burnsAfter! + 1)]
    expect(burnt.light).toBeLessThan(0.5 * done.light)
    expect(burnt.puffs).toBeGreaterThan(0.5)
    expect(burnt.puffLight).toBeLessThan(0.5 * done.puffLight)
  })

  it("lies raw beside the cooker once it is on the menu", () => {
    const { scene, show } = inn()
    const seen = (kitchen: Kitchen) => {
      show(still(game({ ann: entrance }, { kitchen })), "ann")
      return shownIn(scene)
    }
    expect(seen({ opensOn: 0 })).not.toContain("raw bacon")
    expect(seen({ opensOn: 0, menu })).toContain("raw bacon")
  })
})
