import { expect, type Page } from "@playwright/test"
import { townOn } from "@/src/outside/town/sim/map/town"
import { test } from "../helpers/drawing"
import { getPicture, startNewGame } from "../helpers/newGame"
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

test("the old town is still there to be walked in, if asked for", async ({
  page,
}) => {
  await startNewGame(page, "&event=stroll&map=old&quiet")
  await isOpen(page)
  const { x, y } = await ownFighter(page)
  const { starts } = townOn(0, "old").plan
  const far = starts.map((start) =>
    Math.hypot(start.x - x / TILE, start.y - y / TILE),
  )
  expect(Math.min(...far)).toBeLessThan(1)
})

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

for (const map of [undefined, "old"] as const)
  test(`no place of the town (${map ?? "new"}) makes a shader anew @draws`, async ({
    page,
  }) => {
    const programs = await countPrograms(page)
    await startNewGame(page, `&event=stroll${map ? `&map=${map}` : ""}`)
    await isOpen(page)
    const first = await programs()
    for (const { at } of townOn(0, map).plan.places.slice(0, 9)) {
      await goTo(page, at.x, at.y)
      await page.waitForTimeout(150)
    }
    expect(await programs()).toBe(first)
  })

test("it is lighter by day than at night, and no hour of it makes a shader anew @draws", async ({
  page,
}) => {
  // Small, as many pictures are looked at whole.
  await page.setViewportSize({ width: 640, height: 400 })
  const programs = await countPrograms(page)
  await startNewGame(page, "&event=stroll&quiet&night=1&hour=22&weather=dry")
  await isOpen(page)
  const first = await programs()
  /** How bright the picture is on average, of 255, at this hour. */
  const brightAt = async (hour: number) => {
    await page.evaluate((minute) => {
      const { yard, step } = window.__newGameTestApi!.getState()
      Object.assign(yard!.stroll!, { minute })
      Object.assign(yard!.phase, { since: step })
    }, hour * 60)
    await page.waitForTimeout(300)
    const pixels = await getPicture(page)
    return (
      pixels.reduce((sum, each) => sum + ((each >> 8) & 255), 0) / pixels.length
    )
  }
  // Not while it still comes up from black, which is 16 and stays so for a second: any hour is lighter than that.
  let night = 0
  await expect
    .poll(async () => {
      const before = night
      night = await brightAt(22)
      return night > 30 && Math.abs(night / before - 1) < 0.01
    })
    .toBe(true)
  for (const [hour, times] of [
    [6, 1.1],
    // As its light alone wouldn't be, without a longer exposure
    [12, 1.7],
    // Lamps that flicker make it 1.07 to 1.1.
    [19, 1.05],
  ])
    expect(await brightAt(hour), `at ${hour}`).toBeGreaterThan(times * night)
  expect(await programs()).toBe(first)
})
