import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, hasStarted } from "./helpers/newGame"

test("bees come in, in a game that begins just before", async ({ page }) => {
  await page.goto("/?trouble=bees&e2e=1")
  await hasStarted(page)
  await expect
    .poll(async () => Boolean((await getState(page)).bees), { timeout: 20_000 })
    .toBe(true)
})
