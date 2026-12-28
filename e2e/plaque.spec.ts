import { expect } from "@playwright/test"
import { quietInn as innWorld } from "../test/quietInn"
import { CONFIG } from "@/src/sim/config"
import { test } from "./helpers/fastGame"
import { stepAt } from "./helpers/innView"
import { BEHIND_DESK, startAt } from "./helpers/newGame"
import { busyMorning } from "../test/sim/busyMorning"

/** The morning on which two rooms are open again, of which notes tell. */
const REPAIRED = {
  ...busyMorning(innWorld, { seed: 1, players: ["p1"] }),
  ...{ mud: [], guests: [] },
  step: stepAt(2 * 24 + CONFIG.bedtime.wakeAt / 60),
  reopensOn: { "room-4": 2, "room-5": 2 },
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
    const { players, ...changes } = REPAIRED
    void players
    await startAt(page, BEHIND_DESK, changes)
    const note = page.locator(".news .note").first()
    await expect(note).toBeVisible()
    const plaque = (await page.locator(".clock").boundingBox())!
    const below = (await note.boundingBox())!
    expect(below.y).toBeGreaterThanOrEqual(plaque.y + plaque.height)
  })
}
