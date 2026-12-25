import { laterDay } from "@/src/sim/laterDay"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { expect } from "@playwright/test"
import { letRun, test } from "./helpers/fastGame"
import { getState, roomOf, spotIn, startAt } from "./helpers/newGame"

const edgarIn = ({ guests }: GameState) =>
  guests.find(({ named }) => named === "edgar")

test("the night porter takes a call, and tells who is in the lobby what he promised", async ({
  page,
}) => {
  const place = spotIn("lobby", 11, 10)
  let start = laterDay(innWorld, {
    ...{ seed: 1, players: ["p1"], event: "edgar" },
  })
  start = { ...start, players: [{ id: "p1", place }] }
  while (roomOf(edgarIn(start)?.place) !== "lobby")
    start = tick(innWorld, start, {})
  await startAt(page, place, start)
  const aloud = page.locator(".aloud")
  // Each is only there for some forty frames: the game stands still for every look at it.
  const hears = (text: string) =>
    expect(async () => {
      await letRun([page], 5)
      await expect(aloud.getByText(text)).toBeVisible({ timeout: 200 })
    }).toPass({ timeout: 45_000, intervals: [0] })
  await hears("Front desk, good evening!")
  await hears("Room 1 rang.")
  expect(edgarIn(await getState(page))?.tells).toBeUndefined()
})
