import { afterAll, describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { innWorld as world } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import { morning } from "../sim/downstairs"
import { still } from "./still"

describe("the notebook of a secret reviewer", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())
  /** Whether a guest like this, seen from the desk, has it with them. */
  const hasNotebook = (change: Partial<Guest>) => {
    const state = morning({ players: { ann: world.desk }, change })
    inn.show(still(state), "ann")
    const [{ id }] = state.guests
    return inn.scene.getObjectByName(`${id}: notebook`)!.visible
  }
  const walks = { plan: "goSit", doing: undefined, place: world.desk } as const

  it("is under their arm on their way through the inn, and nobody else's", () => {
    expect(hasNotebook({ ...walks, reviews: true })).toBe(true)
    expect(hasNotebook(walks)).toBe(false)
  })

  it("is out of the way in bed", () => {
    expect(hasNotebook({ reviews: true })).toBe(false)
  })
})
