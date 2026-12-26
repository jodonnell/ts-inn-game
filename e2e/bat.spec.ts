import { bringBat } from "@/src/sim/bat"
import { lampTapOf } from "@/src/sim/bats"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { roomAt, type Place } from "@/src/sim/world"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { startAt } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"

const [{ hallwayEntrance: DOOR }] = Object.values(innWorld.guestRooms)
const HALLWAY = roomAt(innWorld, DOOR)
/** Under a lamp in the hallway, clear of doors. */
const [UNDER_LAMP] = innWorld.rooms[HALLWAY].lamps
  .map(({ x, y }): Place => ({ x, y: y + CONFIG.playerHalfSize + 1 }))
  .filter(
    (place) =>
      !innWorld.rooms[HALLWAY].doors.some(
        (door) =>
          place.x > door.x - 2 * CONFIG.unitsPerTile &&
          place.x < door.x + door.width + 2 * CONFIG.unitsPerTile,
      ),
  )

test("a bat flies in, and lamps go out for it, without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm = momentAt(24 + 19.5, DOOR)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  const { bat, ...state } = bringBat(innWorld, calm, CONFIG)
  const flies = { ...bat!.flies, place: DOOR }
  for (const dark of [[], [HALLWAY]])
    await showInn(page, { ...state, bat: { ...bat!, flies, dark } }, ALL_LIGHT)
  expect(await programs()).toBe(before)
})

test("E by a lamp puts it out while a bat is about", async ({ page }) => {
  const { bat } = bringBat(innWorld, momentAt(8, UNDER_LAMP), CONFIG)
  expect(lampTapOf(innWorld, { bat }, UNDER_LAMP, CONFIG)).not.toBeNull()
  await startAt(page, UNDER_LAMP, { bat })
  await expect(page.getByText("Put out the lamps")).toBeAttached()
  await page.keyboard.press("e")
  await expect(page.getByText("Light the lamps")).toBeAttached()
})
