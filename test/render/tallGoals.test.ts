import { Box3, Vector3, type Object3D } from "three"
import { afterAll, expect, it } from "vitest"
import { OUTLINE_REACH } from "@/src/render/outline"
import { CONFIG } from "@/src/sim/config"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { middleOf } from "@/src/sim/world"
import { stairsUpIn, tallInn, tallState } from "../sim/tallInn"
import type { GameState } from "@/src/sim/state"
import { still } from "./still"

/* Stairs that are the way to where something goes, and those that one is called over. */

const inn = createInnScene(tallInn)
afterAll(() => inn.dispose())
const [{ upper }] = stairsUpIn(tallInn)
const down = tallInn.rooms[upper].stairs!.find(({ leads }) => leads === "down")!

it("marks the stairs that lead to where what one holds goes", () => {
  const { entrance } = tallInn.rooms[upper].markers
  const state: GameState = {
    ...tallState,
    players: [{ id: "ann", place: entrance }],
    linen: { "linen-1": { kind: "carried", by: "ann", is: "used" } },
  }
  inn.show(still(state), "ann")
  const shown: Object3D[] = []
  inn.scene.updateMatrixWorld()
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith("goes in ")) shown.push(each)
  })
  expect(shown).not.toEqual([])
  // Seen from up there, and not at the foot of the same stairs
  const { z } = toSpace(middleOf(down.steps))
  for (const mark of shown) {
    expect(mark.name).toBe(`goes in door ${down.id}`)
    expect(mark.getWorldPosition(new Vector3()).z).toBeCloseTo(z, 5)
    // Round the opening in the floor, and not round the steps far below it
    const { min, max } = new Box3().setFromObject(mark)
    const { width, height } = down.steps
    const across = (width + height) / CONFIG.unitsPerTile
    expect(max.y - min.y).toBeLessThan(across / 2 + 2 * OUTLINE_REACH)
  }
})
