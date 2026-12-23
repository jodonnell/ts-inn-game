import { clockAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { expect } from "@playwright/test"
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

test("a day ends in bed, with its report, and the next begins at 6 AM", async ({
  page,
}) => {
  await startAt(page, BY_BED, evening())
  await expect(page.locator(".news")).toContainText("You can go to bed")
  await page.keyboard.press("e")
  const report = page.getByRole("dialog", { name: "End of the day" })
  await expect(report).toContainText("Taken in today")
  const close = report.getByRole("button", { name: "Good night" })
  await expect(close).toBeFocused()
  // It can't be closed at once, so that no press meant for something else does.
  await expect
    .poll(async () => {
      if (await close.isVisible()) await close.click()
      return report.count()
    })
    .toBe(0)
  await expect
    .poll(async () => (await getState(page)).players[0].inBed)
    .toBeUndefined()
  expect(hourOf(await getState(page))).toBe(CONFIG.bedtime.wakeAt / 60)
  await expect(page.locator(".night")).toHaveCSS("opacity", "0")
})
