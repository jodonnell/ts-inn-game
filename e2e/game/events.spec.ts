import { expect } from "@playwright/test"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { pieceIn } from "@/src/game/sim/places"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { test } from "../helpers/drawing"

/* What a day at the inn brings in a game with a town, and who one lets in. */

test("one hears out who knocks, and lets them in", async ({ page }) => {
  let state: WholeState = eventInTown(innWorld, {
    ...{ seed: 5, players: ["p1"], event: "no-mask" },
  })
  while (!state.town!.events?.noMask) state = tick(innWorld, state, {})
  const place = insideFrontDoor(innWorld)!
  const players = state.players.map((each) => ({ ...each, place }))
  await page.addInitScript(
    (state) => {
      window.__newGameTestTown = () => state
    },
    { ...state, players },
  )
  await page.goto("/?new&e2e=1&event=town")
  await page.getByRole("button", { name: "Play alone" }).click()
  await page.waitForFunction(() => window.__newGameTestApi)
  const does = () =>
    page.evaluate(
      () =>
        window.__newGameTestApi!.getState().town?.events?.noMask?.does ?? null,
    )
  expect(await does()).toBe("waits")
  for (const says of [/without my mask/, /so clean out here/, /no money/]) {
    await page.keyboard.press("e")
    await expect(page.getByText(says)).toBeVisible()
  }
  await expect(page.getByText(/^Let them in/)).toBeVisible()
  await page.keyboard.press("e")
  await expect.poll(does).toBe("isOdd")
})

test("an address of its own begins a game shortly before an event", async ({
  page,
}) => {
  await page.goto("/?new&e2e=1&event=town-pantry")
  await page.getByRole("button", { name: "Play alone" }).click()
  await page.waitForFunction(() => window.__newGameTestApi)
  await expect(page.getByText(/pattering about/)).toBeVisible({
    timeout: 30_000,
  })
})

test("one holds E at the scrubber until its filter is clean", async ({
  page,
}) => {
  let state: WholeState = eventInTown(innWorld, {
    ...{ seed: 5, players: ["p1"], event: "filter" },
  })
  while (!state.town!.events?.filter) state = tick(innWorld, state, {})
  const { area } = pieceIn(innWorld, "scrubber")!
  const off = TOWN_CONFIG.playerHalfSize + 1
  const place = { x: area.x + off, y: area.y + area.height + off }
  const players = state.players.map((each) => ({ ...each, place }))
  await page.addInitScript(
    (state) => {
      window.__newGameTestTown = () => state
    },
    { ...state, players },
  )
  await page.goto("/?new&e2e=1&event=town")
  await page.getByRole("button", { name: "Play alone" }).click()
  await expect(page.getByText(/^Hold to clean/)).toBeVisible()
  await page.keyboard.down("e")
  await expect(page.getByText(/breathes again/)).toBeVisible()
  await page.keyboard.up("e")
  await expect(page.getByText(/^Hold to clean/)).toBeHidden()
})
