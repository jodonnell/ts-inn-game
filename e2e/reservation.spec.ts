import { isKept } from "@/src/sim/reserved"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, hasStarted } from "./helpers/newGame"

test("a game can begin on a day with a reserved room", async ({ page }) => {
  await page.goto("/?trouble=reservation&e2e=1")
  await hasStarted(page)
  const state = await getState(page)
  expect(isKept(state, state.troubles.reservation!.room)).toBe(true)
  await expect
    .poll(async () => (await getState(page)).step)
    .toBeGreaterThan(state.step)
})
