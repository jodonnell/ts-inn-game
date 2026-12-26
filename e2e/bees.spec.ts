import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { countPrograms } from "./helpers/programs"
import { getState, hasStarted } from "./helpers/newGame"

test("bees come in, in a game that begins just before", async ({ page }) => {
  await page.goto("/?new&event=bees&e2e=1")
  await page.getByRole("button", { name: /Play alone/ }).press("Enter")
  await hasStarted(page)
  await expect
    .poll(async () => Boolean((await getState(page)).bees), { timeout: 60_000 })
    .toBe(true)
})

test("bees are drawn without a shader made anew @draws", async ({ page }) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const place = insideFrontDoor(innWorld)!
  const calm = momentAt(17.5, place)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  const bees = { place, random: 1, rests: 10 }
  await showInn(page, { ...calm, bees }, ALL_LIGHT)
  expect(await programs()).toBe(before)
})
