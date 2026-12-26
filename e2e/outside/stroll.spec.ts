import { expect, type Page } from "@playwright/test"
import { PLACES } from "@/src/outside/town/sim/map/places"
import { test } from "../helpers/drawing"
import { startNewGame } from "../helpers/newGame"
import { countPrograms } from "../helpers/programs"

const TILE = 3200
const ownFighter = (page: Page) =>
  page.evaluate(
    () => Object.values(window.__newGameTestApi!.getState().yard!.fighters)[0],
  )
/** The sheet over the town, until it is built. */
const isOpen = (page: Page) =>
  expect(page.getByText("The door of the inn shuts behind you.")).toHaveCount(0)
const goTo = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([x, y]) => {
      const { yard } = window.__newGameTestApi!.getState()
      Object.assign(Object.values(yard!.fighters)[0], { x, y })
    },
    [Math.round(x * TILE), Math.round(y * TILE)],
  )

test("one walks out into the town, shoots, and nothing of it is saved", async ({
  page,
}) => {
  const kept = () => page.evaluate(() => JSON.stringify(localStorage))
  await startNewGame(page, "&event=stroll&quiet")
  await isOpen(page)
  const before = await kept()
  const { x } = await ownFighter(page)
  await page.mouse.move(700, 200)
  await page.mouse.down()
  await expect
    .poll(async () => (await ownFighter(page)).fired)
    .toBeGreaterThan(1)
  await page.mouse.up()
  await page.keyboard.down("ArrowDown")
  await expect.poll(async () => (await ownFighter(page)).x).toBeGreaterThan(x)
  await page.keyboard.up("ArrowDown")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeVisible()
  expect(await kept()).toBe(before)
})

test("no place of the town makes a shader anew @draws", async ({ page }) => {
  const programs = await countPrograms(page)
  await startNewGame(page, "&event=stroll")
  await isOpen(page)
  const first = await programs()
  for (const { at } of PLACES.slice(0, 8)) {
    await goTo(page, at.x, at.y)
    await page.waitForTimeout(150)
  }
  expect(await programs()).toBe(first)
})
