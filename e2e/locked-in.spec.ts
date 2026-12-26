import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { bathroomDoorOf } from "@/src/sim/lockedIn"
import { keyOfMark } from "@/src/sim/oldKeys"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { placeOf } from "@/src/sim/world"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { getState, startAt } from "./helpers/newGame"

test("the old key with the mark of the lock lets a guest out", async ({
  page,
}) => {
  let game: GameState = laterDay(innWorld, {
    ...{ seed: 1, players: ["p1"], event: "locked-in" },
  })
  for (let i = 0; !game.lockedIn; i += 1) {
    if (i > 90 * CONFIG.stepsPerSecond) throw new Error("Nobody is locked in")
    game = tick(innWorld, game, {})
  }
  const { guest, mark } = game.lockedIn
  const room = game.guests.find(({ id }) => id === guest)!.room!
  const door = bathroomDoorOf(innWorld, room)!
  const back = innWorld.rooms[door.to.room].doors.find(
    ({ to }) => to.room === room,
  )!
  const { players: _, ...rest } = game
  void _
  await startAt(page, placeOf(innWorld.rooms, back.to), {
    ...rest,
    oldKeys: {
      ...game.oldKeys,
      [keyOfMark(mark)]: { kind: "carried", by: "p1" },
    },
  })
  await expect(page.getByText("Try the key in the lock")).toBeVisible()
  if (process.env.LOOK) await page.screenshot({ path: process.env.LOOK })
  await page.keyboard.press("e")
  await expect.poll(async () => (await getState(page)).lockedIn).toBeNull()
  const { doors } = await getState(page)
  expect(doors[door.id]).toBe(true)
})
