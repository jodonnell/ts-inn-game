import { expect, type Page } from "@playwright/test"
import { test } from "../helpers/drawing"

/* The game in which one walks and the other watches, in two windows. */

const open = async (page: Page, seat: 1 | 2) =>
  page.goto(`/?event=spotter&e2e=1&seat=${seat}`)
const state = (page: Page) =>
  page.evaluate(() => window.__spotterTestApi!.getState())

const openBoth = async (page: Page) => {
  const watcher = await page.context().newPage()
  await open(page, 1)
  await expect(page.getByText("Nobody is watching yet")).toBeVisible()
  await open(watcher, 2)
  for (const each of [page, watcher])
    await each.waitForFunction(() => window.__spotterTestApi)
  return watcher
}

test("one watches through cameras, and rings a phone in the other's game", async ({
  page,
}) => {
  const watcher = await openBoth(page)
  await expect(watcher.getByRole("heading")).toContainText("MOUNTAIN")
  await expect(watcher.getByRole("button", { name: /Ring/ })).toHaveCount(0)
  await watcher.getByRole("button", { name: "PUMPS" }).click()
  await expect(watcher.getByRole("heading")).toContainText("PUMPS")
  await watcher.getByRole("button", { name: /Ring the phone/ }).click()
  await expect(watcher.getByText(/Line dead/)).toBeVisible()
  await expect
    .poll(async () => (await state(page)).hunt.quietUntil)
    .toBeGreaterThan(0)
})

test("who watches sees the walker go", async ({ page }) => {
  const watcher = await openBoth(page)
  const before = (await state(watcher)).yard.fighters.p1
  await page.bringToFront()
  await page.keyboard.down("s")
  await expect
    .poll(async () => (await state(watcher)).yard.fighters.p1.y)
    .toBeGreaterThan(before.y)
  await page.keyboard.up("s")
})
