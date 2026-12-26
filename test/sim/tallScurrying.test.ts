import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import {
  floorOf,
  goAlong,
  reachedFrom,
  stepMouse,
  wayTo,
} from "@/src/sim/scurrying"
import type { Mouse } from "@/src/sim/state"
import { stairsAt, stepBeyond } from "@/src/sim/stairs"
import { distance, roomAt, type Place } from "@/src/sim/world"
import { floor as wing, stairsUpIn, tallInn, tallState, TILE } from "./tallInn"

/* How animals get about in an inn with stairs: see scurrying.ts. */

const floor = floorOf(tallInn, CONFIG)
const open = Object.fromEntries(
  Object.keys(tallState.doors).map((id) => [id, true]),
)
const { hallwayEntrance: UPSTAIRS } = tallInn.guestRooms[wing.guestRooms[0]]
const [{ stairs, lower, upper }] = stairsUpIn(tallInn)

/** How far it is from one place to the next, where stairs may lie between. */
const farBetween = (one: Place, other: Place) => {
  const on = stairsAt(tallInn, one)
  return Math.min(
    distance(one, other),
    ...(on ? [distance(stepBeyond(on, one), other)] : []),
  )
}

const wayFrom = (from: Place, to: Place) => {
  const end = floor.cellAt(to)
  const all = reachedFrom(
    ...([floor, open, floor.cellAt(from), [], 0, Infinity] as const),
  )
  const reached = all.find(({ cell }) => cell === end)
  return reached ? wayTo(floor, reached) : []
}

describe("an animal in the inn with a floor above", () => {
  it("has a way to the street from every room", () => {
    for (const room of Object.keys(tallInn.rooms))
      expect(floor.doorsToStreet.has(room), room).toBe(true)
  })

  it.each([
    ["down", UPSTAIRS, tallInn.wayOut!],
    ["up", tallInn.desk, UPSTAIRS],
  ])("runs %s the stairs, step by step", (_, from, to) => {
    let [place, way] = [from, wayFrom(from, to) as readonly Place[]]
    expect(way.length).toBeGreaterThan(0)
    const speed = CONFIG.mouse.fleeSpeed
    const rooms = new Set<string>()
    for (let i = 0; i < 10_000 && way.length > 0; i += 1) {
      const next = goAlong(place, way, speed)
      expect(farBetween(place, next.place)).toBeLessThan(TILE)
      ;({ place, way } = next)
      rooms.add(roomAt(tallInn, place))
    }
    expect(distance(place, to)).toBeLessThan(TILE)
    expect([...rooms]).toEqual(expect.arrayContaining([lower, upper]))
  })

  it("isn't taken for far away because it is on another floor", () => {
    // Driven from the far end of the lower room towards the stairs, it needn't go up them.
    const { x, y, width, height } = stairs.steps
    const foot = { x: x + width + TILE, y: y + height / 2 }
    const player = { ...foot, x: foot.x + TILE / 2 }
    const players = [{ id: "ann", place: player }]
    const ends = new Set(
      Array.from({ length: 12 }, (_, seed) => {
        const mouse = { place: foot, random: seed + 1, sits: 5 } as Mouse
        const next = stepMouse(
          ...([tallInn, { players, doors: open }, mouse, CONFIG] as const),
        )
        return roomAt(tallInn, next!.way!.at(-1)!)
      }),
    )
    expect([...ends]).not.toEqual([upper])
  })
})
