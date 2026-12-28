import { expect } from "@playwright/test"
import { afternoonInTown } from "@/src/game/sim/begin"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { behindDesk } from "@/src/game/sim/shopByDay"
import { innWorld } from "@/src/sim/rooms"
import { withoutAskers } from "../../test/game/sim/days"
import { test } from "../helpers/drawing"

/* The shop in a game with a town, which one opens at the desk at any hour. */

test("one buys something by day, and walks off", async ({ page }) => {
  const state = withoutAskers(
    afternoonInTown(innWorld, { seed: 5, players: ["p1"] }),
  )
  const place = behindDesk(innWorld, TOWN_CONFIG)!
  await page.addInitScript(
    (state) => {
      window.__newGameTestTown = () => state
    },
    {
      ...state,
      earned: { inAll: 500, day: 2, onDay: 0 },
      players: state.players.map((each) => ({ ...each, place })),
    },
  )
  await page.goto("/?new&e2e=1&event=town")
  await page.getByRole("button", { name: "Play alone" }).click()
  await expect(page.getByText("Open the shop")).toBeVisible()
  await page.keyboard.press("e")
  const shop = page.getByRole("dialog")
  await expect(shop.getByRole("button", { name: "Close" })).toBeFocused()
  const broom = shop.getByRole("button", { name: "Good broom, $20" })
  // Nothing can be picked at first.
  await expect(broom).toBeEnabled()
  await page.keyboard.press("ArrowDown")
  await expect(broom).toBeFocused()
  await page.keyboard.press("e")
  await expect(shop.getByText("$480")).toBeVisible()
  await page.keyboard.down("w")
  await expect(shop).toBeHidden()
  await page.keyboard.up("w")
  const { players } = await page.evaluate(() =>
    window.__newGameTestApi!.getState(),
  )
  expect(players[0].owns).toEqual(["goodBroom"])
})
