import { expect } from "@playwright/test"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { firstTripInTown } from "@/src/game/sim/begin"
import type { WholeState } from "@/src/game/sim/state"
import { middleOf } from "@/src/shared/sim/places"
import { innWorld } from "@/src/sim/rooms"
import { test } from "../helpers/drawing"

/** The first trip as it ends: the fuel is in the backpack, and the inn's door right there. */
const almostIn = (): WholeState => {
  const out = firstTripInTown(innWorld, { seed: 5, players: ["p1"] })
  const { yard, town } = out
  const { x, y } = middleOf(TOWN.home.door)
  const own = { ...yard!.fighters.p1, x, y: y + TOWN.home.door.height * 2 }
  const night = { ...town!.night!, packs: { p1: packOf(["littleFuel"]) } }
  return {
    ...out,
    yard: { ...yard!, fighters: { p1: own } },
    town: { ...town!, night },
  }
}

test("the first trip begins by its address, and says what to do", async ({
  page,
}) => {
  await page.goto("/?new&e2e=1&event=first-trip")
  await expect(page.locator(".town-hint")).toContainText("fuel")
  await expect(page.locator(".town-clock")).toHaveCount(0)
})

test("the first trip is over once one walks in with the fuel", async ({
  page,
}) => {
  await page.addInitScript((state) => {
    window.__newGameTestTown = () => state
  }, almostIn())
  await page.goto("/?new&e2e=1&event=town")
  await page.getByRole("button", { name: "Play alone" }).click()
  await expect(page.locator(".town-hint")).toContainText("inside")
  await page.keyboard.down("KeyW")
  await page.keyboard.down("KeyA")
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { yard, town } = window.__newGameTestApi!.getState()
        return yard ? null : town?.stock.littleFuel
      }),
    )
    .toBe(1)
})
