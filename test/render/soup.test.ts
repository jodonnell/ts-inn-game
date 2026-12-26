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
 * What soup looks like in its pot: see src/render/soup.ts.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const { steps, portions } = CONFIG.recipes.soup
const last = steps.length - 1
const STEP = 5000
const menu = { soup: 0 }
const inn = builtOnce()

const show = (minutes: number, stage = 0, change: Partial<Kitchen> = {}) => {
  const { scene, show } = inn()
  const kitchen: Kitchen = {
    ...{ opensOn: 0, menu, soup: STEP - stepsIn(minutes, CONFIG) },
    ...(stage > 0 && { stage: { soup: stage } }),
    ...change,
  }
  show(still(game({ ann: entrance }, { kitchen, step: STEP })), "ann", false)
  const soup = find(scene, "soup in the pot") as Mesh
  const color = new Color().fromBufferAttribute(
    soup.geometry.getAttribute("color"),
    0,
  )
  const bubbles = find(scene, "bubbles on the soup") as Mesh
  const puffs = find(scene, "over the pot") as Mesh
  const { uThick, uColor } = (puffs.material as ShaderMaterial).uniforms
  return {
    ...{ visible: soup.visible, up: soup.position.y },
    light: color.r + color.g + color.b,
    bubbles: bubbles.visible ? bubbles.geometry.drawRange.count : 0,
    ladle: find(scene, "ladle in the soup")!.rotation.y,
    puffs: puffs.visible ? (uThick.value as number) : 0,
    puffLight: (uColor.value as Color).r,
  }
}

describe("soup in its pot", () => {
  it("bubbles and rises until it is stirred, and then lies still", () => {
    const [fresh, ready] = [show(0.5), show(steps[0].takes)]
    expect(fresh.bubbles).toBe(0)
    expect(ready.bubbles).toBeGreaterThan(0)
    expect(ready.up).toBeGreaterThan(fresh.up)
    const stirred = show(0.5, 1)
    expect(stirred.bubbles).toBe(0)
    expect(stirred.up).toBeLessThan(ready.up)
  })

  it("has the ladle go round as it is stirred", () => {
    const ways = [0.4, 0.8, 1.2].map((minutes) => show(minutes, 1).ladle)
    expect(new Set(ways).size).toBe(3)
    expect(show(8, 1).ladle).toBe(show(9, 1).ladle)
  })

  it("goes black under dark smoke if nobody does", () => {
    const { takes, burnsAfter } = steps[0]
    const [fine, burnt] = [show(takes), show(takes + burnsAfter! + 1)]
    expect(burnt.light).toBeLessThan(0.4 * fine.light)
    expect(burnt.puffs).toBeGreaterThan(0.5)
    expect(burnt.puffLight).toBeLessThan(0.5 * fine.puffLight)
  })

  it("goes down in it with each bowl", () => {
    const ups = Array.from({ length: portions! }, (_, i) =>
      show(200, last, i > 0 ? { served: { soup: i } } : {}),
    ).map(({ up }) => up)
    expect(ups).toEqual(ups.toSorted((one, other) => other - one))
    expect(new Set(ups).size).toBe(portions)
  })

  it("has its pot on the counter once it is bought, unless that is in hand", () => {
    const { scene, show } = inn()
    const seen = (kitchen: Kitchen, trays = {}) => {
      show(still(game({ ann: entrance }, { kitchen, trays })), "ann")
      return shownIn(scene)
    }
    expect(seen({ opensOn: 0 })).not.toContain("pot of soup")
    expect(seen({ opensOn: 0, menu })).toContain("pot of soup")
    const pot = { kind: "carried", by: "ann", soup: "burnt", since: 1 }
    expect(seen({ opensOn: 0, menu }, { pot })).not.toContain("pot of soup")
  })
})
