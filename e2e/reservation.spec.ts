import { isKept } from "@/src/sim/reserved"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, hasStarted } from "./helpers/newGame"

test("a game can begin on a day with a reserved room, for which somebody comes", async ({
  page,
}) => {
  await page.goto("/?trouble=reservation&e2e=1")
  await hasStarted(page)
  const state = await getState(page)
  const { room } = state.troubles.reservation!
  expect(isKept(state, room)).toBe(true)
  await expect
    .poll(
      async () =>
        (await getState(page)).guests.some(({ bids }) => bids === room),
      { timeout: 30_000 },
    )
    .toBe(true)
})
