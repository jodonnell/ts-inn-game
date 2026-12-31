import { Vector4 } from "three"
import { expect, it } from "vitest"
import { MOST_SHOWN } from "@/src/outside/town/render/material"
import { createShowing } from "@/src/outside/town/render/showing"

/* Who is behind a fir, as the camera sees it, has it get thin about them. */

const shownFor = (foes: readonly { x: number; z: number }[], seconds = 2) => {
  const spots = Array.from({ length: MOST_SHOWN }, () => new Vector4())
  const showing = createShowing(spots)
  for (let i = 0; i < seconds * 60; i += 1)
    showing.show({ foes, passed: 1 / 60 })
  return spots.filter(({ w }) => w > 0.5)
}

it("is shown wherever they are, as the firs aren't where they were planted", () => {
  const at = { x: 25, z: 35 }
  expect(shownFor([at]).map(({ x, z }) => ({ x, z }))).toEqual([at])
})

it("is shown bit by bit", () => {
  expect(shownFor([{ x: 25, z: 35 }], 1 / 60)).toEqual([])
})

it("is so for the first of them when there are too many", () => {
  const foes = Array.from({ length: 9 }, (_, i) => ({ x: 8 + i * 3, z: 35 }))
  const shown = shownFor(foes)
  expect(shown).toHaveLength(MOST_SHOWN)
  expect(shown.some(({ x }) => Math.abs(x - foes[0].x) < 0.01)).toBe(true)
})
