import { PLAINEST } from "@/src/render/quality"
import type { SpacePoint } from "@/src/render/space"
import { lampSpots } from "@/src/render/wallThings"
import { innWorld } from "@/src/sim/rooms"
import { expect, test } from "@playwright/test"
import {
  DAWN,
  inRoomSpace,
  lookAt,
  MIDDAY,
  momentAt,
  openEmptyPage,
  showInn,
} from "./helpers/innView"
import { differenceOf, getPicture } from "./helpers/newGame"

const room = "room-1"
const place = innWorld.guestRooms[room].guestDestination

// The one test of everything at once: without a graphics card it is slow.
test("the finish shades corners and has lamps glow, at the same brightness", async ({
  page,
}) => {
  await openEmptyPage(page)
  const bedside = lampSpots(innWorld.rooms[room])[2]
  const spots: SpacePoint[] = [
    // The floor right at the foot of the wardrobe, and in the open
    inRoomSpace(room, { x: 11, y: 0, z: 8.02 }),
    inRoomSpace(room, { x: 11, y: 0, z: 11 }),
    // Over the end of the wall behind a lamp
    { ...bedside, y: bedside.y + 1.3 },
  ]
  const look = async (quality: number) => {
    await showInn(page, momentAt(DAWN, place), quality)
    const pixels = await getPicture(page)
    const red = pixels.reduce((sum, color) => sum + (color & 0xff), 0)
    const [corner, open, air] = await lookAt(page, place, spots)
    return { corner, open, air, mean: red / pixels.length }
  }
  const plain = await look(PLAINEST)
  const full = await look(0)
  expect(full.corner.light / full.open.light).toBeLessThan(
    (plain.corner.light / plain.open.light) * 0.93,
  )
  expect(full.air.r).toBeGreaterThan(plain.air.r + 2)
  // So a step up or down isn't seen as a flicker.
  expect(full.mean / plain.mean).toBeGreaterThan(0.9)
  expect(full.mean / plain.mean).toBeLessThan(1.15)
})

// With everything on: the finish, shadows and window light have most to lose.
test("the picture comes back the same after losing the graphics card", async ({
  page,
}) => {
  await openEmptyPage(page)
  const moment = momentAt(MIDDAY, place)
  await showInn(page, moment, 0)
  const before = await getPicture(page)
  const isBack = await page.evaluate(async () => {
    const canvas = document.querySelector("canvas")!
    const gl = canvas.getContext("webgl2")!
    const card = gl.getExtension("WEBGL_lose_context")!
    const happens = (name: string) =>
      new Promise((resolve) =>
        canvas.addEventListener(name, resolve, { once: true }),
      )
    const lost = happens("webglcontextlost")
    card.loseContext()
    await lost
    // Only after the event is over can it come back.
    await new Promise((resolve) => setTimeout(resolve))
    const restored = happens("webglcontextrestored")
    card.restoreContext()
    await restored
    return !gl.isContextLost()
  })
  expect(isBack).toBe(true)
  expect(differenceOf(before, await getPicture(page), 4)).toBeLessThan(0.001)
  // And it stays, as the game goes on.
  await showInn(page, moment, 0)
  expect(differenceOf(before, await getPicture(page), 4)).toBeLessThan(0.001)
})
