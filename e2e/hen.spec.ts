import { innWorld } from "@/src/sim/rooms"
import { CONFIG } from "@/src/sim/config"
import { expect } from "@playwright/test"
import { test } from "./helpers/friends"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { getState } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"

const TILE = CONFIG.unitsPerTile
const { desk } = innWorld
const beside = (across: number, down = 0) => ({
  x: desk.x + across * TILE,
  y: desk.y + down * TILE,
})

test("a hen is about, with eggs, without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm = momentAt(12, desk)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  const bird = { place: beside(2, 0.5), random: 1, sits: 1, lays: 0 }
  const eggs = [beside(1), beside(3, 1)].map((place, i) => ({
    id: `egg-${i}`,
    place,
  }))
  const patch = { ...CONFIG.mudPatch, ...beside(-1.5, 0.5), work: 0 }
  await showInn(
    page,
    {
      ...calm,
      hen: { bird, laid: 3, eggs },
      mud: [{ ...patch, id: "mud-1-egg-2" }],
    },
    ALL_LIGHT,
  )
  expect(await programs()).toBe(before)
})

test("a new game can be asked for in which a hen walks in", async ({
  page,
}) => {
  await page.goto("/?new&e2e=1&event=hen")
  await page.getByRole("button", { name: /Play alone/ }).press("Enter")
  await expect
    .poll(async () => (await getState(page)).hen?.bird !== undefined, {
      // It begins half an hour of the clock before that.
      timeout: 60_000,
    })
    .toBe(true)
})
