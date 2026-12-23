import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { startAt, frontOf } from "./helpers/newGame"

test("fills the screen from the menu over a game, and goes back", async ({
  page,
}) => {
  await startAt(page, frontOf("hallway", "lobby"))
  const isFull = () => page.evaluate(() => Boolean(document.fullscreenElement))
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Full screen", exact: true }).click()
  await expect.poll(isFull).toBe(true)
  await page.getByRole("button", { name: "Leave full screen" }).click()
  await expect.poll(isFull).toBe(false)
  await expect(page.getByRole("dialog")).toBeVisible()
})
