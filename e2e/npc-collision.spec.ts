import type { GameTestApi } from "@/src/old/game/testHooks"
import { expect, test } from "@playwright/test"
import {
  getPlayerPosition,
  gotoGame,
  movePlayerToNpc,
} from "@/e2e/helpers/gameTestApi"

test("keeps room collision while the guest waits at reception", async ({
  page,
}) => {
  await gotoGame(page)
  await page.evaluate(() =>
    (window.__gameTestApi as GameTestApi).teleportTo("room"),
  )
  expect(await movePlayerToNpc(page, "guest")).toBe(false)

  const hallwayLoad = await page.evaluate(() => {
    const api = window.__gameTestApi as typeof window.__gameTestApi & {
      setPlayerPosition?: (x: number, y: number) => void
      teleportTo?: (mapKey: string, spawnId?: string) => boolean
      getCollisionWalls?: () => Array<unknown>
      getCurrentMapKey?: () => string | null
    }
    const result = api.teleportTo?.("hallway") ?? false
    api.setPlayerPosition?.(96, 256)
    return {
      result,
      map: api.getCurrentMapKey?.(),
      walls: api.getCollisionWalls?.() ?? [],
    }
  })
  expect(hallwayLoad.result).toBe(true)
  expect(hallwayLoad.map).toBe("hallway")
  expect(hallwayLoad.walls).toContainEqual({
    x: 32,
    y: 320,
    width: 768,
    height: 32,
  })
  await page.keyboard.down("ArrowDown")
  await page.waitForTimeout(1000)
  await page.keyboard.up("ArrowDown")
  expect((await getPlayerPosition(page))?.y ?? 0).toBeLessThan(320)

  await page.evaluate(() => {
    const api = window.__gameTestApi as typeof window.__gameTestApi & {
      setPlayerPosition?: (x: number, y: number) => void
      teleportTo?: (mapKey: string, spawnId?: string) => boolean
    }
    api.teleportTo?.("room")
    api.setPlayerPosition?.(288, 400)
  })

  await page.keyboard.down("ArrowDown")
  await page.waitForTimeout(1000)
  await page.keyboard.up("ArrowDown")

  await expect
    .poll(async () => (await getPlayerPosition(page))?.y ?? 0)
    .toBeLessThan(480)
})
