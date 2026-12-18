import { expect, test } from "@playwright/test"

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
