import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, roomOf, spotIn, startAt } from "./helpers/newGame"

const edgarIn = ({ guests }: GameState) =>
  guests.find(({ named }) => named === "edgar")

test("the night porter takes a call, and tells who is in the lobby what he promised", async ({
  page,
}) => {
  const place = spotIn("lobby", 11, 10)
  let start = rehearsalOf(innWorld, "edgar", ["p1"])!
  start = { ...start, players: [{ id: "p1", place }] }
  while (roomOf(edgarIn(start)?.place) !== "lobby")
    start = tick(innWorld, start, {})
  await startAt(page, place, start)
  const aloud = page.locator(".aloud")
  const soon = { timeout: 30_000 }
  await expect(aloud.getByText("Front desk, good evening!")).toBeVisible(soon)
  await expect(aloud.getByText("Room 1 rang.")).toBeVisible(soon)
  expect(edgarIn(await getState(page))?.tells).toBeUndefined()
})
