import { Vector4 } from "three"
import { describe, expect, it } from "vitest"
import { createShowing } from "@/src/outside/town/render/homeShowing"
import { MOST_SHOWN } from "@/src/outside/town/render/material"
import { lakesideAt } from "@/src/outside/town/sim/map/lakeside"

/* Who is behind an eave of the inn, as the camera sees it, has the roof go away about them. */

const corner = { x: 5, y: 40 }
const { solids, starts } = lakesideAt(corner)
const rooms = solids.find((each) => "id" in each && each.id === "rooms")!
/** In front of the rooms, so far from their wall */
const before = (far: number, along = 20) => ({
  ...{ x: rooms.x + along, z: rooms.y - far },
})
const door = { x: starts[0].x, z: starts[0].y }

const shownFor = (
  who: Partial<Parameters<ReturnType<typeof createShowing>["show"]>[0]>,
  seconds = 2,
) => {
  const spots = Array.from({ length: MOST_SHOWN }, () => new Vector4())
  const showing = createShowing(corner, spots)
  for (let i = 0; i < seconds * 60; i += 1)
    showing.show({ own: null, players: [], foes: [], passed: 1 / 60, ...who })
  return spots.filter(({ w }) => w > 0.5)
}

describe("who is behind the inn's eaves", () => {
  it("is shown there, be it oneself, a friend or somebody dangerous", () => {
    const at = before(0.7)
    for (const who of [
      { own: at, players: [at] },
      { own: door, players: [door, at] },
      { own: door, players: [door], foes: [at] },
    ]) {
      const shown = shownFor(who)
      expect(shown).toHaveLength(1)
      expect(shown[0].x).toBeCloseTo(at.x)
      expect(shown[0].z).toBeCloseTo(at.z)
    }
  })

  it("isn't taken for one who stands free of them, as before the front door", () => {
    expect(shownFor({ own: door, players: [door] })).toEqual([])
    expect(shownFor({ own: before(5), players: [before(5)] })).toEqual([])
  })

  it("is shown bit by bit", () => {
    const at = before(0.7)
    expect(shownFor({ own: at, players: [at] }, 1 / 60)).toEqual([])
  })

  it("has this player first when there are too many", () => {
    const own = before(0.7, 3)
    const foes = Array.from({ length: 9 }, (_, i) => before(0.7, 8 + i * 3))
    const shown = shownFor({ own, players: [own], foes })
    expect(shown).toHaveLength(MOST_SHOWN)
    expect(shown.some(({ x }) => Math.abs(x - own.x) < 0.01)).toBe(true)
  })

  it("is shown further behind the wing once that has a floor above", () => {
    const wing = solids.find((each) => "id" in each && each.id === "eastRooms")!
    const shown = (far: number, hasFloor: boolean) => {
      const spots = Array.from({ length: MOST_SHOWN }, () => new Vector4())
      const showing = createShowing(
        ...([corner, spots, []] as const),
        (part) => part !== "secondFloor" || hasFloor,
      )
      const foes = [{ x: wing.x + 8, z: wing.y - far }]
      for (let i = 0; i < 90; i += 1)
        showing.show({ own: door, players: [door], foes, passed: 1 / 60 })
      return spots.some(({ w }) => w > 0.5)
    }
    expect(shown(0.7, false)).toBe(true)
    expect(shown(2, false)).toBe(false)
    expect(shown(2, true)).toBe(true)
  })

  it("is shown behind a tall fir too", () => {
    // On the highway, clear of the inn
    const fir = { x: 110, y: corner.y + 5, width: 0.7, depth: 0.7 }
    const shown = (at: { x: number; z: number }) => {
      const spots = Array.from({ length: MOST_SHOWN }, () => new Vector4())
      const showing = createShowing(corner, spots, [
        { ...fir, kind: "pine", faces: "south" },
      ])
      for (let i = 0; i < 90; i += 1)
        showing.show({ own: door, players: [door], foes: [at], passed: 1 / 60 })
      return spots.some(({ w }) => w > 0.5)
    }
    expect(shown({ x: fir.x - 1.2, z: fir.y - 1.2 })).toBe(true)
    expect(shown({ x: fir.x + 2.4, z: fir.y + 2.4 })).toBe(false)
  })

  it("is shown wherever they are, where the firs aren't where they were planted", () => {
    const spots = Array.from({ length: MOST_SHOWN }, () => new Vector4())
    const showing = createShowing(corner, spots, [], undefined, true)
    const at = before(5)
    for (let i = 0; i < 90; i += 1)
      showing.show({ own: null, players: [], foes: [at], passed: 1 / 60 })
    const shown = spots.filter(({ w }) => w > 0.5)
    expect(shown.map(({ x, z }) => ({ x, z }))).toEqual([at])
  })
})
