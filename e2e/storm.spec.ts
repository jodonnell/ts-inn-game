import type { SpacePoint } from "@/src/render/space"
import { openingOf } from "@/src/render/wallThings"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { nearnessOf, strikesOf } from "@/src/sim/storm"
import { expect, test } from "@playwright/test"
import {
  ALL_LIGHT,
  IN_HALLWAY,
  inRoomSpace,
  lookAround,
  momentAt,
  openEmptyPage,
  showInn,
  stepAt,
  type Seen,
} from "./helpers/innView"

const { wall, from, to, bottom, top } = openingOf(
  innWorld.rooms.hallway.windows[1],
)
/** A spot in the glass of a window, from its lower left corner. */
const inGlass = (along: number, up: number): SpacePoint => ({
  x: from + (to - from) * along,
  y: bottom + (top - bottom) * up,
  z: wall,
})
/** Lines across the glass, over the hills and clear of the bars. */
const LINES = [0.35, 0.42, 0.6, 0.7, 0.8].flatMap((up) => [
  [inGlass(0.06, up), inGlass(0.44, up)],
  [inGlass(0.56, up), inGlass(0.94, up)],
])
type Look = Awaited<ReturnType<typeof lookAround>>
const glassIn = (look: Look) =>
  LINES.flatMap(([start, end]) => look.along(start, end))
/** Over the dark ground in front of the hallway. */
const groundIn = (look: Look) =>
  [13, 14, 15].flatMap((z) =>
    look.along(
      inRoomSpace("hallway", { x: 10, y: 0, z }),
      inRoomSpace("hallway", { x: 15, y: 0, z }),
    ),
  )
const meanOf = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0) / values.length
/** How much two looks at the same thing differ. */
const changeBetween = (one: readonly number[], other: readonly number[]) =>
  meanOf(one.map((each, i) => Math.abs(each - other[i])))

const NEXT_DAY = CONFIG.stepsPerDay
const colorfulness = ({ r, g, b }: Seen) =>
  (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b)

test("rain runs past the windows under a dark sky, until it clears", async ({
  page,
}) => {
  await openEmptyPage(page)
  const look = async (step: number) => {
    await showInn(page, momentAt(0, IN_HALLWAY, { step }))
    return lookAround(page, IN_HALLWAY)
  }
  const now = await look(0)
  const calm = await look(NEXT_DAY)
  const sky = inGlass(0.25, 0.85)
  // Over a stretch of it, as a drop of rain can be anywhere
  const skyIn = (look: Look) =>
    meanOf(look.along(inGlass(0.06, 0.85), inGlass(0.44, 0.85)))
  expect(skyIn(now)).toBeLessThan(0.75 * skyIn(calm))
  expect(colorfulness(now.at(sky))).toBeLessThan(
    0.6 * colorfulness(calm.at(sky)),
  )

  const soon = await look(3)
  expect(changeBetween(glassIn(now), glassIn(soon))).toBeGreaterThan(2)
  const calmSoon = await look(NEXT_DAY + 3)
  expect(changeBetween(glassIn(calm), glassIn(calmSoon))).toBeLessThan(0.5)

  // It rains around the room too, but not so much that one looks there.
  const around = changeBetween(groundIn(now), groundIn(soon))
  expect(around).toBeGreaterThan(0.5)
  expect(around).toBeLessThan(6)

  const noon = await look(stepAt(12.5))
  const nextNoon = await look(stepAt(12.5) + NEXT_DAY)
  expect(glassIn(noon)).toEqual(glassIn(nextNoon))

  // Still there, but it doesn't move.
  await page.emulateMedia({ reducedMotion: "reduce" })
  const still = await look(0)
  const later = await look(3)
  expect(changeBetween(glassIn(still), glassIn(later))).toBeLessThan(0.5)
  expect(changeBetween(glassIn(still), glassIn(calm))).toBeGreaterThan(10)
})

test("near lightning falls through the windows, and far only shows in them", async ({
  page,
}) => {
  await openEmptyPage(page)
  const strikes = strikesOf().toSorted((a, b) => nearnessOf(b) - nearnessOf(a))
  const look = async (step: number) => {
    await showInn(page, momentAt(0, IN_HALLWAY, { step }), ALL_LIGHT)
    const seen = await lookAround(page, IN_HALLWAY)
    const floor = Array.from({ length: 30 }, (_, i) =>
      seen.at({ x: from + i / 15, y: 0, z: wall + 1.5 }),
    ).map(({ light }) => light)
    return { glass: meanOf(glassIn(seen)), floor }
  }
  const changeOf = async ({ step }: (typeof strikes)[number]) => {
    const before = await look(step - 1)
    const flash = await look(step + 3)
    return {
      glass: flash.glass / before.glass,
      floor: Math.max(
        ...flash.floor.map((light, i) => light / before.floor[i]),
      ),
    }
  }
  const near = await changeOf(strikes[0])
  const far = await changeOf(strikes.at(-1)!)
  expect(near.glass).toBeGreaterThan(1.5)
  expect(near.floor).toBeGreaterThan(1.5)
  expect(far.glass).toBeGreaterThan(1.15)
  expect(far.glass).toBeLessThan(near.glass)
  expect(far.floor).toBeLessThan(1.05)
})
