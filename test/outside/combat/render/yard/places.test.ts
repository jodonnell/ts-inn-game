import { expect, it } from "vitest"
import { createPlaces } from "@/src/outside/combat/render/yard/places"

/** How much of a step goes by from one picture to the next */
const FRAME = 1 / 3
const at = (x: number) => ({ x, y: 0 })

it("draws somebody ahead of the last step as they went in it", () => {
  const places = createPlaces()
  const seen = places("foe", at(0), at(100), 0.5, 0)
  expect(seen.x).toBeCloseTo(150)
  expect(places("other", at(0), at(100), -0.5, 0).x).toBeCloseTo(50)
})

it("puts them right little by little if the next step was another", () => {
  const places = createPlaces()
  places("foe", at(0), at(100), 1, 0)
  // It was thought to be at 200, but they have stopped.
  const first = places("foe", at(100), at(100), 0, FRAME)
  expect(first.x).toBeGreaterThan(160)
  let last = first
  for (let i = 0; i < 30; i += 1) {
    const next = places("foe", at(100), at(100), 0, FRAME)
    expect(next.x).toBeLessThanOrEqual(last.x)
    last = next
  }
  expect(last.x).toBeCloseTo(100, 0)
})

it("doesn't glide after who is somewhere else altogether", () => {
  const places = createPlaces()
  places("foe", at(0), at(0), 0, 0)
  expect(places("foe", at(50_000), at(50_000), 0, FRAME).x).toBe(50_000)
})
