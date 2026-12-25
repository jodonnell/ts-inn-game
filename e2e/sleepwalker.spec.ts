import { strayOf } from "@/src/sim/sleepwalking"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getRoom, getState, hasStarted } from "./helpers/newGame"

test("who is in bed is told of a sleepwalker, and gets up for them with E", async ({
  page,
}) => {
  await page.goto("/?trouble=sleepwalker&e2e=1")
  await hasStarted(page)
  await expect(page.locator(".in-bed")).toContainText("Somebody is walking")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).players[0].inBed)
    .toBeUndefined()
  expect(await getRoom(page)).toBe("manager-room")
  expect(strayOf(await getState(page))).toBeDefined()
})
