import { expect, type Page } from "@playwright/test"
import { afternoonInTown } from "@/src/game/sim/begin"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { placeOfWork } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import { test } from "../helpers/drawing"

/* What is built by hand, with what somebody brought home. */

const open = async (page: Page, state: WholeState) => {
  await page.addInitScript((state) => {
    window.__newGameTestTown = () => state
  }, state)
  await page.goto("/?new&e2e=1&event=town")
  await page.getByRole("button", { name: "Play alone" }).click()
  await page.waitForFunction(() => window.__newGameTestApi)
}
const stateOf = (page: Page) =>
  page.evaluate(() => window.__newGameTestApi!.getState())

test("one builds the worktop of the kitchen, and then sees what the stove takes", async ({
  page,
}) => {
  const state = afternoonInTown(innWorld, { seed: 5, players: ["p1"] })
  const { x, y, width } = placeOfWork(innWorld, "kitchen", 0, TOWN_CONFIG)!
  const place = {
    x: x + width / 2,
    y: y - TOWN_CONFIG.playerHalfSize - 1,
  }
  const { workSteps } = TOWN_CONFIG.projects.kitchen.stages[0]
  const nearlyDone = { stage: 0, work: workSteps - 20, paid: true } as const
  await open(page, {
    ...state,
    projects: { ...state.projects, kitchen: nearlyDone },
    town: { ...state.town!, stock: { ...state.town!.stock, metal: 2 } },
    players: state.players.map((each) => ({ ...each, place })),
  })
  await expect(page.getByText("Get to work")).toBeVisible()
  await page.keyboard.down("e")
  const project = async () => (await stateOf(page)).projects?.kitchen
  await expect.poll(async () => (await project())?.stage).toBe(1)
  await page.keyboard.up("e")
  const missing = page.getByRole("listitem")
  await expect(missing.filter({ hasText: "2/2" })).toBeVisible()
  await expect(missing.filter({ hasText: "0/1" })).toBeVisible()
  await expect(page.getByText(/got as far as the gas station/)).toBeVisible()
})
