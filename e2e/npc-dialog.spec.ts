import type { GameTestApi } from "@/src/old/game/testHooks"
import { expect, test } from "@playwright/test"
import {
  getCurrentMapKey,
  getPlayerPosition,
  getConversation,
  gotoGame,
  movePlayerToNpc,
  setPlayerPosition,
} from "@/e2e/helpers/gameTestApi"

test("guest asks for a room and waits while the player investigates", async ({
  page,
}, testInfo) => {
  await gotoGame(page)
  await expect.poll(() => movePlayerToNpc(page, "guest")).toBe(true)
  await setPlayerPosition(page, 544, 280)
  await page.keyboard.press("e")
  await expect
    .poll(() => getConversation(page))
    .toEqual({
      isOpen: true,
      message:
        "Guest: That storm flooded the road. I'm soaked through and haven't slept all night. Do you have a room?",
    })
  await page.screenshot({ path: testInfo.outputPath("guest-conversation.png") })
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getConversation(page))?.message)
    .toContain("I'll see what I can do")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getConversation(page))?.message)
    .toContain("I'll wait here")
  await page.keyboard.press("e")
  await expect
    .poll(() => getConversation(page))
    .toEqual({ isOpen: false, message: "" })
  const before = await getPlayerPosition(page)
  await page.keyboard.down("ArrowLeft")
  await expect
    .poll(async () => (await getPlayerPosition(page))!.x)
    .toBeLessThan(before!.x - 20)
  await page.keyboard.up("ArrowLeft")
  await setPlayerPosition(page, 128, 224)
  await page.keyboard.press("e")
  await expect.poll(() => getCurrentMapKey(page)).toBe("room")
  expect(await movePlayerToNpc(page, "guest")).toBe(false)
  await page.keyboard.press("e")
  await expect.poll(() => getCurrentMapKey(page)).toBe("hallway")
  await expect.poll(() => movePlayerToNpc(page, "guest")).toBe(true)
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getConversation(page))?.isOpen)
    .toBe(true)
  const rooms = await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).getRooms(),
  )
  expect(rooms.map((room) => room.occupiedGuestId)).toEqual([null, null])
  expect(rooms.map((room) => room.keyHolder)).toEqual(["rack", "rack"])
})

test("turns the opening guest away without a key or payment", async ({
  page,
}, testInfo) => {
  await gotoGame(page)
  await expect.poll(() => movePlayerToNpc(page, "guest")).toBe(true)
  await setPlayerPosition(page, 544, 280)
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getConversation(page))?.message)
    .toContain("Do you have a room")

  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getConversation(page))?.message)
    .toContain("I'll see what I can do")
  await page.keyboard.press("ArrowDown")
  await expect
    .poll(async () => (await getConversation(page))?.message)
    .toContain("> I'm sorry")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getConversation(page))?.message)
    .toContain("keep walking")
  await page.screenshot({ path: testInfo.outputPath("guest-turned-away.png") })
  await page.keyboard.press("e")

  await expect.poll(() => movePlayerToNpc(page, "guest")).toBe(false)
  const rooms = await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).getRooms(),
  )
  expect(rooms.map((room) => room.occupiedGuestId)).toEqual([null, null])
  expect(rooms.map((room) => room.keyHolder)).toEqual(["rack", "rack"])
})

test("does not replay an old interact press at a hallway door", async ({
  page,
}) => {
  await gotoGame(page)

  await setPlayerPosition(page, 32, 32)
  await page.keyboard.press("e")
  await page.waitForTimeout(250)
  await setPlayerPosition(page, 128, 224)
  await page.waitForTimeout(250)

  expect(await getCurrentMapKey(page)).toBe("hallway")
})
