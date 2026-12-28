import type { SpacePoint } from "@/src/shared/render/space"
import { openingOf } from "@/src/render/windowsAndLamps"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { nearnessOf } from "@/src/shared/sim/lightning"
import { strikesOf } from "@/src/sim/storm"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import {
  ALL_LIGHT,
  awayFrom,
  BY_HALLWAY_WINDOW,
  inGlassOf,
  inRoomSpace,
  lookAround,
  MIDDAY,
  momentAt,
  openEmptyPage,
  showInn,
  stepAt,
  STORMY_NIGHT,
  type Seen,
} from "./helpers/innView"
import { countPrograms } from "./helpers/programs"

/** The window at the west end of the hallway. */
const WINDOW = openingOf(innWorld.rooms.hallway.windows[0])
/** A spot in its glass, from one end of its bottom. */
const inGlass = (along: number, up: number): SpacePoint =>
  inGlassOf(WINDOW, along, up)
/** Lines across the glass, over the hills and clear of the bars. */
const LINES = [0.35, 0.42, 0.6, 0.7, 0.8].flatMap((up) => [
  [inGlass(0.06, up), inGlass(0.44, up)],
  [inGlass(0.56, up), inGlass(0.94, up)],
])
/** Spots all along the top of one half, where the sky is. */
const SKY = Array.from({ length: 20 }, (_, i) => inGlass(0.06 + i * 0.02, 0.85))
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
/** Friday in full daylight, as a sky at dawn has little color that a storm could take from it. */
const IN_RAIN = stepAt(MIDDAY) - NEXT_DAY
/** Monday at the same hour: windows drip through the morning after the storm. */
const ONCE_DRY = IN_RAIN + 3 * CONFIG.stepsPerDay
const colorfulness = ({ r, g, b }: Omit<Seen, "light">) =>
  (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b)

test("rain runs past the windows under a dark sky, until it clears @draws", async ({
  page,
}) => {
  await openEmptyPage(page)
  const look = async (step: number) => {
    await showInn(page, momentAt(0, BY_HALLWAY_WINDOW, { step }))
    return lookAround(page, BY_HALLWAY_WINDOW)
  }
  const now = await look(IN_RAIN)
  const calm = await look(ONCE_DRY)
  // Over a stretch of it, as a drop of rain can be anywhere
  const skyIn = (look: Look) =>
    meanOf(look.along(inGlass(0.06, 0.85), inGlass(0.44, 0.85)))
  expect(skyIn(now)).toBeLessThan(0.75 * skyIn(calm))
  const colorIn = (look: Look) => {
    const seen = SKY.map((spot) => look.at(spot))
    const mean = (of: keyof Seen) => meanOf(seen.map((each) => each[of]))
    return colorfulness({ r: mean("r"), g: mean("g"), b: mean("b") })
  }
  expect(colorIn(now)).toBeLessThan(0.6 * colorIn(calm))

  const soon = await look(IN_RAIN + 3)
  expect(changeBetween(glassIn(now), glassIn(soon))).toBeGreaterThan(2)
  const calmSoon = await look(ONCE_DRY + 3)
  expect(changeBetween(glassIn(calm), glassIn(calmSoon))).toBeLessThan(0.5)

  // It rains around the room too, but not so much that one looks there.
  const around = changeBetween(groundIn(now), groundIn(soon))
  expect(around).toBeGreaterThan(0.5)
  expect(around).toBeLessThan(6)

  // All of the first day, and it is as dark a night as any
  const evening = await look(stepAt(STORMY_NIGHT))
  const eveningSoon = await look(stepAt(STORMY_NIGHT) + 3)
  expect(changeBetween(glassIn(evening), glassIn(eveningSoon))).toBeGreaterThan(
    0.5,
  )
  expect(skyIn(evening)).toBeLessThan(0.5 * skyIn(now))

  const noon = await look(stepAt(MIDDAY))
  // On Sunday it rains again.
  const nextNoon = await look(stepAt(MIDDAY) + 2 * NEXT_DAY)
  expect(glassIn(noon)).toEqual(glassIn(nextNoon))

  // Still there, but it doesn't move.
  await page.emulateMedia({ reducedMotion: "reduce" })
  const still = await look(IN_RAIN)
  const later = await look(IN_RAIN + 3)
  expect(changeBetween(glassIn(still), glassIn(later))).toBeLessThan(0.5)
  expect(changeBetween(glassIn(still), glassIn(calm))).toBeGreaterThan(10)
})

test("it rains by day on a later day, and that makes no shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const [{ from, full, clearsFrom }] = CONFIG.weather
  const look = async (minute: number, later = 0) => {
    const step = stepAt(minute / 60) + later
    await showInn(page, momentAt(0, BY_HALLWAY_WINDOW, { step }), ALL_LIGHT)
    return glassIn(await lookAround(page, BY_HALLWAY_WINDOW))
  }
  const dry = await look(from - 30)
  expect(changeBetween(dry, await look(from - 30, 3))).toBeLessThan(0.5)
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  const rain = await look((full + clearsFrom) / 2)
  const soon = await look((full + clearsFrom) / 2, 3)
  expect(changeBetween(rain, soon)).toBeGreaterThan(1)
  // Under clouds, but by day
  expect(meanOf(rain)).toBeLessThan(0.9 * meanOf(dry))
  expect(meanOf(rain)).toBeGreaterThan(meanOf(await look(23.5 * 60)))
  expect(await programs()).toBe(before)
})

test("near lightning falls through the windows, and far only shows in them @draws", async ({
  page,
}) => {
  await openEmptyPage(page)
  const strikes = strikesOf().toSorted((a, b) => nearnessOf(b) - nearnessOf(a))
  const look = async (step: number) => {
    await showInn(page, momentAt(0, BY_HALLWAY_WINDOW, { step }), ALL_LIGHT)
    const seen = await lookAround(page, BY_HALLWAY_WINDOW)
    // Along the window, where lightning falls through it. Through a window in a
    // side wall that is not as far out as through one in the back: and further
    // out the floor shines with the glass, which far lightning lights too.
    const floor = Array.from({ length: 30 }, (_, i) =>
      seen.at(awayFrom(WINDOW, { ...inGlass(i / 27, 0), y: 0 }, 0.8)),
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
      shades: Math.max(
        ...flash.floor.map((light, i) => light - before.floor[i]),
      ),
    }
  }
  const near = await changeOf(strikes[0])
  const far = await changeOf(strikes.at(-1)!)
  expect(near.glass).toBeGreaterThan(1.5)
  expect(near.floor).toBeGreaterThan(1.5)
  expect(far.glass).toBeGreaterThan(1.15)
  expect(far.glass).toBeLessThan(near.glass)
  // Of 255. On dark boards a single shade is a big share of their light.
  expect(near.shades).toBeGreaterThan(20)
  expect(far.shades).toBeLessThan(2)
})
