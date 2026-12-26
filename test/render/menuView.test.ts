import { describe, expect, it } from "vitest"
import type { Mesh, Scene } from "three"
import { CONFIG } from "@/src/sim/config"
import { stepsToPress } from "@/src/sim/kitchen"
import type { GameState, Kitchen } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { shownIn } from "../shared/render/looking"
import { builtOnce, find, game } from "./shownInn"
import { still } from "./still"

/*
 * What is bought for the kitchen, as it stands on its counter, and what is made there.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const inn = builtOnce()

const show = (
  kitchen: Partial<Kitchen>,
  change: Partial<GameState> = {},
): Scene => {
  const { scene, show } = inn()
  const start = game({ ann: entrance }, { kitchen: { opensOn: 0, ...kitchen } })
  show(still({ ...start, step: 5000, ...change }), "ann")
  return scene as Scene
}
const seen = (...of: Parameters<typeof show>) => shownIn(show(...of))

describe("the press for juice", () => {
  const menu = { juice: 0 }

  it("stands there once it is bought", () => {
    expect(seen({})).not.toContain("press for juice")
    expect(seen({ menu })).toContain("press for juice")
  })

  it("fills a glass as somebody works at it, and that waits full", () => {
    const highOf = (kitchen: Partial<Kitchen>) =>
      (find(show({ menu, ...kitchen }), "juice in the glass") as Mesh).scale.y
    expect(seen({ menu })).not.toContain("juice in the glass")
    const half = highOf({ pressed: Math.floor(stepsToPress(CONFIG) / 2) })
    expect(half).toBeCloseTo(0.5)
    expect(highOf({ juice: 4000 })).toBe(1)
  })

  it("has its glass on a tray", () => {
    const id = "breakfast-tray-1"
    const on = (tray: object) =>
      seen(
        {},
        { trays: { [id]: { kind: "carried", by: "ann", ...tray } } },
      ).filter((name) => name === id).length
    expect(on({ juice: "good", since: 1 })).toBe(on({}) + 1)
  })
})
