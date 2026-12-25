import { eruptionIn } from "@/src/sim/erupting"
import { innWorld } from "@/src/sim/rooms"
import { middleOf } from "@/src/sim/world"
import { startGeyser } from "@/src/sim/geyser"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, startAt, startNewGame } from "./helpers/newGame"

test("a toilet erupts in the game that the address asks for", async ({
  page,
}) => {
  await startNewGame(page, "&event=geyser")
  // It begins half an hour of the clock before that: long, without a graphics card.
  await expect
    .poll(async () => (await getState(page)).geyser !== undefined, {
      timeout: 60_000,
    })
    .toBe(true)
})

test("holding E in its bathroom ends it", async ({ page }) => {
  const { players: _, ...before } = startGeyser(
    innWorld,
    laterDay(innWorld, { seed: 1, players: ["p1"], event: "geyser" }),
    CONFIG,
  )
  void _
  const room = Object.keys(innWorld.guestRooms).find((each) =>
    eruptionIn(before, each),
  )!
  const { bathroom } = innWorld.guestRooms[room]
  const [floor] = innWorld.rooms[bathroom!].floors
  await startAt(page, middleOf(floor), before)
  expect((await getState(page)).geyser).toBeDefined()
  await page.keyboard.down("e")
  await expect
    .poll(async () => (await getState(page)).geyser === undefined)
    .toBe(true)
  await page.keyboard.up("e")
})
