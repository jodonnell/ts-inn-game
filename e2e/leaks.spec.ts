import { expect, test } from "@playwright/test"
import { bucketIdsOf } from "@/src/sim/buckets"
import { CONFIG } from "@/src/sim/config"
import { leakSpots } from "@/src/sim/leaks"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld } from "@/src/sim/rooms"
import { hasStarted, startAt } from "./helpers/newGame"

const [bucket] = bucketIdsOf(CONFIG)

test("a bucket is set under a leak with E, and fills up", async ({ page }) => {
  const spot = leakSpots(innWorld, CONFIG).find(
    ({ room }) => room === "hallway",
  )!
  const place = { x: spot.x + CONFIG.unitsPerTile, y: spot.y }
  const day = rehearsalOf(innWorld, "roof-leaks", ["p1"])!
  const leaksAt = day.troubles.rain!.from
  await startAt(page, place, {
    ...{ ...day, players: [{ id: "p1", place }] },
    troubles: { ...day.troubles, leaksAt },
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
  await page.goto("/?trouble=roof-leaks&e2e=1")
  await hasStarted(page)
  await expect
    .poll(() =>
      page.evaluate(
        () => Object.keys(window.__newGameTestApi!.getState().leaks).length,
      ),
    )
    .toBeGreaterThan(0)
})
