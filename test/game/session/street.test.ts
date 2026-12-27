// @vitest-environment jsdom
import { whatIn } from "@/src/outside/town/sim/packing"
import { expect, it } from "vitest"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { WholeState } from "@/src/game/sim/state"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { goOut } from "@/src/game/sim/leaving"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE, type LootId, type Spot } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Night } from "@/src/outside/town/sim/state"
import { middleOf } from "@/src/shared/sim/places"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { isClear } from "@/src/outside/combat/sim/yard/paths"
import { unhunted } from "../../outside/town/sim/field"
import { atTime, begun } from "../sim/days"
import { doing } from "../../outside/combat/sim/yard/play"
import { openBoth, pass } from "./windows"

/* Two windows are out in the street together, over a link that takes its time. */

const TOWN = mapOf("old")
/** Where two can stand before something. */
const before = ({ x, y, height }: Spot) =>
  [0.5, 1.3].map((along) => ({
    x: x + along * TILE,
    y: y + height + 0.4 * TILE,
  }))
const { ways } = arenasOf(TOWN)
const { radius } = YARD.fighter
/** One that both can stand before, and that is the nearest to both. */
const box = TOWN.spots.find((spot) =>
  before(spot).every(
    (at) =>
      isClear(ways, at, at, radius) &&
      TOWN.spots.every(
        (each) =>
          each === spot || farBetween(at, middleOf(each)) > 2 * NIGHT.reach,
      ),
  ),
)!
const LIES: readonly LootId[] = ["tins", "money", "bottle"]

/** Both stand before a shelf, with nobody about. */
const atShelf = (players: readonly string[]): WholeState => {
  const first = atTime(begun(players), 20 * 60)
  const out = goOut(first, { ...first.town!, map: "old" })
  const yard = out.yard!
  const night: Night = {
    ...unhunted(out.town!.night!),
    lies: { [box.id]: LIES },
  }
  const fighters = Object.fromEntries(
    Object.entries(yard.fighters).map(([id, fighter], i) => [
      id,
      {
        ...fighter,
        ...before(box)[i],
      },
    ]),
  )
  return {
    ...out,
    yard: { ...yard, foes: {}, fighters },
    town: { ...out.town!, night },
  }
}
const nightOf = (state: WholeState) => state.town!.night!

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
    expect(whatIn(nightOf(window.state()).packs.p2).toSorted()).toEqual(
      LIES.toSorted(),
    )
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
  const all = whatIn(Object.values(packs[0]).flat())
  expect(all.filter((each) => each === LIES[0])).toHaveLength(1)
})
