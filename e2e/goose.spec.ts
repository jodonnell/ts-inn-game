import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { countPrograms } from "./helpers/programs"

test("a goose comes in, and bites, without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const place = insideFrontDoor(innWorld)!
  const calm = momentAt(17.5, place)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  const goose = { place, does: "gloats", since: calm.step } as const
  const bitten = { left: 20, moveX: 0, moveY: 0 } as const
  const players = calm.players.map((player) => ({ ...player, bitten }))
  await showInn(page, { ...calm, players, goose }, ALL_LIGHT)
  expect(await programs()).toBe(before)
})
