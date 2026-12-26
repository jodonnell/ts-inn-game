import { daylightAt } from "@/src/render/daylight"
import type { SpacePoint } from "@/src/shared/render/space"
import { lampSpots, openingOf } from "@/src/render/windowsAndLamps"
import { minuteOfDayAt } from "@/src/sim/clock"
import { quietInn as innWorld } from "../test/quietInn"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import {
  ALL_LIGHT,
  BY_HALLWAY_WINDOW,
  CALM_DAWN,
  contrastOf,
  DAWN,
  inGlassOf,
  inRoomSpace,
  lookAt,
  MIDDAY,
  momentAt,
  NIGHT,
  openEmptyPage,
  showInn,
  stepAt,
  STORMY_NIGHT,
  type Seen,
} from "./helpers/innView"

const [bedroomWindow] = innWorld.rooms["room-1"].windows

/** Where light through this spot of a window lands on the floor. */
const landsAt = (
  hour: number,
  { facing, wall, from, to, bottom, top }: ReturnType<typeof openingOf>,
  along: number,
  up: number,
): SpacePoint => {
  const { shift } = daylightAt(minuteOfDayAt(stepAt(hour)))
  const height = bottom + (top - bottom) * up
  const across = from + (to - from) * along
  const [x, z] = facing === "south" ? [across, wall] : [wall, across]
  return { x: x + shift.x * height, y: 0, z: z + shift.z * height }
}

// Together, as it is slow to get ready.
test("the light in the hallway follows the day @draws", async ({ page }) => {
  await openEmptyPage(page)
  // The one at its west end
  const window = openingOf(innWorld.rooms.hallway.windows[0])
  const inWindow = (up: number) => inGlassOf(window, 0.35, up)
  const onFloor = landsAt(MIDDAY, window, 0.75, 0.25)
  // On the bare wall, seen through the light that falls from the window
  const under = inGlassOf(window, 0.75, 0)
  const spots = {
    ...{ sky: inWindow(0.85), horizon: inWindow(0.3), hills: inWindow(0.16) },
    // Just before the light, as past it is the front wall
    ...{ onFloor, past: landsAt(MIDDAY, window, -0.35, 0.25) },
    // As far out from the wall, further towards the back wall
    ...{ besideOnFloor: landsAt(MIDDAY, window, -0.8, 0.25) },
    ...{
      air: { ...under, y: 0.5 },
      // On the same wall, between the window and the back wall
      besideAir: { ...inGlassOf(window, -0.4, 0), y: 0.5 },
    },
    // Around the room: just past the low wall, further off, and far from it
    nearRoom: inRoomSpace("hallway", { x: 12, y: 0, z: 11.2 }),
    further: inRoomSpace("hallway", { x: 12, y: 0, z: 14 }),
    far: inRoomSpace("hallway", { x: 12, y: 0, z: 18 }),
  }
  const look = async (hour: number) => {
    await showInn(page, momentAt(hour, BY_HALLWAY_WINDOW), ALL_LIGHT)
    const seen = await lookAt(page, BY_HALLWAY_WINDOW, Object.values(spots))
    return Object.fromEntries(
      Object.keys(spots).map((name, index) => [name, seen[index]]),
    ) as Record<keyof typeof spots, Seen>
  }
  const dawn = await look(CALM_DAWN)
  const midday = await look(MIDDAY)
  const night = await look(NIGHT)

  // The midday sun lies across the floor in the shape of the window.
  const { onFloor: lit, past, besideOnFloor } = midday
  expect(lit.light).toBeGreaterThan(besideOnFloor.light * 1.15)
  // Before sunrise the sky only glows in, with no edges.
  expect(lit.light / past.light).toBeGreaterThan(
    (dawn.onFloor.light / dawn.past.light) * 1.1,
  )
  // It hangs in the air on its way down, too.
  expect(midday.air.light).toBeGreaterThan(midday.besideAir.light * 1.08)

  expect(dawn.sky.b).toBeGreaterThan(dawn.sky.r * 1.2)
  expect(midday.sky.light).toBeGreaterThan(dawn.sky.light * 1.15)
  expect(night.sky.light).toBeLessThan(dawn.sky.light / 1.7)
  // Paler towards the ground, and then there are dark hills.
  expect(midday.horizon.light).toBeGreaterThan(midday.sky.light)
  expect(midday.hills.light).toBeLessThan(midday.horizon.light * 0.82)

  // Around the room it is dark, but for the light that spills out.
  for (const { nearRoom, further, far } of [dawn, midday, night]) {
    expect(nearRoom.light).toBeGreaterThan(further.light + 3)
    expect(further.light).toBeGreaterThanOrEqual(far.light - 1)
    expect(nearRoom.light).toBeLessThan(110)
    // Quiet, but not black.
    expect(far.light).toBeGreaterThan(5)
  }
  expect(midday.far.light).toBeGreaterThan(night.far.light * 2)
})

test("lamps can be made out on every wall, and light it warmly @draws", async ({
  page,
}) => {
  await openEmptyPage(page)
  const inRoom = innWorld.guestRooms["room-1"].guestDestination
  const lamps = lampSpots(innWorld.rooms["room-1"])
  const bathroom = innWorld.rooms["room-1-bathroom"]
  const inBathroom = bathroom.markers.entrance
  const [overBasin] = lampSpots(bathroom)
  const aroundLamp = [
    // The brass cap right over the bulb, and the wall on both sides of it
    { ...overBasin, y: overBasin.y + 0.13 },
    ...[-0.5, 0.5].map((by) => ({
      ...{ x: overBasin.x + by, y: overBasin.y, z: overBasin.z - 0.27 },
    })),
  ]
  // The wall right beside the lamps of the bedroom
  const besideLamps = lamps.slice(0, 3).map(({ x, y }) => ({
    x: x + 0.35,
    y,
    z: openingOf(bedroomWindow).wall,
  }))
  for (const hour of [DAWN, STORMY_NIGHT, NIGHT]) {
    await showInn(page, momentAt(hour, inBathroom), ALL_LIGHT)
    const [brass, ...walls] = await lookAt(page, inBathroom, aroundLamp)
    for (const wall of walls) {
      expect.soft(wall.light, `bathroom at ${hour}`).toBeLessThan(215)
      expect
        .soft(contrastOf(wall, brass), `lamp at ${hour}`)
        .toBeGreaterThan(16)
    }
    await showInn(page, momentAt(hour, inRoom), ALL_LIGHT)
    for (const { r, g, b } of await lookAt(page, inRoom, besideLamps)) {
      expect.soft(r, `wall at ${hour}`).toBeGreaterThan(g * 1.03)
      expect.soft(r, `wall at ${hour}`).toBeGreaterThan(b * 1.1)
    }
  }
})
