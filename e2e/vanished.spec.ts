import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { missingIn } from "@/src/sim/vanished"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { startAt } from "./helpers/newGame"

test("a guest who has vanished is told of, looked for with E, and found", async ({
  page,
}) => {
  let state = laterDay(innWorld, {
    ...{ seed: 1, players: ["p1"], event: "vanished" },
  })
  for (let i = 0; !missingIn(state); i += 1) {
    if (i > CONFIG.stepsPerDay) throw new Error("Nobody vanishes")
    state = tick(innWorld, state, {})
  }
  const { id, place } = missingIn(state)!
  const { players: _, ...changes } = state
  void _
  await startAt(page, place, changes)
  await expect(page.getByText(/^A taxi waits for Room \d/)).toBeVisible()
  await expect(page.getByText("E Look for the missing guest")).toBeVisible()
  await page.keyboard.press("KeyE")
  await expect
    .poll(() =>
      page.evaluate(
        (guest) =>
          window
            .__newGameTestApi!.getState()
            .guests.find((each) => each.id === guest)?.plan,
        id,
      ),
    )
    .toBe("bringKey")
  await expect(page.getByText(/^A taxi waits/)).toBeHidden()
})
