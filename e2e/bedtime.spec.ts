import { clockAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { expect, type Locator } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, startAt } from "./helpers/newGame"

const BY_BED = innWorld.rooms["manager-room"].markers["by-bed"]
const hourOf = (state: GameState) => clockAt(playStepAt(state)).hour

/** The first evening, after a day in which nobody did anything. */
const evening = () => {
  let state = createGame(innWorld, { seed: 1, players: ["p1"] })
  while (hourOf(state) !== CONFIG.bedtime.from / 60) {
    state = tick(innWorld, state, {})
  }
  const { players: _, ...inn } = state
  void _
  return inn
}

test("a day ends in bed, with its report, the mortgage and the shop, and the next begins at 6 AM", async ({
  page,
}) => {
  await startAt(page, BY_BED, evening())
  await expect(page.locator(".news")).toContainText("You can go to bed")
  await page.keyboard.press("e")
  const report = page.getByRole("dialog", { name: "End of the day" })
  await expect(report).toContainText("Taken in today")
  const close = report.getByRole("button", { name: "Go on" })
  await expect(close).toBeFocused()
  // Nothing can be closed at once, so that no press meant for something else does.
  const clickAway = (button: Locator) =>
    expect
      .poll(async () => {
        if (await button.isVisible()) await button.click()
        return button.count()
      })
      .toBe(0)
  await clickAway(close)
  const mortgage = page.getByRole("dialog", { name: "The mortgage" })
  await expect(mortgage).toContainText("To pay")
  await clickAway(mortgage.getByRole("button"))
  const shop = page.getByRole("dialog", { name: "The shop" })
  await expect(shop).toContainText("Running shoes")
  await clickAway(shop.getByRole("button", { name: "Good night" }))
  await expect
    .poll(async () => (await getState(page)).players[0].inBed)
    .toBeUndefined()
  expect(hourOf(await getState(page))).toBe(CONFIG.bedtime.wakeAt / 60)
  await expect(page.locator(".night")).toHaveCSS("opacity", "0")
})
