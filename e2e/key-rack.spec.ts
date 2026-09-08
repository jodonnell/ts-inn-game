import { expect, test } from "@playwright/test"
import { gotoGame, setPlayerPosition } from "./helpers/gameTestApi"
import type { GameTestApi } from "@/src/game/testHooks"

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
