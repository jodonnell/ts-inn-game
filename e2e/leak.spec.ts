import { expect, test } from "@playwright/test"
import {
  getCurrentMapKey,
  getFixtureState,
  gotoGame,
  setPlayerPosition,
} from "@/e2e/helpers/gameTestApi"
import {
  getAudioPlayCount,
  installAudioSpy,
  resetAudioPlayCount,
} from "@/e2e/helpers/audioSpy"

test("contains the dripping leak and finds the bucket still there on return", async ({
  page,
}, testInfo) => {
  await installAudioSpy(page)
  await gotoGame(page)
  await setPlayerPosition(page, 384, 224)
  await page.keyboard.press("e")
  await expect.poll(() => getCurrentMapKey(page)).toBe("room1")
  await resetAudioPlayCount(page)
  await expect.poll(() => getAudioPlayCount(page)).toBeGreaterThan(0)
  expect(await getFixtureState(page, "bed-1")).toMatchObject({ state: "clean" })
  expect(await getFixtureState(page, "leak-1")).toMatchObject({
    state: "dirty",
  })
  // Stand outside the wet area's collision buffer, within interaction range.
  await setPlayerPosition(page, 426, 368)
  await page.screenshot({ path: testInfo.outputPath("leak-before.png") })
  await page.keyboard.down("e")
  try {
    await expect
      .poll(() => getFixtureState(page, "leak-1"), { timeout: 12000 })
      .toMatchObject({ state: "contained", progressMs: 8000 })
  } finally {
    await page.keyboard.up("e")
  }
  await page.screenshot({ path: testInfo.outputPath("leak-contained.png") })
  await setPlayerPosition(page, 288, 256)
  await page.keyboard.press("e")
  await expect.poll(() => getCurrentMapKey(page)).toBe("hallway")
  await page.waitForTimeout(300)
  await resetAudioPlayCount(page)
  await page.waitForTimeout(1000)
  expect(await getAudioPlayCount(page)).toBe(0)
  await setPlayerPosition(page, 384, 224)
  await page.keyboard.press("e")
  await expect.poll(() => getCurrentMapKey(page)).toBe("room1")
  expect(await getFixtureState(page, "leak-1")).toMatchObject({
    state: "contained",
  })
  await expect.poll(() => getAudioPlayCount(page)).toBeGreaterThan(0)
})
