import { expect, it } from "vitest"
import { FILLINGS } from "@/src/sim/recipes"
import type { Filling } from "@/src/sim/state"
import { Color, type Mesh, type Object3D } from "three"
import { quietInn as world } from "../quietInn"
import { shownIn } from "../shared/render/looking"
import { builtOnce, game } from "./shownInn"
import { still } from "./still"

/*
 * What there is for sandwiches, and what is in one on a tray: see src/render/sandwiches.ts.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const inn = builtOnce()

it("stands in its bowls once sandwiches are bought", () => {
  const { scene, show } = inn()
  const bowls = (menu: object) => {
    const kitchen = { opensOn: 0, menu }
    show(still(game({ ann: entrance }, { kitchen })), "ann")
    return shownIn(scene).filter((name) => name.startsWith("bowl of "))
  }
  expect(bowls({ soup: 0 })).toEqual([])
  expect(bowls({ soup: 0, sandwiches: 0 })).toHaveLength(FILLINGS.length)
})

it("is seen on the tray, each thing by itself", () => {
  const { scene, show } = inn()
  /** The colors of all that is drawn of the tray. */
  const colorsWith = (fillings: readonly Filling[]) => {
    const tray = {
      ...({ kind: "carried", by: "ann", since: 1 } as const),
      ...{ sandwich: "good" as const, fillings },
    }
    show(still(game({ ann: entrance }, { trays: { tray } })), "ann")
    const seen = new Set<number>()
    const look = (object: Object3D) => {
      if (!object.visible) return
      const { geometry, name } = object as Mesh
      const colors = name === "tray" ? geometry?.getAttribute("color") : null
      for (let i = 0; i < (colors?.count ?? 0); i += 1)
        seen.add(new Color().fromBufferAttribute(colors!, i).getHex())
      object.children.forEach(look)
    }
    look(scene)
    return seen
  }
  const full = colorsWith(FILLINGS)
  for (const each of FILLINGS) {
    const without = colorsWith(FILLINGS.filter((other) => other !== each))
    expect(full.difference(without).size, each).toBeGreaterThan(0)
  }
})
