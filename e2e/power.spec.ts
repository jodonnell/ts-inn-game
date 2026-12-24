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
import { countPrograms } from "./helpers/programs"

const box = innWorld.fuseBox!
const { unitsPerTile, stepsPerSecond } = CONFIG
const BY_BOX: Place = {
  x: middleOf(box).x,
  y: box.y + box.height + CONFIG.playerHalfSize + 1,
}
/** A bit further into the hallway, clear of who stands there. */
const IN_HALLWAY: Place = { ...BY_BOX, y: BY_BOX.y + 1.5 * unitsPerTile }

/** Halfway up the wall behind them, so many tiles to the west of them. */
const onWall = (west: number): SpacePoint =>
  toSpace({ x: IN_HALLWAY.x - west * unitsPerTile, y: box.y + box.height }, 1)

test("a power cut leaves it dark but for the torch, and makes no shader anew", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const lit = momentAt(15.5, IN_HALLWAY)
  const look = () =>
    lookAt(page, IN_HALLWAY, [onWall(1.2), onWall(7)]).then((all) =>
      all.map(({ light }) => light),
    )
  await showInn(page, lit, ALL_LIGHT)
  const [, farOn] = await look()
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  // Between two flashes, with the torch on
  const out = { out: lit.step - 2.5 * stepsPerSecond, work: 0 }
  await showInn(page, { ...lit, power: out }, ALL_LIGHT)
  const [near, far] = await look()
  expect(far).toBeLessThan(0.6 * farOn)
  // Dark, but not black
  expect(far).toBeGreaterThan(1)
  expect(near).toBeGreaterThan(1.5 * far)

  const back = { back: out.out }
  await showInn(page, { ...lit, power: back }, ALL_LIGHT)
  expect((await look())[1]).toBeCloseTo(farOn, 0)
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
