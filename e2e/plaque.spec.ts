import { expect } from "@playwright/test"
import { quietInn as innWorld } from "../test/quietInn"
import { test } from "./helpers/fastGame"
import { stepAt } from "./helpers/innView"
import { BEHIND_DESK, startAt } from "./helpers/newGame"
import { busyMorning } from "../test/sim/busyMorning"

/** The day on which the storm gets into rooms, which notes tell of just after noon. */
const STORMY = {
  ...busyMorning(innWorld, { seed: 1, players: ["p1"] }),
  ...{ mud: [], guests: [] },
  step: stepAt(24 + 13),
}

for (const [width, height] of [
  [1440, 900],
  [390, 700],
  [480, 320],
]) {
  test(`notes are clear of the plaque in a window of ${width} by ${height}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width, height })
    const { players, ...changes } = STORMY
    void players
    await startAt(page, BEHIND_DESK, changes)
    const note = page.locator(".news .note").first()
    await expect(note).toBeVisible()
    const plaque = (await page.locator(".clock").boundingBox())!
    const below = (await note.boundingBox())!
    expect(below.y).toBeGreaterThanOrEqual(plaque.y + plaque.height)
  })
}
