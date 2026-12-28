import { Box3, type Object3D } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { breakfastTable, type Breakfast } from "@/src/game/sim/breakfast"
import { PORTIONS } from "@/src/game/sim/portions"
import type { Town, WholeState } from "@/src/game/sim/state"
import { createBreakfastView, withBurdens } from "@/src/game/render/breakfast"
import { createLarderView } from "@/src/game/render/larder"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { begun, beside, withAt, withTown } from "../sim/days"

/* The breakfast on its way to the table in the lobby, on it, and what is left of it. */

const { unitsPerTile: TILE } = CONFIG
const table = breakfastTable(innWorld)!
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined] as const),
    [createBreakfastView, createLarderView],
  )
})
afterAll(() => inn.dispose())

const lobby = withAt(begun(), beside("table"))
const having = (more: Partial<Town>, state = lobby): WholeState =>
  withTown(state, more)
const day = (more: Partial<Breakfast>): Partial<Town> => ({
  breakfast: { day: 2, had: [], ...more },
})
const seen = (state: WholeState, name: string): readonly Box3[] => {
  const drawn = withBurdens(state)
  inn.show({ previous: drawn, current: drawn, alpha: 1 }, "ann")
  const all: Object3D[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith(name)) all.push(each)
  })
  return all.map((each) => new Box3().setFromObject(each))
}
const NAMES = ["breakfast, thin", "breakfast, proper", "dishes of breakfast"]

it("stands on the table while it is on, and leaves dishes", () => {
  const isSet = (how: "thin" | "proper") => day({ set: { since: 1, how } })
  const all = [isSet("thin"), isSet("proper"), { dishes: true as const }]
  for (const [i, more] of all.entries()) {
    const boxes = NAMES.map((name) => seen(having(more), name))
    expect(boxes.map((each) => each.length)).toEqual(
      NAMES.map((_, at) => (at === i ? 1 : 0)),
    )
    const [box] = boxes[i]
    expect(box.min.y).toBeGreaterThan(0.3)
    expect(box.min.x).toBeGreaterThanOrEqual(table.x / TILE)
    expect(box.max.x).toBeLessThanOrEqual((table.x + table.width) / TILE)
    expect(box.min.z).toBeGreaterThanOrEqual(table.y / TILE)
    expect(box.max.z).toBeLessThanOrEqual((table.y + table.height) / TILE)
  }
  const isGone = having(day({ set: { since: 1, how: "proper" }, isOver: true }))
  for (const name of NAMES) expect(seen(isGone, name)).toEqual([])
})

it("is in both hands of whoever brings it", () => {
  const name = "box of breakfast"
  expect(seen(lobby, name)).toEqual([])
  const [box] = seen(having(day({ carries: "ann" })), name)
  const { x, y } = lobby.players[0].place
  expect(box.min.y).toBeGreaterThan(0.3)
  expect(box.min.x).toBeLessThan(x / TILE + 1)
  expect(box.max.x).toBeGreaterThan(x / TILE - 1)
  expect(box.max.z).toBeGreaterThan(y / TILE - 1)
})

it("is no longer in the larder meanwhile, where an open box stands too", () => {
  const { stock } = begun().town!
  const closet = withAt(begun(), beside("larder"))
  const boxes = (more: Partial<Town>) =>
    seen(
      having({ stock: { ...stock, food: 2 }, ...more }, closet),
      "food in the larder",
    ).length
  expect(boxes({})).toBe(2)
  expect(boxes(day({ carries: "ann" }))).toBe(1)
  expect(boxes({ opened: PORTIONS.box - 1 })).toBe(3)
})
