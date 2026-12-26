import { afterAll, describe, expect, it } from "vitest"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { patchAt } from "@/src/sim/mud"
import type { GameState } from "@/src/sim/state"
import { EATER } from "../sim/breakfastTime"
import { cabinet, eating } from "../sim/cheeseNight"
import { withGuest } from "../sim/states"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

/*
 * Somebody who eats in the kitchen at night, and the crumbs of it: see cheese.ts in src/sim.
 */

describe("a hungry guest in the picture", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())
  const shown = (state: GameState) => {
    inn.show(still(state), "ann")
    return inn.scene
  }
  const deed = (state: GameState) =>
    deedOf(world, state, { kind: "guest", id: EATER }, CONFIG)

  it("faces the stores with a tray in hand, but only as they eat", () => {
    const eats = deed(eating(5))
    expect(eats.holds).toBe("breakfastTray")
    expect(eats.towards!.x).toBeGreaterThanOrEqual(cabinet.x)
    const goes = withGuest(eating(5), EATER, {
      cheese: { does: "goes", since: 0 },
    })
    expect(deed(goes).holds).toBeNull()
    expect(shownIn(shown(eating(5)))).toContain(`taken by ${EATER}`)
    expect(shownIn(shown(goes))).not.toContain(`taken by ${EATER}`)
  })

  it("wears what they sleep in if they were in bed", () => {
    const shapeOf = (state: GameState) => {
      const mesh = shown(state).getObjectByName(EATER)!
      return "geometry" in mesh ? mesh.geometry : null
    }
    const abed = withGuest(eating(5), EATER, { abed: true })
    const [up, fromBed] = [eating(5), abed].map(shapeOf)
    expect(up).not.toBeNull()
    expect(fromBed).not.toBe(up)
  })

  it("leaves crumbs that look other than mud", () => {
    const state = eating(5)
    const { place } = state.players[0]
    const patch = patchAt(place, { id: EATER }, 1, CONFIG)
    const namesWith = (id: string) =>
      shownIn(shown({ ...state, mud: [{ ...patch, id }] }))
    expect(namesWith(patch.id)).not.toContain("crumbs")
    const names = namesWith(`${patch.id}-crumbs`)
    expect(names).toContain("crumbs")
    expect(names).not.toContain("mud")
  })
})
