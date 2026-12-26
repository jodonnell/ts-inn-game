import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { singsNow } from "@/src/sim/choir"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { getState, startAt } from "./helpers/newGame"

/** The choir as all of it stands in the lobby, and has just begun to sing. */
const rehearsal = () => {
  let state = laterDay(innWorld, { seed: 1, players: ["p1"], event: "choir" })
  while (!state.choir?.singers.every((each) => singsNow(state, each)))
    state = tick(innWorld, state, {})
  return state
}

test("a choir is seen and heard to sing, and one comes along who is asked", async ({
  page,
}) => {
  const { players: _, ...state } = rehearsal()
  void _
  const [first] = state.choir!.singers
  await startAt(page, { x: first.place.x, y: first.place.y + 800 }, state)
  await expect(page.getByText(/♪/).first()).toBeAttached()
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).choir?.singers[0].after)
    .toBe("p1")
})
