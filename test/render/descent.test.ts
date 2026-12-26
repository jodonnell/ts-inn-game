import { describe, expect, it } from "vitest"
import { toScreen } from "@/src/render/camera"
import { toSpace } from "@/src/render/space"
import { groundAt, groundPushed } from "@/src/render/stairs"
import { viewFrom, WALL_HEIGHT } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { middleOf, type Place } from "@/src/sim/world"
import { pitInn } from "../sim/pitInn"

/* A room that lies lower than its door, as it is drawn: see `Descent`. */

const TILE = CONFIG.unitsPerTile
const { pit } = pitInn.rooms
const { landing, steps, rise } = pit.descent!
const DEEP = rise / TILE
const { y } = middleOf(steps)
const [floor] = pit.floors
const corner: Place = { x: floor.x + floor.width, y: floor.y + floor.height }

describe("how high somebody is in a room with steps down", () => {
  it("is that of the door on the landing, and in the doorway behind it", () => {
    expect(groundAt(pitInn, middleOf(landing))).toBe(0)
    expect(groundAt(pitInn, { x: middleOf(landing).x, y: pit.y })).toBe(0)
  })

  it("falls along the steps, down to the floor", () => {
    const along = Array.from({ length: 21 }, (_, i) =>
      groundAt(pitInn, { x: steps.x + (i / 20) * steps.width, y }),
    )
    expect(along[0]).toBeCloseTo(0)
    expect(along.at(-1)).toBeCloseTo(-DEEP)
    for (const [i, up] of along.slice(1).entries())
      expect(up).toBeLessThanOrEqual(along[i])
  })

  it("is that of the floor all over the rest of it, also right beside the steps", () => {
    const right = { x: steps.x + steps.width + TILE, y }
    const before = { x: middleOf(steps).x, y: steps.y + steps.height + TILE }
    for (const place of [right, before, corner])
      expect(groundAt(pitInn, place)).toBe(-DEEP)
  })

  it("is on the highest step under what somebody pushes", () => {
    const from = middleOf(steps)
    const ends = [from, { ...from, x: from.x - TILE }]
    expect(groundPushed(pitInn, from, ends)).toBe(groundAt(pitInn, ends[1]))
  })
})

describe("the view of such a room", () => {
  const WINDOW = { width: 1440, height: 900 }

  it("has as much left free over its walls as under its floor", () => {
    const view = viewFrom(pitInn, corner, WINDOW)
    const highest = toScreen(view, toSpace(floor, WALL_HEIGHT))
    const lowest = toScreen(view, toSpace(corner, -DEEP))
    const free = [highest.y, WINDOW.height - lowest.y]
    expect(Math.min(...free)).toBeGreaterThan(0)
    expect(Math.abs(free[0] - free[1])).toBeLessThan(view.pixelsPerTile / 2)
  })

  it("follows who is on the floor by where they are seen", () => {
    const small = { width: 1440, height: 300 }
    const seenAt = (place: Place) =>
      toScreen(
        viewFrom(pitInn, place, small, 3),
        toSpace(place, groundAt(pitInn, place)),
      ).y
    const place = middleOf(pit)
    expect(seenAt(place)).toBeCloseTo(small.height / 2)
  })
})
