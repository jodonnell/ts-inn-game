import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { countPrograms } from "./helpers/programs"

test("a dog comes in without a shader made anew @draws", async ({ page }) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const place = insideFrontDoor(innWorld)!
  const calm = momentAt(17.5, place)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  const dog = {
    ...{ place, owner: "gus", random: 1, sinceMud: 0 },
    does: "heels" as const,
  }
  await showInn(page, { ...calm, dog }, ALL_LIGHT)
  expect(await programs()).toBe(before)
})
