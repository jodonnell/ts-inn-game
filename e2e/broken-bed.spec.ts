import { bedNight } from "../test/sim/bedNight"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { getState, startAt } from "./helpers/newGame"

/** The night on which a bed has just broken. */
const brokenNight = (): GameState => {
  const options = { seed: 1, players: ["p1"] }
  let game = bedNight(innWorld, options)
  while (!game.brokenBed) game = tick(innWorld, game, {})
  return game
}

test("the spare bed is taken hold of with E, and comes along", async ({
  page,
}) => {
  const { players: _, ...night } = brokenNight()
  void _
  const { spare } = night.brokenBed!
  await startAt(page, { x: spare.x + 3200, y: spare.y }, night)
  await expect(page.getByText("Take hold of the bed")).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByText("Let go of the bed")).toBeVisible()
  await page.keyboard.down("d")
  await expect
    .poll(async () => (await getState(page)).brokenBed!.spare.x)
    .toBeGreaterThan(spare.x)
  await page.keyboard.up("d")
})
