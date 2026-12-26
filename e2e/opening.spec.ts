import { toScreen } from "@/src/shared/render/camera"
import { bedsIn, inBedAt } from "@/src/render/inBed"
import { headOf } from "@/src/render/lying"
import type { SpacePoint } from "@/src/shared/render/space"
import { viewFrom } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import {
  sceneAt,
  sceneStrikes,
  sceneTexts,
  type ScenePart,
} from "@/src/sim/scene"
import { expect, type Locator, type Page } from "@playwright/test"
import { test } from "./helpers/drawing"
import {
  ALL_LIGHT,
  contrastOf,
  inRoomSpace,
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
/** Runs the game of a page whose clock is stopped, a step at a time, to this. */
const runUntil = async (page: Page, part: ScenePart) => {
  for (let steps = 0; (await partNow(page)) !== part; steps += 1) {
    expect(steps, `steps to the ${part}`).toBeLessThan(
      60 * CONFIG.stepsPerSecond,
    )
    await page.clock.fastForward(1000 / CONFIG.stepsPerSecond)
  }
}

test("is quite black at first, until the room comes up in the dark @draws", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  // Stopped, so that no moment passes by while this looks at it, however busy
  // the computer is: the thunder lasts only two and a half seconds.
  await page.clock.install({ time: 0 })
  await startNewGame(page)
  await page.clock.pauseAt(60_000)
  await expect(page.getByRole("button")).toHaveCount(0)
  expect(new Set(await getPicture(page))).toEqual(new Set([BLACK]))
  await page.setViewportSize({ width: 720, height: 400 })
  expect(new Set(await getPicture(page))).toEqual(new Set([BLACK]))
  // Lightning strikes behind it just before this.
  await runUntil(page, "thunder")
  expect(new Set(await getPicture(page))).toEqual(new Set([BLACK]))
  expect(await partNow(page)).toBe("thunder")

  await runUntil(page, "secondThunder")
  const picture = await getPicture(page)
  expect(brightestOf(picture)).toBeGreaterThan(60)
  // Nothing else is over it, as the clock is in play.
  await page.clock.resume()
  await expect(page.locator(".ui")).toHaveText("One minute!")
})

/** Runs the game of a page whose clock is stopped, up to this step. */
const runTo = async (page: Page, step: number) => {
  for (;;) {
    const now = (await getState(page)).step
    if (now >= step) return
    const ms = (1000 / CONFIG.stepsPerSecond) * Math.min(4, step - now)
    await page.clock.fastForward(ms)
  }
}

for (const locale of ["en", "es"]) {
  test(`shows the text clear of the manager, the shout and Skip, in ${locale}`, async ({
    page,
  }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width: 640, height: 360 })
    // Stopped, so that no moment passes by while this looks at it.
    await page.clock.install({ time: 0 })
    await startNewGame(page, `&locale=${locale}`)
    await page.clock.pauseAt(60_000)
    const texts = page.locator(".text")
    const skip = page.locator(".skip button")
    const shout = page.locator(".shout")
    const [first] = sceneTexts()
    const shoutIsOver = first + 2 * CONFIG.stepsPerSecond
    const [bed] = bedsIn(innWorld)
    /** Where the middle of the manager's head is in a window of this size. */
    const headIn = async (size: { width: number; height: number }) => {
      const state = await getState(page)
      const { lying } = inBedAt(bed, state, 0, true)!
      return toScreen(viewFrom(innWorld, bed.start, size), headOf(lying))
    }
    const boxesOf = (what: Locator) =>
      what.evaluateAll((all) =>
        all.map((each) => {
          const { left, right, top, bottom } = each.getBoundingClientRect()
          return { left, right, top, bottom }
        }),
      )
    const checkAt = async (
      [width, height]: readonly [number, number],
      withShout: boolean,
    ) => {
      await page.setViewportSize({ width, height })
      // Another picture, for the shout to move along with it
      await page.clock.fastForward(20)
      const name = `${width} by ${height}`
      const head = await headIn({ width, height })
      const around = 12
      const others = [
        ...(await boxesOf(skip)),
        ...(await boxesOf(shout)),
        {
          ...{ left: head.x - around, right: head.x + around },
          ...{ top: head.y - around, bottom: head.y + around },
        },
      ]
      expect(others).toHaveLength(withShout ? 3 : 2)
      for (const text of await boxesOf(texts)) {
        expect(text.left, name).toBeGreaterThanOrEqual(0)
        expect(text.right, name).toBeLessThanOrEqual(width)
        expect(text.top, name).toBeGreaterThanOrEqual(0)
        for (const other of others) {
          const isClear =
            text.right <= other.left ||
            text.left >= other.right ||
            text.bottom <= other.top ||
            text.top >= other.bottom
          expect(isClear, `${name}: ${JSON.stringify(other)}`).toBe(true)
        }
      }
    }
    const SIZES = [
      ...([
        [1440, 900],
        [1024, 768],
        [640, 360],
      ] as const),
      ...([
        [480, 320],
        [360, 640],
        [600, 600],
        [480, 640],
      ] as const),
    ]

    await runTo(page, first)
    // Any key but E brings up the Skip button.
    await page.keyboard.press("x")
    await expect(texts).toHaveCount(1)
    for (const size of SIZES) await checkAt(size, true)
    await runTo(page, shoutIsOver)
    await expect(shout).toHaveCount(0)
    for (const size of SIZES) await checkAt(size, false)

    await page.keyboard.press("e")
    await page.clock.fastForward(100)
    await expect(page.locator(".clock")).toBeVisible()
    await expect(texts).toHaveCount(0)
  })
}

test("can be skipped with the mouse, on a button that keeps quiet until then", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto("/?new&e2e=1")
  await page.getByRole("button", { name: "Play alone" }).click()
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

test("the bedroom is dark until the lamps come on, but for the windows @draws", async ({
  page,
}) => {
  await openEmptyPage(page)
  const { markers } = innWorld.rooms["manager-room"]
  const place = markers["by-desk"]
  const inside = (point: SpacePoint) => inRoomSpace("manager-room", point)
  const spots = {
    pillow: inside({ x: 1.5, y: 0.55, z: 4.5 }),
    daybed: inside({ x: 1.6, y: 0.45, z: 7.1 }),
    // In the low front wall, beside the wall itself
    door: inside({ x: 3, y: 0.3, z: 8.6 }),
    // Lower than where damp has run down it, and clear of its cracks
    wall: inside({ x: 5, y: 1.3, z: 4 }),
    farWall: inside({ x: 8.8, y: 1.75, z: 4 }),
    floor: inside({ x: 3, y: 0, z: 5.8 }),
    farFloor: inside({ x: 6, y: 0, z: 5.6 }),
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

test("the room comes up lit and soon when the scene is skipped in black @draws", async ({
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
