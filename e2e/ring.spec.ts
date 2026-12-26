import { CONFIG } from "@/src/sim/config"
import { basinOf } from "@/src/sim/ring"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { startAt } from "./helpers/newGame"

test("one plunges the basin for a ring, and catches it as it comes up", async ({
  page,
}) => {
  const { guests } = createGame(innWorld, { seed: 1, players: [] })
  const guest = guests.find(({ wasHere }) => wasHere)!
  const basin = basinOf(innWorld, guest.room!)!
  // Beside it, as a rail stands in front of it
  const place = {
    x: basin.x - CONFIG.playerHalfSize - 1,
    y: basin.y + basin.height + CONFIG.playerHalfSize + 1,
  }
  const work = CONFIG.ring.workSteps / 2
  await startAt(page, place, { ring: { by: guest.id, since: 0, work } })
  await expect(page.getByText("Plunge the basin")).toBeVisible()
  // In the page, as it is up for no longer than a moment
  await page.evaluate(() => {
    const press = (type: string) =>
      window.dispatchEvent(new KeyboardEvent(type, { code: "KeyE", key: "e" }))
    let isLetGo = false
    window.__newGameTestApi!.watch(({ ring }) => {
      if (ring === "toLose" || ring?.up === undefined) return
      if (isLetGo) press("keydown")
      else press("keyup")
      isLetGo = !isLetGo
    })
    press("keydown")
  })
  await expect
    .poll(
      () =>
        page.evaluate(
          (id) =>
            window
              .__newGameTestApi!.getState()
              .guests.find((each) => each.id === id)?.ring,
          guest.id,
        ),
      { timeout: 20_000 },
    )
    .toBe("back")
})
