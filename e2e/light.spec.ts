import { lampSpots, openingOf } from "@/src/render/windowsAndLamps"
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
  STORMY_NIGHT,
  type Seen,
} from "./helpers/innView"

const [bedroomWindow] = innWorld.rooms["room-1"].windows

// Together, as it is slow to get ready.
test("the light in the hallway follows the day @draws", async ({ page }) => {
  await openEmptyPage(page)
  // The one at its west end
  const window = openingOf(innWorld.rooms.hallway.windows[0])
  const inWindow = (up: number) => inGlassOf(window, 0.35, up)
  const spots = {
    ...{ sky: inWindow(0.85), horizon: inWindow(0.3), hills: inWindow(0.16) },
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

  expect(midday.sky.light).toBeGreaterThan(dawn.sky.light * 1.15)
  expect(night.sky.light).toBeLessThan(dawn.sky.light / 1.7)
  // Paler towards the ground, and then there are hills.
  expect(midday.horizon.light).toBeGreaterThan(midday.sky.light)
  expect(midday.hills.light).toBeLessThan(midday.horizon.light)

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
