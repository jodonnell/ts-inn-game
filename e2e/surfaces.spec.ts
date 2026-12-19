import { HIDDEN_PER_HEIGHT } from "@/src/render/camera"
import type { SpacePoint } from "@/src/render/space"
import { lampSpots } from "@/src/render/wallThings"
import { RAIL } from "@/src/render/walls"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { expect, test } from "@playwright/test"
import {
  ALL_LIGHT,
  BEHIND_DESK,
  IN_HALLWAY,
  CALM_DAWN,
  contrastOf,
  lookAround,
  MIDDAY,
  momentAt,
  NIGHT,
  openEmptyPage,
  showInn,
} from "./helpers/innView"

const inRoom = innWorld.guestRooms["room-2"].guestDestination

type Look = Awaited<ReturnType<typeof lookAround>>

/** How many thin dark lines are crossed, at least this much darker than beside. */
const linesIn = (light: readonly number[], least = 3) =>
  light.filter((here, i) => {
    const before = Math.max(...light.slice(Math.max(0, i - 3), i), 0)
    const after = Math.max(...light.slice(i + 1, i + 4), 0)
    const isLowest = here < light[i - 1] && here <= light[i + 1]
    return isLowest && Math.min(before, after) - here >= least
  }).length

const on = (x: number, z: number): SpacePoint => ({ x, y: 0, z })

// Together, as each page is slow to get ready without a graphics card.
test("rooms have boards, parquet and tiles, under papered and panelled walls", async ({
  page,
}) => {
  await openEmptyPage(page)
  await showInn(page, momentAt(MIDDAY, IN_HALLWAY))
  const hallway = await lookAround(page, IN_HALLWAY)
  await showInn(page, momentAt(MIDDAY, BEHIND_DESK))
  const lobby = await lookAround(page, BEHIND_DESK)
  await showInn(page, momentAt(MIDDAY, inRoom))
  const room = await lookAround(page, inRoom)

  // Narrow boards along the hallway: many to cross, and few ends
  const across = linesIn(hallway.along(on(13, 6.8), on(13, 9.8))) / 3
  const along = linesIn(hallway.along(on(8, 9.1), on(13.5, 9.1))) / 5.5
  expect.soft(across).toBeGreaterThan(8 / 3)
  expect.soft(along).toBeLessThan(across / 2)
  // Parquet in the lobby and the bedroom: blocks that lie both ways
  for (const [look, from, to] of [
    [room, on(7.1, 9.6), on(13.1, 9.6)],
    [room, on(10.1, 8.6), on(10.1, 14.6)],
    [lobby, on(9.1, 9.6), on(14.6, 9.6)],
    [lobby, on(11.1, 6.6), on(11.1, 12.6)],
  ] as const) {
    expect.soft(linesIn(look.along(from, to))).toBeGreaterThanOrEqual(6)
  }
  // Tiles with grout between them
  const tiles = room.along(on(1.2, 10.4), on(4.8, 10.4))
  expect.soft(linesIn(tiles)).toBeGreaterThanOrEqual(5)

  // Each wall has a rail, and is another colour over it than under it.
  for (const [name, look, x, z] of [
    ["hallway", hallway, 13.08, 6],
    ["lobby", lobby, 4.15, 4],
    ["bedroom", room, 7.5, 7],
    ["bathroom", room, 1.95, 8],
  ] as const) {
    const [above, rail, below] = [1.2, RAIL.bottom + RAIL.height / 2, 0.35].map(
      (y) => look.at({ x, y, z }),
    )
    expect.soft(contrastOf(above, below), name).toBeGreaterThan(15)
    expect.soft(contrastOf(rail, below), name).toBeGreaterThan(8)
  }
  // The stripes of the paper, past the first door
  const paper = (x: number): SpacePoint => ({ x, y: 1.75, z: 6 })
  const stripes = hallway.along(paper(6.2), paper(9.7))
  expect.soft(linesIn(stripes)).toBeGreaterThanOrEqual(6)

  // High walls and low ones all end in the same pale cap.
  const caps = [
    hallway.at({ x: 12, y: 0.5, z: 10.17 }),
    hallway.at({ x: 12, y: 2, z: 5.83 }),
    room.at({ x: 3, y: 0.5, z: 12.17 }),
    room.at({ x: 12, y: 2, z: 6.83 }),
  ]
  for (const cap of caps) {
    const { r, g, b } = cap
    expect.soft(r).toBeGreaterThan(b)
    expect.soft(Math.min(r, g, b)).toBeGreaterThan(150)
    expect.soft(contrastOf(cap, caps[0])).toBeLessThan(6)
  }
})

const meanOf = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0) / values.length

test("patterns stay still as the view moves along with a player", async ({
  page,
}) => {
  // Small, as that is the hardest, and too narrow for the hallway to fit
  const size = { width: 320, height: 400 }
  await openEmptyPage(page, size)
  const spots = [on(9.3, 7.6), on(9.8, 8.7), on(14.2, 7.1), on(15.1, 8.7)]
  spots.push({ x: 12.95, y: 1.75, z: 6 }, { x: 9.85, y: 1.3, z: 6 })
  const seen: number[][] = []
  for (let i = 0; i < 6; i += 1) {
    // Each time a fraction of a pixel further
    const x = 12.6 * CONFIG.unitsPerTile + i * 310
    const place = { ...IN_HALLWAY, x }
    await showInn(page, momentAt(MIDDAY, place))
    const look = await lookAround(page, place, size)
    seen.push(
      spots.map((spot) => {
        // Over a whole stripe of the wallpaper and its gap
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

test("the seams of boards are lines and not dots", async ({ page }) => {
  // Large enough for a seam to be as thin as a pixel
  const size = { width: 900, height: 750 }
  await openEmptyPage(page, size)
  await showInn(page, momentAt(MIDDAY, IN_HALLWAY), ALL_LIGHT)
  const look = await lookAround(page, IN_HALLWAY, size)
  // Free stretches of floor, on both sides of the runner
  const dots = [6, 8.5, 10.5, 11.5, 12.5].map((x) =>
    Math.max(
      look.dotsBetween(on(x, 6.2), on(x, 7.3)),
      look.dotsBetween(on(x, 8.7), on(x, 9.3)),
    ),
  )
  expect(meanOf(dots)).toBeLessThan(7)
})

/** The mean colour of the bare floor around a spot, over many boards. */
const floorAround = (look: Look, x: number, z: number) => {
  const by = [-0.4, -0.2, 0, 0.2, 0.4]
  const seen = by.flatMap((east) =>
    by.map((south) => look.at(on(x + east, z + south / 2))),
  )
  return {
    blue: meanOf(seen.map(({ b }) => b)),
    light: meanOf(seen.map(({ light }) => light)),
  }
}

test("varnish catches the light of lamps and windows", async ({ page }) => {
  // Small, as so much light is slow to draw without a graphics card
  const size = { width: 560, height: 350 }
  await openEmptyPage(page, size)
  await showInn(page, momentAt(NIGHT, IN_HALLWAY), ALL_LIGHT)
  const night = await lookAround(page, IN_HALLWAY, size)
  for (const { x, y } of lampSpots(innWorld.maps.hallway).slice(1, 3)) {
    // Beside the runner, near where a mirror on the floor would show it. Dull
    // boards would be lightest straight in front of the lamp.
    const gleam = floorAround(night, x + y * HIDDEN_PER_HEIGHT + 0.4, 9)
    const inFront = floorAround(night, x, 9)
    expect.soft(gleam.light).toBeGreaterThan(inFront.light * 1.12)
  }
  await showInn(page, momentAt(CALM_DAWN, IN_HALLWAY), ALL_LIGHT)
  const dawn = await lookAround(page, IN_HALLWAY, size)
  // The blue of the early sky, where a mirror would show the window
  const gleam = floorAround(dawn, 10, 7.1)
  const beside = floorAround(dawn, 12.5, 7.1)
  expect(gleam.blue).toBeGreaterThan(beside.blue + 25)
})
