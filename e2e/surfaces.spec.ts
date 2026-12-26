import { HIDDEN_PER_HEIGHT } from "@/src/shared/render/camera"
import type { SpacePoint } from "@/src/shared/render/space"
import { lampSpots } from "@/src/render/windowsAndLamps"
import { RAIL } from "@/src/render/walls"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../test/quietInn"
import { expect, type Page } from "@playwright/test"
import { test } from "./helpers/drawing"
import {
  ALL_LIGHT,
  BEHIND_DESK,
  BY_HALLWAY_WINDOW,
  IN_HALLWAY,
  CALM_DAWN,
  contrastOf,
  inRoomSpace,
  lookAround,
  MIDDAY,
  momentAt,
  NIGHT,
  openEmptyPage,
  showInn,
} from "./helpers/innView"
import { spotIn } from "./helpers/newGame"

const inRoom = innWorld.guestRooms["room-1"].guestDestination

/** The inn as it is once all of it is mended, with varnish and plain plaster. */
const showGood = (
  page: Page,
  state: Parameters<typeof showInn>[1],
  quality?: number,
) => showInn(page, state, quality, { isGood: true })

type Look = Awaited<ReturnType<typeof lookAround>>

/** How many thin dark lines are crossed, at least this much darker than beside. */
const linesIn = (light: readonly number[], least = 3) =>
  light.filter((here, i) => {
    const before = Math.max(...light.slice(Math.max(0, i - 3), i), 0)
    const after = Math.max(...light.slice(i + 1, i + 4), 0)
    const isLowest = here < light[i - 1] && here <= light[i + 1]
    return isLowest && Math.min(before, after) - here >= least
  }).length

/** A spot in a room, from its corner in tiles: on its floor, or so high up. */
const inside =
  (room: string) =>
  (x: number, z: number, y = 0): SpacePoint =>
    inRoomSpace(room, { x, y, z })
const inHallway = inside("hallway")
/** Where Room 3's door is along the hallway, in tiles from its left end */
const DOOR_3 =
  (innWorld.rooms.hallway.markers["room-3-door"].x - innWorld.rooms.hallway.x) /
  CONFIG.unitsPerTile
/** In the hallway, so many tiles along from Room 3's door */
const pastDoor3 = (x: number, z: number, y = 0) => inHallway(DOOR_3 + x, z, y)
const inLobby = inside("lobby")
const inBedroom = inside("room-1")
const inBathroom = inside("room-1-bathroom")
/** By the basin, clear of the tiles, the wall and the cap that are looked at */
const IN_BATHROOM = spotIn("room-1-bathroom", 4.4, 9.6)

// Together, as each page is slow to get ready.
test("rooms have dark boards or tiles, under plastered and panelled walls @draws", async ({
  page,
}) => {
  await openEmptyPage(page)
  await showGood(page, momentAt(MIDDAY, IN_HALLWAY))
  const hallway = await lookAround(page, IN_HALLWAY)
  await showGood(page, momentAt(MIDDAY, BEHIND_DESK))
  const lobby = await lookAround(page, BEHIND_DESK)
  await showGood(page, momentAt(MIDDAY, inRoom))
  const room = await lookAround(page, inRoom)
  await showGood(page, momentAt(MIDDAY, IN_BATHROOM))
  const bathroom = await lookAround(page, IN_BATHROOM)

  // Narrow boards along the hallway: many to cross, and few ends
  const across =
    linesIn(hallway.along(pastDoor3(4, 6.8), pastDoor3(4, 9.8))) / 3
  const along =
    linesIn(hallway.along(pastDoor3(-1, 9.1), pastDoor3(4.5, 9.1))) / 5.5
  expect.soft(across).toBeGreaterThan(8 / 3)
  expect.soft(along).toBeLessThan(across / 2)
  // The same in the lobby and the bedroom
  for (const [look, from, to] of [
    [room, inBedroom(8.1, 8.6), inBedroom(8.1, 11.6)],
    [lobby, inLobby(10.6, 9.6), inLobby(10.6, 13.4)],
  ] as const) {
    expect.soft(linesIn(look.along(from, to))).toBeGreaterThanOrEqual(6)
  }
  // Tiles with grout between them
  // Past the bath and its mat, less than two tiles across
  const tiles = bathroom.along(inBathroom(3.1, 10.4), inBathroom(4.8, 10.4))
  expect.soft(linesIn(tiles)).toBeGreaterThanOrEqual(3)

  // Each wall has a rail, and is another colour over it than under it.
  for (const [name, look, x, z, spotIn] of [
    // Between the seascape and the map, where nothing hangs
    ["hallway", hallway, DOOR_3 + 7.4, 6, inHallway],
    ["lobby", lobby, 5.3, 4, inLobby],
    ["bedroom", room, 7.5, 7, inBedroom],
    ["bathroom", bathroom, 1.95, 8, inBathroom],
  ] as const) {
    const [above, rail, below] = [1.2, RAIL.bottom + RAIL.height / 2, 0.35].map(
      (y) => look.at(spotIn(x, z, y)),
    )
    expect.soft(contrastOf(above, below), name).toBeGreaterThan(15)
    expect.soft(contrastOf(rail, below), name).toBeGreaterThan(8)
  }
  // The plaster is far lighter than the floor, and has no lines.
  const plaster = (x: number): SpacePoint => pastDoor3(x, 6, 1.75)
  expect
    .soft(hallway.at(plaster(5)).light)
    .toBeGreaterThan(2 * hallway.at(pastDoor3(5, 9.1)).light)
  const bare = hallway.along(plaster(3.2), plaster(6.7))
  expect.soft(linesIn(bare, 8)).toBe(0)

  // High walls and low ones all end in the same dark cap.
  const caps = [
    // Halfway to the door of Room 2, clear of the frames of both
    hallway.at(pastDoor3(2, 10.17, 0.5)),
    hallway.at(pastDoor3(3, 5.83, 2)),
    bathroom.at(inBathroom(3, 12.17, 0.5)),
    room.at(inBedroom(12, 6.83, 2)),
  ]
  for (const cap of caps) {
    const { r, g, b } = cap
    expect.soft(r).toBeGreaterThan(b)
    expect.soft(Math.max(r, g, b)).toBeLessThan(150)
    expect.soft(contrastOf(cap, caps[0])).toBeLessThan(6)
  }
})

const meanOf = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0) / values.length

for (const isGood of [true, false]) {
  test(`patterns stay still as the view moves along with a player, ${isGood ? "mended" : "worn"} @draws`, async ({
    page,
  }) => {
    // Small, as that is the hardest, and too narrow for the hallway to fit
    const size = { width: 320, height: 400 }
    await openEmptyPage(page, size)
    // Bare boards on both sides of the runner, clear of the lines along its edges
    const spots = [
      ...[pastDoor3(0.3, 7.1), pastDoor3(0.8, 8.7)],
      ...[pastDoor3(5.2, 7.1), pastDoor3(6.1, 8.7)],
    ]
    // On the plaster, on both sides of the mirror. Worn, it has cracks to go by.
    if (isGood) spots.push(pastDoor3(3.4, 6, 1.75), pastDoor3(1.3, 6, 1.3))
    const seen: number[][] = []
    for (let i = 0; i < 6; i += 1) {
      // Each time a fraction of a pixel further
      const { x: door } = innWorld.rooms.hallway.markers["room-3-door"]
      const x = door + 3.6 * CONFIG.unitsPerTile + i * 310
      const place = { ...IN_HALLWAY, x }
      await showInn(page, momentAt(MIDDAY, place), undefined, { isGood })
      const look = await lookAround(page, place, size)
      seen.push(
        spots.map((spot) => {
          // Over several spots of the plaster
          const across = [0, 0.1, 0.2, 0.3, 0.4]
          return meanOf(
            across.map((by) => look.at({ ...spot, x: spot.x + by }).light),
          )
        }),
      )
    }
    spots.forEach((spot, i) => {
      const light = seen.map((each) => each[i])
      const sway = Math.max(...light) - Math.min(...light)
      expect.soft(sway, JSON.stringify(spot)).toBeLessThan(6)
    })
  })
}

test("the seams of boards are lines and not dots @draws", async ({ page }) => {
  // Large enough for a seam to be as thin as a pixel
  const size = { width: 900, height: 750 }
  await openEmptyPage(page, size)
  await showInn(page, momentAt(MIDDAY, IN_HALLWAY), ALL_LIGHT)
  const look = await lookAround(page, IN_HALLWAY, size)
  // Free stretches of floor, on both sides of the runner, between the cabinet
  // and the player, and past the player
  const dots = [3.6, 4.3, 8, 9.5, 11.5].map((x) =>
    Math.max(
      look.dotsBetween(pastDoor3(x, 6.2), pastDoor3(x, 7.3)),
      look.dotsBetween(pastDoor3(x, 8.7), pastDoor3(x, 9.3)),
    ),
  )
  expect(meanOf(dots)).toBeLessThan(7)
})

/** The mean colour of the bare floor around a spot, over many boards. */
const floorAround = (look: Look, { x, z }: SpacePoint) => {
  const by = [-0.4, -0.2, 0, 0.2, 0.4]
  const seen = by.flatMap((east) =>
    by.map((south) => look.at({ x: x + east, y: 0, z: z + south / 2 })),
  )
  return {
    blue: meanOf(seen.map(({ b }) => b)),
    light: meanOf(seen.map(({ light }) => light)),
  }
}

test("varnish catches the light of lamps and windows @draws", async ({
  page,
}) => {
  // Small, as so much light is slow to draw
  const size = { width: 560, height: 350 }
  await openEmptyPage(page, size)
  await showGood(page, momentAt(NIGHT, IN_HALLWAY), ALL_LIGHT)
  const night = await lookAround(page, IN_HALLWAY, size)
  const { z } = inHallway(0, 9)
  // The two last before the player
  const before = lampSpots(innWorld.rooms.hallway).filter(
    ({ x }) => x < IN_HALLWAY.x / CONFIG.unitsPerTile,
  )
  for (const { x, y } of before.slice(-2)) {
    // Beside the runner, near where a mirror on the floor would show it. Dull
    // boards would be lightest straight in front of the lamp.
    const gleam = floorAround(night, {
      x: x + y * HIDDEN_PER_HEIGHT + 0.4,
      y: 0,
      z,
    })
    const inFront = floorAround(night, { x, y: 0, z })
    expect.soft(gleam.light).toBeGreaterThan(inFront.light * 1.12)
  }
  await showGood(page, momentAt(CALM_DAWN, BY_HALLWAY_WINDOW), ALL_LIGHT)
  const dawn = await lookAround(page, BY_HALLWAY_WINDOW, size)
  // The blue of the early sky, where a mirror would show the window
  const gleam = floorAround(dawn, inHallway(2.1, 9.1))
  const beside = floorAround(dawn, inHallway(2.1, 6.6))
  expect(gleam.blue).toBeGreaterThan(beside.blue + 25)
})
