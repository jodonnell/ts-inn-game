import { CONFIG } from "@/src/sim/config"
import { junkOf } from "@/src/sim/junk"

import { expect } from "@playwright/test"
import { quietInn as innWorld } from "../test/quietInn"
import { test } from "./helpers/fastGame"
import { stepAt } from "./helpers/innView"
import { BEHIND_DESK, startAt } from "./helpers/newGame"
import { busyMorning } from "../test/sim/busyMorning"

/** All of the cellar is broken up, for the largest numbers there can be. */
const junk = Object.fromEntries(
  [...junkOf(innWorld).keys()].map((id) => [id, "gone"] as const),
)
/** The day on which the storm gets into rooms, which notes tell of just after noon. */
const STORMY = {
  ...busyMorning(innWorld, { seed: 1, players: ["p1"] }),
  ...{ junk, mud: [], guests: [] },
  step: stepAt(CONFIG.cellar.opensOn * 24 + 13),
}

for (const [width, height] of [
  [1440, 900],
  [390, 700],
  [480, 320],
]) {
  test(`notes are clear of the wood and metal in a window of ${width} by ${height}`, async ({
    page,
  }) => {
    // Or the sign would still be on its way down.
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width, height })
    const { players, ...changes } = STORMY
    void players
    await startAt(page, BEHIND_DESK, changes)
    const sign = page.locator(".clock .stock")
    const note = page.locator(".news .note").first()
    await expect(sign).toBeVisible()
    await expect(note).toBeVisible()
    const above = (await sign.boundingBox())!
    const below = (await note.boundingBox())!
    expect(below.y).toBeGreaterThanOrEqual(above.y + above.height)
    // The plaque ends where its sign does, so that nothing else is put over it either.
    const plaque = (await page.locator(".clock").boundingBox())!
    expect(plaque.y + plaque.height).toBeGreaterThanOrEqual(
      above.y + above.height - 0.5,
    )
    const letters = await sign
      .locator("text")
      .evaluateAll((all) =>
        all.map((each) => each.getBoundingClientRect().height),
      )
    for (const high of letters) expect(high).toBeGreaterThanOrEqual(10)
  })
}
