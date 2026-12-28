import { describe, expect, it } from "vitest"
import { CAMERAS, SEES } from "@/src/game/sim/spotter/cameras"
import { layoutOf } from "@/src/game/sim/spotter/layouts"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"

describe("the cameras", () => {
  const near = CAMERAS.filter(({ isMap }) => !isMap)

  it("have each place in the picture where something can lie", () => {
    for (const place of layoutOf(0).hides)
      expect(near.some(({ at }) => farBetween(at, place) < SEES)).toBe(true)
  })

  it("leave the walker unseen somewhere between them", () => {
    const [start] = layoutOf(0).home.starts
    const station = near.find(({ id }) => id === "pumps")!
    const seen = Array.from({ length: 20 }, (_, i) => ({
      x: start.x + ((station.at.x - start.x) * i) / 19,
      y: start.y + ((station.at.y - start.y) * i) / 19,
    })).map((each) => near.some(({ at }) => farBetween(at, each) < SEES))
    expect(seen).toContain(false)
  })

  it("have exactly one from which all of it is seen", () => {
    expect(CAMERAS.filter(({ isMap }) => isMap)).toHaveLength(1)
  })

  it("have a phone in the picture for each that rings", () => {
    for (const { at } of layoutOf(0).phones)
      expect(near.some((each) => farBetween(each.at, at) < SEES)).toBe(true)
  })
})
