import { toSpace, type SpacePoint } from "@/src/render/space"
import { CONFIG } from "@/src/sim/config"
import { isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { middleOf, type Place } from "@/src/sim/world"
import { expect, test } from "@playwright/test"
import {
  ALL_LIGHT,
  lookAt,
  momentAt,
  openEmptyPage,
  showInn,
} from "./helpers/innView"
import { startAt } from "./helpers/newGame"

const box = innWorld.fuseBox!
const { unitsPerTile, stepsPerSecond } = CONFIG
const BY_BOX: Place = {
  x: middleOf(box).x,
  y: box.y + box.height + CONFIG.playerHalfSize + 1,
}
/** Further into the hallway, clear of the light of its lamp. */
const IN_HALLWAY: Place = {
  x: BY_BOX.x - 5 * unitsPerTile,
  y: BY_BOX.y + 1.5 * unitsPerTile,
}

/** Halfway up the wall behind them, so many tiles to the west of the fuse box. */
const onWall = (west: number): SpacePoint =>
  toSpace({ x: BY_BOX.x - west * unitsPerTile, y: box.y + box.height }, 1)

test("a power cut leaves it dark but for the fuse box, and makes no shader anew", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const counted = window as unknown as { programs: number }
    counted.programs = 0
    const context = WebGL2RenderingContext.prototype
    const create = context.createProgram
    context.createProgram = function () {
      counted.programs += 1
      return create.call(this)
    }
  })
  const programs = () =>
    page.evaluate(() => (window as unknown as { programs: number }).programs)
  await openEmptyPage(page)
  const lit = momentAt(15.5, IN_HALLWAY)
  const look = () => lookAt(page, IN_HALLWAY, [onWall(0.6), onWall(7)])
  await showInn(page, lit, ALL_LIGHT)
  const farOn = (await look())[1].light
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  // The flash, the lamps that fail, and the black after them
  for (const seconds of [0.1, 1.8, 2.3, 3]) {
    const cut = { out: lit.step - seconds * stepsPerSecond, work: 0 }
    await showInn(page, { ...lit, power: cut }, ALL_LIGHT)
  }
  expect((await look())[1].light).toBeLessThan(0.1 * farOn)

  // Between two flashes, as its lamp is on
  const out = { out: lit.step - 4.8 * stepsPerSecond, work: 0 }
  await showInn(page, { ...lit, power: out }, ALL_LIGHT)
  const [near, far] = await look()
  expect(far.light).toBeLessThan(0.6 * farOn)
  // Dark, but not black
  expect(far.light).toBeGreaterThan(1)
  // Its lamp is the one thing that shines.
  expect(near.r).toBeGreaterThan(2 * far.r)

  const back = { back: out.out }
  await showInn(page, { ...lit, power: back }, ALL_LIGHT)
  expect((await look())[1].light).toBeCloseTo(farOn, 0)
  expect(await programs()).toBe(before)
})

test("holding E at the fuse box puts the power back on", async ({ page }) => {
  await startAt(page, BY_BOX, { power: { out: 0, work: 0 } })
  const powerNow = () =>
    page.evaluate(() => window.__newGameTestApi!.getState().power)
  await expect(page.getByText("Put the power back on")).toBeVisible()
  await page.keyboard.down("e")
  await expect
    .poll(async () => isPowerOut({ power: await powerNow() }), {
      timeout: 15_000,
    })
    .toBe(false)
  await page.keyboard.up("e")
  await expect(page.getByText("Put the power back on")).toBeHidden()
})
