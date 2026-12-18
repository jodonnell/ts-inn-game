import { expect, test, type Page } from "@playwright/test"
import {
  gotoGame,
  holdKeyUntil,
  setPlayerPosition,
} from "./helpers/gameTestApi"
import type { GameTestApi } from "@/src/old/game/testHooks"

// A queued press acts wherever the player stands when the next tick runs, so
// wait for its result before moving the player again.
const expectKeyInHand = (page: Page, roomId: string) =>
  expect
    .poll(() =>
      page.evaluate(
        (id) =>
          (window.__gameTestApi as GameTestApi)
            .getRooms()
            .find((room) => room.id === id)?.keyHolder,
        roomId,
      ),
    )
    .toBe("player")

const expectConversationClosed = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => window.__gameTestApi?.getConversation?.().isOpen),
    )
    .toBe(false)

test("takes either key, carries it through rooms, and returns it to its hook", async ({
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await gotoGame(page)
  const holders = () =>
    page.evaluate(() =>
      (window.__gameTestApi as GameTestApi)
        .getRooms()
        .map((room) => room.keyHolder),
    )
  await setPlayerPosition(page, 552, 208)
  await expect.poll(holders).toEqual(["rack", "rack"])
  await page.screenshot({ path: testInfo.outputPath("keys-on-rack.png") })
  await page.keyboard.press("e")
  await expect.poll(holders).toEqual(["player", "rack"])
  await page.screenshot({ path: testInfo.outputPath("key-carried.png") })
  await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).teleportTo("room"),
  )
  await expect.poll(holders).toEqual(["player", "rack"])
  await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).teleportTo("hallway"),
  )
  await setPlayerPosition(page, 592, 208)
  await page.keyboard.press("e")
  // Nothing should change, so step off to prove a tick has handled the press.
  await holdKeyUntil(page, "s", (position) => (position?.y ?? 0) > 208)
  expect(await holders()).toEqual(["player", "rack"])
  await setPlayerPosition(page, 552, 208)
  await page.keyboard.press("e")
  await expect.poll(holders).toEqual(["rack", "rack"])
  await setPlayerPosition(page, 592, 208)
  await page.keyboard.press("e")
  await expect.poll(holders).toEqual(["rack", "player"])
  await page.keyboard.press("e")
  await expect.poll(holders).toEqual(["rack", "rack"])
  expect(errors).toEqual([])
})

for (const [id, keyX, doorX, mapKey] of [
  ["room-1", 552, 128, "room"],
  ["room-2", 592, 384, "room1"],
] as const) {
  test(`assigns ${id}, follows the guest, and returns through its door`, async ({
    page,
  }, testInfo) => {
    await gotoGame(page)
    await setPlayerPosition(page, keyX, 208)
    await page.keyboard.press("e")
    await expectKeyInHand(page, id)
    await setPlayerPosition(page, 544, 240)
    await page.keyboard.press("e")
    await expect
      .poll(() =>
        page.evaluate(() => window.__gameTestApi?.getConversation?.().message),
      )
      .toContain("50")
    await expect
      .poll(() =>
        page.evaluate(
          (id) =>
            (window.__gameTestApi as GameTestApi)
              .getRooms()
              .find((room) => room.id === id),
          id,
        ),
      )
      .toMatchObject({ keyHolder: "guest", occupiedGuestId: "guest" })
    await page.screenshot({ path: testInfo.outputPath("payment.png") })
    await page.keyboard.press("e")
    await expectConversationClosed(page)
    await setPlayerPosition(page, doorX, 224)
    await page.keyboard.press("e")
    await expect
      .poll(() =>
        page.evaluate(() => window.__gameTestApi?.getCurrentMapKey?.()),
      )
      .toBe(mapKey)
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window.__gameTestApi as GameTestApi)
              .getCollisionWalls()
              .some(
                (wall) =>
                  wall.x === 280 &&
                  wall.y === 344 &&
                  wall.width === 16 &&
                  wall.height === 8,
              ),
          ),
        { timeout: 12000 },
      )
      .toBe(true)
    await page.screenshot({ path: testInfo.outputPath("guest-in-room.png") })
    await setPlayerPosition(page, 288, 256)
    await page.keyboard.press("e")
    await expect
      .poll(() =>
        page.evaluate(() => window.__gameTestApi?.getCurrentMapKey?.()),
      )
      .toBe("hallway")
    await expect
      .poll(() =>
        page.evaluate(() => window.__gameTestApi?.getPlayerPosition().x),
      )
      .toBe(doorX)
  })
}

test("recovers from a leaking room by exchanging keys at reception", async ({
  page,
}, testInfo) => {
  await gotoGame(page)
  await setPlayerPosition(page, 592, 208)
  await page.keyboard.press("e")
  await expectKeyInHand(page, "room-2")
  await setPlayerPosition(page, 544, 240)
  await page.keyboard.press("e")
  await expect
    .poll(() =>
      page.evaluate(() => window.__gameTestApi?.getConversation?.().message),
    )
    .toContain("50")
  await page.keyboard.press("e")
  await expectConversationClosed(page)
  await setPlayerPosition(page, 96, 280)
  const guestAtReception = () =>
    page.evaluate(() =>
      (window.__gameTestApi as GameTestApi)
        .getCollisionWalls()
        .some(
          (wall) =>
            wall.x === 536 &&
            wall.y === 248 &&
            wall.width === 16 &&
            wall.height === 8,
        ),
    )
  await expect.poll(guestAtReception).toBe(false)
  await expect.poll(guestAtReception, { timeout: 15000 }).toBe(true)
  // Mud in reach takes the interact key, so first scrub the spot at the guest's
  // feet, from the south where only the mud is in reach. That last spot sits
  // exactly at the end of the walk, so rounding can leave it out.
  await setPlayerPosition(page, 544, 290)
  await page.keyboard.down("e")
  try {
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window.__gameTestApi as GameTestApi).getFixtureState("guest-mud-8")
              ?.state ?? "clean",
        ),
      )
      .toBe("clean")
  } finally {
    await page.keyboard.up("e")
  }
  await setPlayerPosition(page, 552, 228)
  await page.keyboard.press("e")
  await expect
    .poll(() =>
      page.evaluate(() => window.__gameTestApi?.getConversation?.().message),
    )
    .toContain("water dripping")
  await page.screenshot({ path: testInfo.outputPath("guest-complaint.png") })
  await page.keyboard.press("e")
  await expectConversationClosed(page)
  await setPlayerPosition(page, 552, 208)
  await page.keyboard.press("e")
  await expectKeyInHand(page, "room-1")
  await setPlayerPosition(page, 552, 228)
  await page.keyboard.press("e")
  await expect
    .poll(() =>
      page.evaluate(() => window.__gameTestApi?.getConversation?.().message),
    )
    .toContain("Thank you for the other room")
  expect(
    await page.evaluate(() => (window.__gameTestApi as GameTestApi).getRooms()),
  ).toMatchObject([
    { id: "room-1", keyHolder: "guest", occupiedGuestId: "guest" },
    { id: "room-2", keyHolder: "rack", occupiedGuestId: null },
  ])
  await page.keyboard.press("e")
  await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).teleportTo("room"),
  )
  await setPlayerPosition(page, 384, 352)
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          (window.__gameTestApi as GameTestApi)
            .getCollisionWalls()
            .some(
              (wall) =>
                wall.x === 280 &&
                wall.y === 344 &&
                wall.width === 16 &&
                wall.height === 8,
            ),
        ),
      { timeout: 12000 },
    )
    .toBe(true)
  await page.screenshot({ path: testInfo.outputPath("replacement-room.png") })
})

test("cleans the guest's trail and finds it still cleaned after returning", async ({
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await gotoGame(page)
  await setPlayerPosition(page, 552, 208)
  await page.keyboard.press("e")
  await expectKeyInHand(page, "room-1")
  await setPlayerPosition(page, 544, 240)
  await page.keyboard.press("e")
  await expect
    .poll(() =>
      page.evaluate(() => window.__gameTestApi?.getConversation?.().message),
    )
    .toContain("50")
  await page.keyboard.press("e")
  const spot = (id: string) =>
    page.evaluate(
      (id) => (window.__gameTestApi as GameTestApi).getFixtureState(id),
      id,
    )
  await expect.poll(() => spot("guest-mud-3")).toMatchObject({ state: "dirty" })
  await setPlayerPosition(page, 504, 280)
  await page.screenshot({ path: testInfo.outputPath("mud-before.png") })
  await page.keyboard.down("e")
  try {
    await expect
      .poll(() => spot("guest-mud-1"), { timeout: 5000 })
      .toMatchObject({ state: "clean" })
  } finally {
    await page.keyboard.up("e")
  }
  await page.screenshot({ path: testInfo.outputPath("mud-after.png") })
  await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).teleportTo("room"),
  )
  await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).teleportTo("hallway"),
  )
  expect(await spot("guest-mud-1")).toMatchObject({ state: "clean" })
  expect(await spot("guest-mud-2")).toMatchObject({ state: "dirty" })
  expect(await spot("guest-mud-3")).toMatchObject({ state: "dirty" })
  expect(errors).toEqual([])
})
