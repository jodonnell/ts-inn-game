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
  await expect(
    page.locator(".aloud").getByText("Front desk, good evening!"),
  ).toBeVisible({ timeout: 30_000 })
    path: "/tmp/claude-0/-home-user-ts-inn-game/e3dfa46a-ff8d-574a-b074-a4484ca6c446/scratchpad/call.png",
  })
  await expect(page.getByText("Room 1 rang.").first()).toBeVisible({
    timeout: 30_000,
  })
    path: "/tmp/claude-0/-home-user-ts-inn-game/e3dfa46a-ff8d-574a-b074-a4484ca6c446/scratchpad/tells.png",
  })
  expect(edgarIn(await getState(page))?.tells).toBeUndefined()
})
