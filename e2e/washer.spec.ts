import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { hallwayOf } from "@/src/sim/washer"
import { middleOf } from "@/src/sim/world"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { getState, startAt } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"

const MIDDLE = middleOf(innWorld.rooms[hallwayOf(innWorld)!].floors[0])
const BESIDE = { ...MIDDLE, x: MIDDLE.x + CONFIG.unitsPerTile }

test("the washer walks along the hallway without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm = momentAt(31, BESIDE)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  for (const does of ["bangs", "off"] as const) {
    const walker = {
      ...{ place: MIDDLE, random: 1, began: calm.step },
      ...{ does, since: calm.step },
    }
    await showInn(page, { ...calm, walker }, ALL_LIGHT)
    expect(await programs()).toBe(before)
  }
})

test("holding E takes the washer by its cord, and it follows", async ({
  page,
}) => {
  const walker = {
    ...{ place: MIDDLE, random: 1, began: 0 },
    ...{ does: "off" as const, since: 0 },
  }
  await startAt(page, BESIDE, { walker })
  await expect(page.getByText("Take the washer by its cord")).toBeVisible()
  await page.keyboard.down("e")
  await expect.poll(async () => (await getState(page)).walker?.by).toBe("p1")
  await page.keyboard.up("e")
  await page.keyboard.down("d")
  await expect
    .poll(async () => (await getState(page)).walker?.place.x)
    .toBeGreaterThan(MIDDLE.x + CONFIG.unitsPerTile)
  await page.keyboard.up("d")
})
