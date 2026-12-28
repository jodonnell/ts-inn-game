import { expect, it } from "vitest"
import { hasTorch } from "@/src/game/render/refuge/folk"
import { begin, goOut, homeWith } from "../../sim/refuge/evening"

it("has one carry a flashlight out there, and put it away at home", () => {
  expect(hasTorch(begin().refuge)).toBe(false)
  expect(hasTorch(goOut(begin()).refuge)).toBe(true)
  expect(hasTorch(homeWith(begin(), []).refuge)).toBe(false)
})
