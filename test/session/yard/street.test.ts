// @vitest-environment jsdom
import { expect, it } from "vitest"
import { NO_INPUT } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"
import { goOut } from "@/src/sim/town/leaving"
import { TILE, type LootId } from "@/src/sim/town/place"
import { TOWN } from "@/src/sim/town/theMap"
import type { Night } from "@/src/sim/town/state"
import { atTime, begun } from "../../sim/town/days"
import { doing } from "../../sim/yard/play"
import { openBoth, pass } from "./windows"

/* Two windows are out in the street together, over a link that takes its time. */

const box = TOWN.spots.find(({ id }) => id === "chemist-shelf")!
const LIES: readonly LootId[] = ["tins", "money", "bottle"]

/** Both stand before a shelf, with nobody about. */
const atShelf = (players: readonly string[]): GameState => {
  const first = atTime(begun(players), 20 * 60)
  const out = goOut(first, first.town!)
  const yard = out.yard!
  const night: Night = {
    ...out.town!.night!,
    lies: { [box.id]: LIES },
    minds: {},
  }
  const fighters = Object.fromEntries(
    Object.entries(yard.fighters).map(([id, fighter], i) => [
      id,
      {
        ...fighter,
        x: box.x + (0.5 + i * 1.2) * TILE,
        y: box.y + box.height + 0.5 * TILE,
      },
    ]),
  )
  return {
    ...out,
    yard: { ...yard, foes: {}, fighters },
    town: { ...out.town!, night },
  }
}
const nightOf = (state: GameState) => state.town!.night!

it("opens a shelf at once for who has joined, and both agree on what they take", async () => {
  const { one, two } = await openBoth(atShelf)
  two.do({ ...doing(), interactPressed: true })
  await pass(60)
  expect(nightOf(two.state()).searches.p2?.spot).toBe(box.id)
  expect(nightOf(one.state()).searches.p2).toBeUndefined()
  await pass(6000)
  expect(nightOf(two.state()).uncovered[box.id].shown).toBe(LIES.length)
  two.do({ ...NO_INPUT, choice: "all" })
  await pass(60)
  expect(nightOf(two.state()).packs.p2).toHaveLength(LIES.length)
  await pass(1000)
  for (const window of [one, two])
    expect(nightOf(window.state()).packs.p2.toSorted()).toEqual(LIES.toSorted())
})

it("gives a thing that both reach for to one of them, and never to both", async () => {
  const { one, two } = await openBoth(atShelf)
  for (const window of [one, two])
    window.do({ ...doing(), interactPressed: true })
  await pass(6000)
  for (const window of [one, two]) window.do({ ...NO_INPUT, choice: "take 0" })
  await pass(1500)
  const packs = [one, two].map((window) => nightOf(window.state()).packs)
  expect(packs[1]).toEqual(packs[0])
  expect(packs[0].p2.length + packs[0].p1.length).toBeGreaterThan(0)
  const all = Object.values(packs[0]).flat()
  expect(all.filter((each) => each === LIES[0])).toHaveLength(1)
})
