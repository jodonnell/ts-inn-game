import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, hasStarted } from "./helpers/newGame"

test("a stormy day can be asked for, with people who come in for shelter", async ({
  page,
}) => {
  await page.goto("/?trouble=storm-in&e2e=1")
  await hasStarted(page)
  const { guests, troubles, step } = await getState(page)
  expect(guests.some(({ shelters }) => shelters)).toBe(false)
  expect(troubles.stormIn!.due.length).toBeGreaterThan(0)
  await expect
    .poll(async () => (await getState(page)).step)
    .toBeGreaterThan(step + 20)
})
