import { CONFIG } from "@/src/sim/config"
import { todayOf } from "@/src/sim/clock"
import { expect, type Page } from "@playwright/test"
import { areTogether, host, press, status, test } from "./helpers/friends"
import { getState, hasStarted } from "./helpers/newGame"

/** Closes the report and what comes after it, by keys alone. */
const goToBed = async (page: Page) => {
  const paper = page.getByRole("dialog")
  await expect(paper).toContainText("Taken in today")
  const pay = `Pay $${CONFIG.mortgage.perDay}`
  for (const name of ["Continue", pay, "Goodnight"]) {
    const closes = paper.getByRole("button", { name })
    await expect(closes).toBeFocused()
    // The first press only has all of the money counted at once.
    await expect(async () => {
      await page.keyboard.press("Enter")
      await expect(closes).toBeHidden({ timeout: 500 })
    }).toPass()
  }
}
const isUp = async (page: Page) =>
  (await getState(page)).players.every(({ inBed }) => inBed === undefined)

test("a game can skip to Saturday, by the keyboard, and is saved", async ({
  openPage,
}) => {
  const page = await openPage()
  await expect(page.getByRole("button", { name: "Play alone" })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("e")
  await hasStarted(page)
  await goToBed(page)
  await expect.poll(() => isUp(page), { timeout: 60_000 }).toBe(true)
  expect(todayOf(await getState(page), CONFIG)).toBe(1)

  await page.reload()
  const goOn = page.getByRole("button", { name: /^Continue Saturday/ })
  await expect(goOn).toBeFocused()
  // Another new one can skip to it too, once that may take its place.
  await press(page, "Play alone")
  await press(page, "Skip to Saturday")
  await hasStarted(page)
  await expect(page.getByRole("dialog")).toContainText("Taken in today")
})

test("a host skips to Saturday for both, and the friend sees that", async ({
  openPage,
}) => {
  const ana = await openPage()
  await press(ana, "Play with a friend")
  await press(ana, "Skip to Saturday")
  await expect(ana.getByText(/skips to Saturday/)).toBeVisible()
  const code = await ana.locator(".invite .code").textContent()
  const bo = await openPage(`/?new&e2e=1#room=${code}`)
  await press(bo, "Join")
  await expect(bo.getByText(/skips to Saturday/)).toBeVisible()
  await press(bo, "Ready")
  await press(ana, "Ready")
  await areTogether(ana, bo)
  for (const page of [ana, bo])
    await expect(page.getByRole("dialog")).toContainText("Taken in today")
})

test("the friend sees too that a game starts on Friday", async ({
  openPage,
}) => {
  const ana = await openPage()
  const bo = await openPage(await host(ana))
  await press(bo, "Join")
  await expect(status(bo)).toHaveText(/^Ana is here/)
  await expect(bo.getByText("This game starts on Friday.")).toBeVisible()
})

for (const [width, height] of [
  [360, 640],
  [640, 360],
  [1280, 720],
])
  for (const locale of ["en", "es"])
    test(`the day can be chosen in a window of ${width} by ${height}, in ${locale}`, async ({
      openPage,
    }) => {
      const page = await openPage(`/?new&e2e=1&locale=${locale}`)
      await page.setViewportSize({ width, height })
      const skip = page.getByRole("button", { name: /Saturday|sábado/ })
      const fits = async () => {
        await skip.scrollIntoViewIfNeeded()
        await expect(skip).toBeInViewport({ ratio: 1 })
        const isWide = await page
          .locator(".start")
          .evaluate((it) => it.scrollWidth > it.clientWidth)
        expect(isWide).toBe(false)
      }
      await fits()
      // Right below what begins on the first day
      const friend = page.getByRole("button", {
        name: /with a friend|con alguien/,
      })
      const alone = page.getByRole("button", { name: /Play alone|a solas/ })
      const [above, at, below] = await Promise.all(
        [alone, skip, friend].map(async (each) => (await each.boundingBox())!),
      )
      expect(at.y).toBeGreaterThanOrEqual(above.y + above.height)
      expect(at.y + at.height).toBeLessThanOrEqual(below.y)
      await friend.click()
      await fits()
      await skip.click()
      const line = page.getByText(/skips to Saturday|salta al sábado/)
      await line.scrollIntoViewIfNeeded()
      await expect(line).toBeInViewport({ ratio: 1 })
    })
