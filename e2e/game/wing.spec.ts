import { expect } from "@playwright/test"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { findRoom } from "@/src/sim/world"
import { test } from "../helpers/drawing"

/* The wing of the inn that is won back by hand: the page goes on in a larger inn once one can get in. */

test("one clears the way into the wing, and walks in", async ({ page }) => {
  const state = WING_TRIALS["town-wing"](innWorld, {
    ...{ seed: 5, players: ["p1"] },
  })
  const { workSteps } = TOWN_CONFIG.projects["east-wing"].stages[0]
  const nearlyClear = { stage: 0, work: workSteps - 20, paid: true } as const
  await page.addInitScript(
    (state) => {
      window.__newGameTestTown = () => state
    },
    {
      ...state,
      projects: { ...state.projects, "east-wing": nearlyClear },
    },
  )
  await page.goto("/?new&e2e=1&event=town-wing")
  await page.getByRole("button", { name: "Play alone" }).click()
  await page.waitForFunction(() => window.__newGameTestApi)
  const now = () => page.evaluate(() => window.__newGameTestApi!.getState())
  await expect(page.getByText("Get to work")).toBeVisible()
  await page.keyboard.down("e")
  await expect
    .poll(async () => (await now()).projects?.["east-wing"]?.stage)
    .toBe(1)
  await page.keyboard.up("e")

  await expect(page.getByText("Open the door")).toBeVisible()
  await page.keyboard.press("e")
  // To the east
  for (const key of ["d", "s"]) await page.keyboard.down(key)
  const { hallway } = innWorld.wings!["east-wing"]
  await expect
    .poll(async () => {
      const state = await now()
      return findRoom(worldOf(innWorld, state), state.players[0].place)
    })
    .toBe(hallway)
  for (const key of ["d", "s"]) await page.keyboard.up(key)
})
