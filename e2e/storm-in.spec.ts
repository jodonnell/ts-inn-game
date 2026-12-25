import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, startNewGame } from "./helpers/newGame"

test("a stormy day can be asked for, with people who come in for shelter", async ({
  page,
}) => {
  await startNewGame(page, "&event=storm-in")
  const { guests, stormIn } = await getState(page)
  expect(guests.some(({ shelters }) => shelters)).toBe(false)
  expect(stormIn!.due.length).toBeGreaterThan(0)
  await expect
    .poll(async () =>
      (await getState(page)).guests.some(({ shelters }) => shelters),
    )
    .toBe(true)
})
