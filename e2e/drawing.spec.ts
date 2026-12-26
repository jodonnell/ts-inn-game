import { innWorld } from "@/src/sim/rooms"
import { expect, type Page } from "@playwright/test"
import { test } from "./helpers/drawing"
import { test as withFriend } from "./helpers/friends"
import { getDrawing, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { getPicture } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"

const NOON = 12
const place = innWorld.desk
const SMALL = { width: 320, height: 200 }

/** How many colours there are on the canvas, whoever may look at it. */
const coloursOf = (page: Page) =>
  page.evaluate(async () => {
    const { shown } = window as unknown as {
      shown: { read: () => Promise<string> }
    }
    const bytes = Uint8Array.from(atob(await shown.read()), (each) =>
      each.charCodeAt(0),
    )
    return new Set(new Uint32Array(bytes.buffer)).size
  })

test("a test that says so has the inn drawn @draws", async ({ page }) => {
  await openEmptyPage(page, SMALL)
  await showInn(page, momentAt(NOON, place))
  expect(await coloursOf(page)).toBeGreaterThan(50)
})

test("any other has nothing drawn, and can't look at a picture by mistake", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page, SMALL)
  await showInn(page, momentAt(NOON, place))
  expect(await coloursOf(page)).toBe(1)
  for (const look of [getDrawing, getPicture, programs])
    await expect(look(page)).rejects.toThrow("@draws")
})

withFriend("nor is anything in another browser", async ({ openElsewhere }) => {
  const page = await openElsewhere()
  expect(await page.evaluate(() => window.isUndrawn)).toBe(true)
})
