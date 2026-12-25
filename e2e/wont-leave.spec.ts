import { laterDay } from "@/src/sim/laterDay"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { createWords } from "@/src/ui/words"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, startNewGame, startAt } from "./helpers/newGame"

const stubborn = ({ guests }: GameState) =>
  guests.find(({ wontLeave }) => wontLeave !== undefined)

test("a guest who won't leave is brought by the address of the page", async ({
  page,
}) => {
  await startNewGame(page, "&event=wont-leave")
  await expect
    .poll(async () => stubborn(await getState(page))?.wontLeave, {
      timeout: 30_000,
    })
    .toBeDefined()
})

test("a guest who won't leave takes money for it", async ({ page }) => {
  const isThere = (state: GameState) =>
    stubborn(state)?.wontLeave === "holdsOut"
  let state = laterDay(innWorld, {
    ...{ seed: 1, players: ["p1"], event: "wont-leave" },
  })
  while (!isThere(state)) state = tick(innWorld, state, {})
  const { room } = stubborn(state)!
  const { players: _, ...changes } = state
  void _
  await startAt(page, innWorld.guestRooms[room!].atDesk!, changes)
  await page.keyboard.press("e")
  const words = createWords("en")
  const pay = page.getByRole("button", { name: words.choice("payToGo", null) })
  await pay.click({ timeout: 15_000 })
  await expect
    .poll(async () => stubborn(await getState(page))?.wontLeave, {
      timeout: 15_000,
    })
    .toBe("paid")
})
