import type {} from "@/src/newGame"
import { expect, test, type Page } from "@playwright/test"

const getPlace = (page: Page) =>
  page.evaluate(() => window.__newGameTestApi?.getState().players[0].place)

test("starts the new game without loading the old one", async ({ page }) => {
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))

  await page.goto("/?new&e2e=1")

  await expect(page.getByText("New game")).toBeVisible()
  expect(requests.filter((url) => /pixi|\/src\/old\//.test(url))).toEqual([])
})

test("starts the old game by default without loading the new one", async ({
  page,
}) => {
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))

  await page.goto("/?e2e=1")

  await expect(page.locator("canvas").first()).toBeVisible()
  expect(requests.filter((url) => /\/src\/old\//.test(url))).not.toEqual([])
  expect(
    requests.filter((url) => /deps\/react|\/src\/(newGame|ui)/.test(url)),
  ).toEqual([])
})

test("walks up the screen and opens a door with E", async ({ page }) => {
  await page.goto("/?new&e2e=1")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "hallway" })
  const start = (await getPlace(page))!

  // The camera looks from the south-east, so up the screen is north-west.
  await page.keyboard.down("ArrowUp")
  await expect
    .poll(async () => (await getPlace(page))!.x)
    .toBeLessThan(start.x - 1000)
  await page.keyboard.up("ArrowUp")
  const beside = (await getPlace(page))!
  expect(beside).toMatchObject({ map: "hallway" })
  expect(beside.y).toBeLessThan(start.y - 1000)

  await page.keyboard.press("e")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "room-1" })
})
