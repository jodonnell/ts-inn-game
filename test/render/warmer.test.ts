import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { allTrayIds } from "@/src/sim/cooking"
import { lyingAt } from "@/src/sim/loose"
import type { Kitchen, Tray } from "@/src/sim/state"
import { placesOnPass } from "@/src/sim/pass"
import { quietInn as world } from "../quietInn"
import { shownIn } from "../shared/render/looking"
import { builtOnce, game } from "./shownInn"
import { still } from "./still"

/*
 * What is bought for the kitchen besides meals: see src/render/warmer.ts.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const inn = builtOnce()
const seen = (
  menu: NonNullable<Kitchen["menu"]>,
  trays: Readonly<Record<string, Tray>> = {},
) => {
  const { scene, show } = inn()
  const kitchen = { opensOn: 0, menu }
  show(still(game({ ann: entrance }, { kitchen, trays, step: 90 })), "ann")
  return shownIn(scene)
}

it("has as many trays on their shelf as there are", () => {
  const onShelf = (menu: NonNullable<Kitchen["menu"]>) =>
    seen(menu).filter((name) => name.endsWith("on its shelf")).length
  expect(onShelf({})).toBe(CONFIG.breakfast.trays)
  expect(onShelf({ trays: 0 })).toBe(allTrayIds(CONFIG).length)
})

it("has a lamp shine on each tray that stands under it, on the counter", () => {
  const { scene } = inn()
  const menu = { trays: 0, warmer: 0 }
  const lit = (names: readonly string[]) =>
    names.filter((name) => name.startsWith("lamp over tray"))
  expect(seen({ trays: 0 })).not.toContain("warming lamp")
  expect(seen(menu)).toContain("warming lamp")
  expect(lit(seen(menu))).toEqual([])
  const [first, second] = placesOnPass(world, CONFIG).map((place): Tray => ({
    ...lyingAt(place, CONFIG.breakfast.traySize),
    ...{ eggs: "good", since: 1, warm: 5 },
  }))
  const [one, two] = allTrayIds(CONFIG)
  expect(lit(seen(menu, { [one]: second }))).toEqual(["lamp over tray 2"])
  expect(scene.getObjectByName(one)!.position.y).toBeGreaterThan(0.5)
  expect(lit(seen(menu, { [one]: first, [two]: second }))).toHaveLength(2)
})
