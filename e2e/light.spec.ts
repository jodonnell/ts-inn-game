import { daylightAt } from "@/src/render/daylight"
import type { SpacePoint } from "@/src/render/space"
import { lampSpots, openingOf } from "@/src/render/wallThings"
import { innWorld } from "@/src/sim/rooms"
import { expect, test } from "@playwright/test"
import {
  ALL_LIGHT,
  IN_HALLWAY,
  CALM_DAWN,
  contrastOf,
  DAWN,
  inRoomSpace,
  lookAt,
  MIDDAY,
  momentAt,
  NIGHT,
  openEmptyPage,
  showInn,
  type Seen,
} from "./helpers/innView"

const [bedroomWindow] = innWorld.rooms["room-2"].windows

/** Where light through this spot of a window lands on the floor. */
const landsAt = (
  hour: number,
  { facing, wall, from, to, bottom, top }: ReturnType<typeof openingOf>,
  along: number,
  up: number,
): SpacePoint => {
  const { shift } = daylightAt(hour * 60)
  const height = bottom + (top - bottom) * up
  const across = from + (to - from) * along
  const [x, z] = facing === "south" ? [across, wall] : [wall, across]
  return { x: x + shift.x * height, y: 0, z: z + shift.z * height }
}

/** As far from the lamp beside the window, on its other side. */
const acrossTheLamp = (spot: SpacePoint): SpacePoint => {
  const lamp = lampSpots(innWorld.rooms.hallway)[2]
  return { ...spot, x: 2 * lamp.x - spot.x }
}

// Together, as it is slow to get ready without a graphics card.
test("the light in the hallway follows the day", async ({ page }) => {
  await openEmptyPage(page)
  const window = openingOf(innWorld.rooms.hallway.windows[1])
  const { wall, from, to, bottom, top } = window
  const inWindow = (up: number): SpacePoint => ({
    x: from + (to - from) * 0.35,
    y: bottom + (top - bottom) * up,
    z: wall,
  })
  const onFloor = landsAt(MIDDAY, window, 0.75, 0.25)
  // On the bare wall, seen through the light that falls from the window
  const under = { x: from + (to - from) * 0.75, y: 0.5, z: wall }
  const spots = {
    ...{ sky: inWindow(0.85), horizon: inWindow(0.3), hills: inWindow(0.16) },
    ...{ onFloor, past: landsAt(MIDDAY, window, 1.35, 0.25) },
    ...{ besideOnFloor: acrossTheLamp(onFloor) },
    ...{
      air: under,
      besideAir: { ...under, x: lampSpots(innWorld.rooms.hallway)[2].x },
    },
    // Around the room: just past the low wall, further off, and far from it
    nearRoom: inRoomSpace("hallway", { x: 12, y: 0, z: 11.2 }),
    further: inRoomSpace("hallway", { x: 12, y: 0, z: 14 }),
    far: inRoomSpace("hallway", { x: 12, y: 0, z: -1 }),
  }
  const look = async (hour: number) => {
    await showInn(page, momentAt(hour, IN_HALLWAY), ALL_LIGHT)
    const seen = await lookAt(page, IN_HALLWAY, Object.values(spots))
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
  expect(night.sky.light).toBeLessThan(dawn.sky.light / 2)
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

test("lamps can be made out on every wall, and light it warmly", async ({
  page,
}) => {
  await openEmptyPage(page)
  const inRoom = innWorld.guestRooms["room-2"].guestDestination
  const lamps = lampSpots(innWorld.rooms["room-2"])
  const inBathroom = lamps[3]
  const spots = [
    // The brass cap right over the bulb, and the wall on both sides of it
    { ...inBathroom, y: inBathroom.y + 0.13 },
    ...[-0.5, 0.5].map((by) => ({
      ...{ x: inBathroom.x + by, y: inBathroom.y, z: inBathroom.z - 0.27 },
    })),
    // The blue wall right beside the lamps of the bedroom
    ...lamps.slice(0, 3).map(({ x, y }) => ({
      x: x + 0.35,
      y,
      z: openingOf(bedroomWindow).wall,
    })),
  ]
  for (const hour of [DAWN, NIGHT]) {
    await showInn(page, momentAt(hour, inRoom), ALL_LIGHT)
    const [brass, ...walls] = await lookAt(page, inRoom, spots)
    for (const wall of walls.slice(0, 2)) {
      expect.soft(wall.light, `bathroom at ${hour}`).toBeLessThan(215)
      expect
        .soft(contrastOf(wall, brass), `lamp at ${hour}`)
        .toBeGreaterThan(16)
    }
    for (const { r, g, b } of walls.slice(2)) {
      expect.soft(r, `blue wall at ${hour}`).toBeGreaterThan(g * 1.03)
      expect.soft(r, `blue wall at ${hour}`).toBeGreaterThan(b * 1.1)
    }
  }
})
