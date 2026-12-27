import { areaOf } from "@/src/render/areas"
import { PLAINEST } from "@/src/shared/render/quality"
import { lampsOf, MACHINE_TOP } from "@/src/render/washing"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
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

/** Large enough to see the color of each lamp */
const LARGE = { width: 1600, height: 1000 }
const CLOSET = innWorld.rooms["supply-closet"]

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
