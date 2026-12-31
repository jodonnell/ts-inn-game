import { beforeAll, expect, it } from "vitest"
import { folkInside, hasTorch } from "@/src/game/render/refuge/folk"
import { PEOPLE } from "@/src/game/sim/refuge/state"
import { begin, goOut, homeWith } from "../../sim/refuge/evening"
import { havePeople } from "./people"

beforeAll(havePeople)

it("has one carry a flashlight out there, and put it away at home", () => {
  expect(hasTorch(begin().refuge)).toBe(false)
  expect(hasTorch(goOut(begin()).refuge)).toBe(true)
  expect(hasTorch(homeWith(begin(), []).refuge)).toBe(false)
})

it("has each look like nobody else, and the same each time", () => {
  const looks = () => folkInside(begin()).map(({ look }) => look)
  expect(new Set(looks()).size).toBe(PEOPLE.length)
  expect(looks().every((look, i) => look === looks()[i])).toBe(true)
})

it("has Nora hold her hands tight until somebody talks to her", () => {
  const state = begin()
  const does = (refuge = state.refuge) =>
    folkInside({ ...state, refuge }).find(({ id }) => id === "mother")!.does
  expect(does()).toBe("frets")
  const talk = { with: "mother", line: "mother.first" } as const
  expect(does({ ...state.refuge, talk })).toBe("stands")
})
