import { eruptionIn } from "@/src/sim/erupting"
import { innWorld } from "@/src/sim/rooms"
import { middleOf } from "@/src/sim/world"
import { startGeyser } from "@/src/sim/geyser"
import { CONFIG } from "@/src/sim/config"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, hasStarted, startAt } from "./helpers/newGame"

test("a toilet erupts in the game that the address asks for", async ({
  page,
}) => {
  await page.goto("/?trouble=geyser&e2e=1")
  await hasStarted(page)
  await expect
    .poll(async () => (await getState(page)).geyser !== undefined)
    .toBe(true)
})

test("holding E in its bathroom ends it", async ({ page }) => {
  const { players: _, ...before } = startGeyser(
    innWorld,
    rehearsalOf(innWorld, "geyser", ["p1"])!,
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
