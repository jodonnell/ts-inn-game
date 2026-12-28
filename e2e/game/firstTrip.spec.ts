import { expect } from "@playwright/test"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { firstTripInTown } from "@/src/game/sim/begin"
import type { WholeState } from "@/src/game/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { test } from "../helpers/drawing"

const [start] = TOWN.home.starts
/** As it ends: the enemy is gone, the fuel in the backpack, and the inn's door right there. */
const almostIn = (): WholeState => {
  const out = firstTripInTown(innWorld, { seed: 5, players: ["p1"] })
  const { yard, town } = out
  const own = { ...yard!.fighters.p1, ...start }
  const first = { came: out.step }
  const night = {
    ...town!.night!,
    first,
    packs: { p1: packOf(["littleFuel"]) },
  }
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
  await page.getByRole("button", { name: "Play alone" }).click()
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
  // The door is right to the south, or the north, and the camera looks from the south-east.
  const isSouth = TOWN.home.door.y > start.y
  for (const key of isSouth ? ["s", "a"] : ["w", "d"])
    await page.keyboard.down(key)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { yard, town } = window.__newGameTestApi!.getState()
        return yard ? null : town?.packs.p1?.map(({ what }) => what)
      }),
    )
    .toEqual(["littleFuel"])
})
