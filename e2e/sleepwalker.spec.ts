import { strayOf } from "@/src/sim/sleepwalking"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getRoom, getState, startNewGame } from "./helpers/newGame"

test("who is in bed is told of a sleepwalker, and gets up for them with E", async ({
  page,
}) => {
  await startNewGame(page, "&event=sleepwalker")
  await expect(page.locator(".in-bed")).toContainText("Somebody is walking")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).players[0].inBed)
    .toBeUndefined()
  expect(await getRoom(page)).toBe("manager-room")
  expect(strayOf(await getState(page))).toBeDefined()
})
