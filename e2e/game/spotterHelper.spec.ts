import { expect, type Locator, type Page } from "@playwright/test"
import { inTown } from "@/src/game/sim/refuge/places"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { goOutThere } from "@/src/game/sim/spotter/trip"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import { test } from "../helpers/drawing"

/* The game in which one walks and the other watches, for one alone: a helper does the other job. */

/** The game for one, going on from there. */
const openFrom = async (page: Page, from: SpotterState) => {
  await page.addInitScript((state) => {
    window.__spotterTestBegin = () => state
  }, from)
  await page.goto("/?event=spotter&e2e=1&helper=1")
  await page.waitForFunction(() => window.__spotterTestApi)
}

/** The player right there in the diner, of which this is in tiles of the plan. */
const openAt = async (page: Page, spot: Point) => {
  const begun = beginSpotter({ seed: 7, players: ["p1", "p2"] })
  const { yard } = begun
  const p1 = { ...yard.fighters.p1, ...inTown(yard.map, spot) }
  const fighters = { ...yard.fighters, p1 }
  await openFrom(page, { ...begun, yard: { ...yard, fighters } })
}
const walker = (page: Page) =>
  page.evaluate(() => window.__spotterTestApi!.getState().yard.fighters.p2)

test("whoever sits down at the desk flies, and sends the helper about", async ({
  page,
}) => {
  await openAt(page, STATION)
  await page.keyboard.press("e")
  await page.getByRole("button", { name: /Fly the drone/ }).click()
  await expect(page.getByRole("heading", { name: "DRONE" })).toBeVisible()
  const says = page.getByRole("status", { name: "Your helper" })
  await expect(says).toHaveText(/Where to/)
  const before = await walker(page)
  await page.keyboard.down("a")
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.__spotterTestApi!.getState().yard.fighters.p2.x -
          window.__spotterTestApi!.getState().hunt.drone.x,
      ),
    )
    .toBeGreaterThan(15 * 3200)
  await page.keyboard.up("a")
  await page.keyboard.press("q")
  await expect.poll(async () => (await walker(page)).x).toBeLessThan(before.x)
  await page.getByRole("button", { name: "Come home" }).click()
  await expect(says).toHaveText(/the clue/)
})

test("whoever goes out by the door has the helper fly, and is told things", async ({
  page,
}) => {
  await openAt(page, REFUGE.door)
  await page.keyboard.press("e")
  await page.getByRole("button", { name: "Go out" }).click()
  await expect(page.getByRole("status", { name: "Your helper" })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Object.keys(window.__spotterTestApi!.getState().hunt.known).length,
      ),
    )
    .toBeGreaterThan(0)
  await expect(page.getByRole("heading", { name: "DRONE" })).toHaveCount(0)
})

for (const size of [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
])
  test(`what one is told out there isn't written over what the helper says, at ${size.width} wide`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await openAt(page, REFUGE.door)
    await page.keyboard.press("e")
    await page.getByRole("button", { name: "Go out" }).click()
    const boxOf = async (each: Locator) => (await each.boundingBox())!
    const news = await boxOf(page.getByText(/has locked behind you/))
    const says = await boxOf(page.getByRole("status", { name: "Your helper" }))
    expect(news.y).toBeGreaterThanOrEqual(says.y + says.height)
  })

test("nothing is written over it that one has fallen", async ({ page }) => {
  const begun = beginSpotter({ seed: 7, players: ["p1", "p2"] })
  const { yard, hunt, ...out } = goOutThere(begun, "p1")
  // What is said of an open door stays.
  const lock = { ...hunt.lock!, isOpen: true }
  const phase = { kind: "lost", since: Number.MAX_SAFE_INTEGER } as const
  await openFrom(page, {
    ...{ ...out, hunt: { ...hunt, lock } },
    yard: { ...yard, phase },
  })
  await expect(page.getByText("You have been checked out")).toBeVisible()
  await expect(page.getByText("The diner is open.")).toHaveCount(0)
})

test("it is what the plain address opens, with a way to the inn", async ({
  page,
}) => {
  await page.goto("/")
  await expect(
    page.getByRole("link", { name: "Play alone, with a helper" }),
  ).toBeVisible()
  await page.getByRole("link", { name: "The inn" }).click()
  await expect(page.getByRole("button", { name: "Play alone" })).toBeVisible()
})
