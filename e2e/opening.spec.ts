import type { SpacePoint } from "@/src/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { sceneAt, sceneStrikes, type ScenePart } from "@/src/sim/scene"
import { expect, test, type Page } from "@playwright/test"
import {
  ALL_LIGHT,
  contrastOf,
  lookAt,
  momentAt,
  openEmptyPage,
  showInn,
  type Seen,
} from "./helpers/innView"
import {
  getPicture,
  getState,
  hasStarted,
  skipScene,
  startNewGame,
} from "./helpers/newGame"

const BLACK = 0xff000000
/** How bright the brightest part of the page is, of 255. */
const brightestOf = (picture: number[]) =>
  picture.reduce(
    (most, color) =>
      Math.max(most, color & 0xff, (color >> 8) & 0xff, (color >> 16) & 0xff),
    0,
  )
const partNow = async (page: Page) =>
  sceneAt(await getState(page))?.part ?? "play"
const waitFor = (page: Page, part: ScenePart) =>
  expect.poll(() => partNow(page), { timeout: 15_000 }).toBe(part)

test("is quite black at first, until the room comes up in the dark", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await expect(page.getByRole("button")).toHaveCount(0)
  expect(new Set(await getPicture(page))).toEqual(new Set([BLACK]))
  await page.setViewportSize({ width: 720, height: 400 })
  expect(new Set(await getPicture(page))).toEqual(new Set([BLACK]))
  // Lightning strikes behind it just before this.
  await waitFor(page, "thunder")
  expect(new Set(await getPicture(page))).toEqual(new Set([BLACK]))
  expect(await partNow(page)).toBe("thunder")

  await waitFor(page, "secondThunder")
  const picture = await getPicture(page)
  expect(brightestOf(picture)).toBeGreaterThan(60)
  // Nothing else is over it, as the clock is in play.
  await expect(page.locator(".ui")).toHaveText("One minute!")
  await waitFor(page, "texts")
  await expect(page.locator(".ui")).toHaveText("")
})

test("can be skipped with the mouse, on a button that keeps quiet until then", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto("/?new&e2e=1")
  await page.getByRole("button", { name: "Play" }).click()
  await hasStarted(page)
  const skip = page.getByRole("button", { name: "Skip" })
  await page.waitForTimeout(300)
  await expect(skip).toHaveCount(0)
  await page.mouse.move(200, 200, { steps: 5 })
  await skip.click()
  await expect(page.locator(".clock")).toContainText("Friday, Spring 13")
  expect((await getState(page)).playFrom).not.toBeNull()
  await expect(skip).toHaveCount(0)
})

test("shows who waits for whom when one of two has asked to skip", async ({
  context,
}) => {
  test.slow()
  const pages = [await context.newPage(), await context.newPage()]
  for (const [i, page] of pages.entries()) {
    await page.setViewportSize({ width: 480, height: 320 })
    await page.goto(`/?new&e2e=1&seat=${i + 1}`)
  }
  const [one, two] = pages
  await hasStarted(one)
  await hasStarted(two)
  await one.keyboard.press("e")
  await expect(one.getByText("Waiting for the other player")).toBeVisible()
  await expect(two.getByText("The other player wants to skip")).toBeVisible()
  await two.getByRole("button", { name: "Skip" }).click()
  for (const page of pages) {
    await expect(page.locator(".clock")).toBeVisible()
    await expect(page.getByText("other player")).toHaveCount(0)
  }
})

test("the bedroom is dark until the lamps come on, but for the windows", async ({
  page,
}) => {
  await openEmptyPage(page)
  const { markers } = innWorld.maps["manager-room"]
  const place = { map: "manager-room", ...markers["by-desk"] }
  const spots = {
    pillow: { x: 1.5, y: 0.55, z: 4.5 },
    daybed: { x: 1.6, y: 0.45, z: 8.1 },
    door: { x: 4.8, y: 1, z: 4 },
    wall: { x: 3.1, y: 1.75, z: 4 },
    farWall: { x: 8.8, y: 1.75, z: 4 },
    floor: { x: 3, y: 0, z: 5.8 },
    farFloor: { x: 6, y: 0, z: 5.6 },
  } satisfies Record<string, SpacePoint>
  const look = async (step: number, playFrom: number | null = null) => {
    const state = momentAt(0, place, { step, playFrom })
    await showInn(page, state, ALL_LIGHT)
    const seen = await lookAt(page, place, Object.values(spots))
    return Object.fromEntries(
      Object.keys(spots).map((name, i) => [name, seen[i]]),
    ) as Record<keyof typeof spots, Seen>
  }
  const strike = sceneStrikes()[1].step
  const dark = await look(strike - 1)
  const flash = await look(strike + 3)
  const length = Object.values(CONFIG.scene.steps).reduce((sum, n) => sum + n)
  const last = await look(length - 1)
  const play = await look(length, length)

  for (const spot of ["wall", "farWall", "farFloor"] as const) {
    expect(dark[spot].light, spot).toBeLessThan(0.5 * play[spot].light)
    expect(flash[spot].light, spot).toBeGreaterThan(1.4 * dark[spot].light)
  }
  // The bed is in the cold light of the windows, and the rest can be made out.
  expect(dark.pillow.light).toBeGreaterThan(3 * dark.farWall.light)
  expect(dark.pillow.b).toBeGreaterThan(1.1 * dark.pillow.r)
  expect(contrastOf(dark.daybed, dark.floor)).toBeGreaterThan(8)
  expect(contrastOf(dark.door, dark.wall)).toBeGreaterThan(8)
  // Play goes on from the last picture of the scene.
  for (const spot of Object.keys(spots) as (keyof typeof spots)[]) {
    expect(contrastOf(last[spot], play[spot]), spot).toBeLessThan(2)
  }
})

test("the room comes up lit and soon when the scene is skipped in black", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  // The room comes up out of the black in a third of a second.
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((canvas) => canvas.style.filter),
    )
    .toBe("")
  expect(brightestOf(await getPicture(page))).toBeGreaterThan(200)
})
