import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { bucketIdsOf } from "@/src/sim/buckets"
import { CONFIG } from "@/src/sim/config"
import { leakSpots } from "@/src/sim/leaks"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld } from "@/src/sim/rooms"
import { rainOn } from "@/src/sim/weather"
import { startAt, startNewGame } from "./helpers/newGame"

const [bucket] = bucketIdsOf(CONFIG)

test("a bucket is set under a leak with E, and fills up", async ({ page }) => {
  const spot = leakSpots(innWorld, CONFIG).find(
    ({ room }) => room === "hallway",
  )!
  const place = { x: spot.x + CONFIG.unitsPerTile, y: spot.y }
  const options = { seed: 1, players: ["p1"], event: "roof-leaks" }
  const day = laterDay(innWorld, options)
  const [due] = day.troubles.due
  // It has just begun.
  const { from } = rainOn(day.troubles.day, CONFIG)!
  await startAt(page, place, {
    ...{ ...day, players: [{ id: "p1", place }] },
    troubles: { ...day.troubles, due: [{ ...due, at: from }] },
    leaks: { [spot.id]: 0 },
    buckets: { [bucket]: { kind: "carried", by: "p1", water: 0 } },
  })
  await expect(page.getByText("Put the bucket under the leak")).toBeVisible()
  await page.keyboard.press("e")
  await expect
    .poll(() =>
      page.evaluate(
        (id) => window.__newGameTestApi!.getState().buckets[id],
        bucket,
      ),
    )
    .toMatchObject({ kind: "floor", water: expect.any(Number) as unknown })
  await expect(page.getByText("Pick up the bucket")).toBeVisible()
})

test("the address begins a game at the leaking roof", async ({ page }) => {
  await startNewGame(page, "&event=roof-leaks")
  // It begins half an hour of the clock before that: long, without a graphics card.
  await expect
    .poll(
      () =>
        page.evaluate(
          () => Object.keys(window.__newGameTestApi!.getState().leaks).length,
        ),
      { timeout: 60_000 },
    )
    .toBeGreaterThan(0)
})
