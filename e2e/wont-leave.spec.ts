import { bringerOf } from "@/src/sim/bring"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { createWords } from "@/src/ui/words"
import { expect, test } from "@playwright/test"
import { getState, startNewGame, skipScene, startAt } from "./helpers/newGame"

const stubborn = ({ guests }: GameState) =>
  guests.find(({ wontLeave }) => wontLeave !== undefined)

test("a guest who won't leave is brought by the address of the page", async ({
  page,
}) => {
  await startNewGame(page, "&trouble=wontLeave")
  await skipScene(page)
  await expect
    .poll(async () => stubborn(await getState(page))?.wontLeave)
    .toBeDefined()
})

test("a guest who won't leave takes money for it", async ({ page }) => {
  const isThere = (state: GameState) =>
    stubborn(state)?.wontLeave === "holdsOut"
  let state = bringerOf("wontLeave")!(
    innWorld,
    createGame(innWorld, { seed: 1, players: ["p1"] }),
  )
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
