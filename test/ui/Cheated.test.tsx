// @vitest-environment jsdom
import { expect, it } from "vitest"
import { act, render } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import type { Action } from "@/src/shared/session/devices"
import type { GameState, Player } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import { quietInn as inn } from "../quietInn"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

const mount = async (change: Partial<Player>) => {
  const down: Action[] = []
  const controls = createControls([
    {
      ...{ held: () => new Set<Action>(), takePressed: () => down.splice(0) },
      ...{ release() {}, dispose() {} },
    },
  ])
  const pictures = createPictures()
  const playing = { world: inn, playerId: "ann", pictures, controls }
  render(<GameHud words={createWords("en")} playing={playing} />)
  const state: GameState = gameWith({ ann: { place: IN_HALLWAY, ...change } })
  await act(async () => pictures.show(pictureOf(state)))
  const press = (action: Action) =>
    act(async () => {
      down.push(action)
      controls.takeInput(null)
    })
  return { press }
}
const signs = () =>
  [...document.querySelectorAll(".cheated .note")].map((it) => it.textContent)

it.each<[string, Partial<Player>]>([
  ["over the report", { inBed: 0, reads: 0 }],
  ["in bed", { inBed: 0 }],
])("tells %s that a cheat worked, with each press anew", async (_, change) => {
  const { press } = await mount(change)
  await press("interact")
  expect(signs()).toEqual([])
  await press("cheat")
  expect(signs()).toEqual(["+$1,000"])
  const first = document.querySelector(".cheated .note")
  await press("cheat")
  expect(signs()).toEqual(["+$1,000"])
  expect(document.querySelector(".cheated .note")).not.toBe(first)
})

it.each<[string, Partial<Player>]>([
  ["while they play", {}],
  ["with the mortgage", { inBed: 0, reads: 0, page: "mortgage" }],
  ["in the shop", { inBed: 0, reads: 0, page: "shop" }],
])("leaves it to the sum of money %s", async (_, change) => {
  const { press } = await mount(change)
  await press("cheat")
  expect(signs()).toEqual([])
})
