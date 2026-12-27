import { writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { type GameState } from "@/src/sim/state"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, hasStarted } from "./helpers/newGame"
import { busyMorning } from "../test/sim/busyMorning"

const game = busyMorning(innWorld, { seed: 1, players: ["p1"] })
/** The first evening in the shop, with no money at all. */
const IN_SHOP: GameState = {
  ...game,
  players: game.players.map((each) => ({
    ...{ ...each, inBed: 0, page: "shop", reads: 0 },
  })),
}

test("Shift and M give money that the shop takes at once", async ({ page }) => {
  await page.goto("/?new&e2e=1")
  await page.evaluate(
    (text) => localStorage.setItem("inn-game/save/alone", text),
    writeSave(IN_SHOP),
  )
  await page.goto("/?new&e2e=1")
  await page.getByRole("button", { name: /^Continu/ }).click()
  await hasStarted(page)
  const shop = page.getByRole("dialog")
  await expect(shop).toContainText("The shop")

  await page.keyboard.press("m")
  await page.keyboard.down("Shift")
  await page.keyboard.down("M")
  // Held down, it repeats.
  await page.keyboard.down("M")
  await page.keyboard.up("M")
  await page.keyboard.up("Shift")
  await expect(shop).toContainText("$1,000")
  await page.keyboard.press("Shift+M")
  await expect(shop).toContainText("$2,000")

  const { price } = CONFIG.shop.goodBroom
  await shop
    .getByRole("button", { name: `$${price}` })
    .first()
    .click()
  await expect
    .poll(async () => moneyOf(await getState(page)))
    .toBe(2 * CONFIG.cheatGives - price)
})
