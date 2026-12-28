// @vitest-environment jsdom
import { expect, it } from "vitest"
import type { WholeState } from "@/src/game/sim/state"
import { chestIn } from "@/src/game/sim/storeroom"
import { inCells } from "@/src/outside/town/sim/chest"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { NO_INPUT } from "@/src/shared/sim/input"
import { begun, withAt, withTown } from "../sim/days"
import { openBoth, pass } from "./windows"

/* Two windows have the chest at the inn open together, over a link that takes its time. */

const { x, y, width } = chestIn(innWorld)!
const before = { x: x + width / 2, y: y - CONFIG.playerHalfSize - 1 }
const LIES = ["soap", "comb"] as const
const atChest = (players: readonly string[]): WholeState =>
  withTown(withAt(begun(players), before), {
    chest: packOf(LIES, CHEST),
    packs: { [players[0]]: packOf(["wine"]), [players[1]]: [] },
  })
const townOf = (state: WholeState) => state.town!

it("gives a thing that both reach for to one of them, and loses none", async () => {
  const { one, two } = await openBoth(atChest)
  for (const window of [one, two])
    window.do({ ...NO_INPUT, interactPressed: true })
  await pass(1500)
  const { looks, ...town } = townOf(two.state())
  expect(Object.keys(looks!)).toHaveLength(2)
  const choice = `take ${inCells(town).indexOf("soap")}`
  for (const window of [one, two]) window.do({ ...NO_INPUT, choice })
  await pass(1500)
  two.do({ ...NO_INPUT, choice: "all" })
  await pass(1500)
  const towns = [one, two].map((window) => townOf(window.state()))
  expect(towns[1].chest).toEqual(towns[0].chest)
  expect(towns[1].packs).toEqual(towns[0].packs)
  const all = [towns[0].chest, ...Object.values(towns[0].packs)]
  expect(all.flatMap(whatIn).toSorted()).toEqual([...LIES, "wine"].toSorted())
  expect(towns[0].packs.p2).toEqual([])
})
