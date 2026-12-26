import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { bringSnow, isSlush } from "@/src/sim/snowballs"
import { tick } from "@/src/sim/tick"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { countPrograms } from "./helpers/programs"

test("a snowball fight comes in without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  // On a later day, without the wind and the rain of the first
  const calm = momentAt(3 * 24 + 12, innWorld.desk, {
    troubles: { random: 1, day: 3, due: [], seen: [] },
    pileUp: 0,
  })
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  let state = bringSnow(innWorld, calm, CONFIG)
  // With balls in the air, and slush on the floor
  while (!state.snowFight?.balls.length || !state.mud.some(isSlush))
    state = tick(innWorld, state, {})
  await showInn(page, state, ALL_LIGHT)
  expect(await programs()).toBe(before)
})
