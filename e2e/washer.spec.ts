import { areaOf } from "@/src/render/areas"
import { PLAINEST } from "@/src/shared/render/quality"
import { lampsOf, MACHINE_TOP } from "@/src/render/washing"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { closetOf, hallwayOf } from "@/src/sim/washer"
import { middleOf } from "@/src/sim/world"
import { expect } from "@playwright/test"
import { test } from "./helpers/fastGame"
import {
  ALL_LIGHT,
  contrastOf,
  lookAround,
  MIDDAY,
  momentAt,
  NIGHT,
  openEmptyPage,
  showInn,
} from "./helpers/innView"
import { getState, startAt } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"

const MIDDLE = middleOf(innWorld.rooms[hallwayOf(innWorld)!].floors[0])
const BESIDE = { ...MIDDLE, x: MIDDLE.x + CONFIG.unitsPerTile }

test("the washer walks along the hallway without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm = momentAt(31, BESIDE)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  for (const does of ["bangs", "off"] as const) {
    const walker = {
      ...{ place: MIDDLE, random: 1, began: calm.step },
      ...{ does, since: calm.step },
    }
    await showInn(page, { ...calm, walker }, ALL_LIGHT)
    expect(await programs()).toBe(before)
  }
})

/** Large enough to see the color of each lamp */
const LARGE = { width: 1600, height: 1000 }
const CLOSET = innWorld.rooms[closetOf(innWorld)!]

for (const quality of [ALL_LIGHT, PLAINEST])
  test(`the lamps of both machines are as bright at night as by day, at quality ${quality} @draws`, async ({
    page,
  }) => {
    const place = CLOSET.markers.entrance
    const machines = CLOSET.furniture
      .filter(({ kind }) => kind === "washer" || kind === "dryer")
      .map((piece) => areaOf(piece, CONFIG))
    expect(machines).toHaveLength(2)
    await openEmptyPage(page, LARGE)
    const seenAt = async (hour: number) => {
      const calm = momentAt(hour, place)
      const done = { sheets: 1, towels: 1, until: 0 }
      const laundry = { ...calm.laundry, washer: done, dryer: done }
      await showInn(page, { ...calm, laundry }, quality)
      const { at } = await lookAround(page, place, LARGE)
      return machines.map((area) => ({
        lamps: lampsOf(area).map(({ at: [x, y, z] }) =>
          at({ x, y, z: z + 0.045 }),
        ),
        // On top of it, which goes by the light of the room
        top: at({
          x: area.x + area.width / 2,
          y: MACHINE_TOP,
          z: area.z + area.depth / 2,
        }),
      }))
    }
    const [day, night] = [await seenAt(MIDDAY), await seenAt(NIGHT)]
    day.forEach(({ lamps, top }, machine) => {
      expect(contrastOf(top, night[machine].top)).toBeGreaterThan(20)
      lamps.forEach((lamp, i) => {
        expect(contrastOf(lamp, night[machine].lamps[i])).toBeLessThan(8)
        // And each is of a color of its own
        for (const other of lamps.slice(i + 1))
          expect(contrastOf(lamp, other)).toBeGreaterThan(20)
      })
    })
  })

test("the lamps are on something dark by day, that lit ones stand out from @draws", async ({
  page,
}) => {
  const place = CLOSET.markers.entrance
  await openEmptyPage(page, LARGE)
  await showInn(page, momentAt(MIDDAY, place))
  const { at } = await lookAround(page, place, LARGE)
  for (const { kind, ...piece } of CLOSET.furniture) {
    if (kind !== "washer" && kind !== "dryer") continue
    const lamps = lampsOf(areaOf(piece, CONFIG)).map((lamp) => lamp.at)
    lamps.slice(1).forEach(([x, y, z], i) => {
      const between = { x: (x + lamps[i][0]) / 2, y, z: z + 0.02 }
      expect(at(between).light).toBeLessThan(70)
    })
  }
})

test("holding E takes the washer by its cord, and it follows", async ({
  page,
}) => {
  const walker = {
    ...{ place: MIDDLE, random: 1, began: 0 },
    ...{ does: "off" as const, since: 0 },
  }
  await startAt(page, BESIDE, { walker })
  await expect(page.getByText("Take the washer by its cord")).toBeVisible()
  await page.keyboard.down("e")
  await expect.poll(async () => (await getState(page)).walker?.by).toBe("p1")
  await page.keyboard.up("e")
  await page.keyboard.down("d")
  await expect
    .poll(async () => (await getState(page)).walker?.place.x)
    .toBeGreaterThan(MIDDLE.x + CONFIG.unitsPerTile)
  await page.keyboard.up("d")
})
