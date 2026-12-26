import { expect, type BrowserContext, type Page } from "@playwright/test"
import { test } from "../helpers/drawing"
import { startNewGame } from "../helpers/newGame"
import { countPrograms } from "../helpers/programs"

const fighterOf = (page: Page, i = 0) =>
  page.evaluate(
    (i) => Object.values(window.__newGameTestApi!.getState().yard!.fighters)[i],
    i,
  )
/** To the right of the player, who is near the middle. */
const aimRight = (page: Page) => page.mouse.move(700, 200)

test("one walks, shoots and rolls in the yard, by the keys and the mouse", async ({
  page,
}) => {
  await startNewGame(page, "&event=yard")
  const { x, y } = await fighterOf(page)
  await aimRight(page)
  await page.mouse.down()
  await expect
    .poll(async () => (await fighterOf(page)).fired)
    .toBeGreaterThan(1)
  await page.mouse.up()

  await page.keyboard.down("ArrowDown")
  await expect.poll(async () => (await fighterOf(page)).x).toBeGreaterThan(x)
  expect((await fighterOf(page)).y).toBeGreaterThan(y)

  // The right button rolls, and opens no menu of the browser.
  // Listened for before the click, which may otherwise come first
  const asked = await page.evaluateHandle(() => {
    const heard: { prevented?: boolean } = {}
    window.addEventListener("contextmenu", (event) => {
      heard.prevented = event.defaultPrevented
    })
    return heard
  })
  await page.mouse.click(700, 200, { button: "right" })
  await expect
    .poll(() => asked.evaluate(({ prevented }) => prevented))
    .toBe(true)
  await expect
    .poll(async () => (await fighterOf(page)).rested)
    .toBeGreaterThan(0)
  await page.keyboard.up("ArrowDown")
})

test("a fight is never saved over a game", async ({ page }) => {
  await startNewGame(page, "&event=yard")
  const kept = () => page.evaluate(() => JSON.stringify(localStorage))
  const before = await kept()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeVisible()
  expect(await kept()).toBe(before)
})

const openSeat = async (context: BrowserContext, seat: number) => {
  const page = await context.newPage()
  await page.goto(`/?new&e2e=1&event=yard&seat=${seat}`)
  return page
}

test("what the one who joined shoots is there for both", async ({
  context,
}) => {
  const one = await openSeat(context, 1)
  const two = await openSeat(context, 2)
  for (const page of [one, two])
    await page.waitForFunction(() => window.__newGameTestApi)
  await aimRight(two)
  await two.mouse.down()
  for (const page of [two, one])
    await expect
      .poll(async () => (await fighterOf(page, 1)).fired)
      .toBeGreaterThan(2)
  expect((await fighterOf(one, 0)).fired).toBe(0)
})

test("a fight makes no shader anew @draws", async ({ page }) => {
  const programs = await countPrograms(page)
  await startNewGame(page, "&event=yard")
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  await aimRight(page)
  await page.mouse.down()
  // Until somebody has come, was shot at, and has hurt them or has burst
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const { burst, fighters } = window.__newGameTestApi!.getState().yard!
          return burst > 0 || Object.values(fighters)[0].hurt !== undefined
        }),
      { timeout: 60_000 },
    )
    .toBe(true)
  expect(await programs()).toBe(before)
})
