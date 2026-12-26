import { describe, expect, it } from "vitest"
import { flatten, toScreen, type WindowSize } from "@/src/shared/render/camera"
import { toSpace } from "@/src/shared/render/space"
import {
  createGlide,
  createZoomEase,
  GLIDE_SECONDS,
  bangedAt,
  shakeAt,
  viewFrom,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { inRoom } from "../places"
import type { Place, RoomMap, World } from "@/src/sim/world"
import { EMPTY_ROOM } from "../sim/emptyRoom"

const tiles = (count: number) => count * CONFIG.unitsPerTile

/**
 * A room with a wall a tile wide around it, of this size in tiles, with its
 * corner this many tiles east of the inn's.
 */
const walledRoom = (east: number, width: number, height: number): RoomMap => {
  const wall = (x: number, y: number, w: number, h: number) => ({
    x: tiles(east + x),
    y: tiles(y),
    width: tiles(w),
    height: tiles(h),
  })
  return {
    ...EMPTY_ROOM,
    x: tiles(east),
    y: 0,
    // There is unused space in the room beside it, as in the inn's rooms.
    width: tiles(width + 30),
    height: tiles(height + 30),
    walls: [
      wall(0, 0, width, 1),
      wall(0, height - 1, width, 1),
      wall(0, 0, 1, height),
      wall(width - 1, 0, 1, height),
    ],

    floors: [{ ...wall(1, 1, width - 2, height - 2), kind: "hallway" }],
  }
}

const world: World = {
  ...innWorld,
  // Far to the east of the inn's own rooms
  rooms: {
    ...innWorld.rooms,
    big: walledRoom(200, 60, 60),
    small: walledRoom(400, 8, 6),
  },
}

const at = (room: string, x: number, y: number): Place =>
  inRoom(room, { x: tiles(x), y: tiles(y) }, world)

const desktop = { width: 1920, height: 1080 }
const narrow = { width: 390, height: 844 }

/** Where someone at a place is in the window of a player at another. */
const seenFrom = (player: Place, window: WindowSize, spot = player) =>
  toScreen(viewFrom(world, player, window), toSpace(spot))

describe("the view of a player", () => {
  it("has them in the middle, in the middle of a big room", () => {
    for (const window of [desktop, narrow]) {
      const seen = seenFrom(at("big", 30, 30), window)
      expect(seen.x).toBeCloseTo(window.width / 2)
      expect(seen.y).toBeCloseTo(window.height / 2)
    }
  })

  it("is as close up in every room, and goes by the window", () => {
    const zoom = (map: string, window: WindowSize) =>
      viewFrom(world, at(map, 4, 4), window).pixelsPerTile
    expect(zoom("small", desktop)).toBe(zoom("big", desktop))
    expect(zoom("big", { width: 960, height: 540 })).toBeCloseTo(
      zoom("big", desktop) / 2,
    )
    // A tall window shows enough to its sides, and a wide one enough above.
    expect(zoom("big", { ...narrow, height: 2000 })).toBe(zoom("big", narrow))
    expect(zoom("big", { ...desktop, width: 4000 })).toBe(zoom("big", desktop))
  })

  it("goes closer up by the zoom, and still ends at the edges of the room", () => {
    const closeUp = (zoom: number, place = at("big", 30, 30)) =>
      viewFrom(world, place, desktop, zoom)
    for (const zoom of [0.5, 2]) {
      expect(closeUp(zoom).pixelsPerTile).toBeCloseTo(
        closeUp(1).pixelsPerTile * zoom,
      )
      expect(closeUp(zoom).centre).toEqual(closeUp(1).centre)
    }
    // Close up, a room that fitted no longer does, so it follows them.
    const [west, east] = [2, 6].map((x) => at("small", x, 3))
    expect(closeUp(1, west).centre).toEqual(closeUp(1, east).centre)
    expect(closeUp(4, west).centre.x).toBeLessThan(closeUp(4, east).centre.x)
  })

  /**
   * The edges of a walled room of this size, in the window: of its walls as
   * they are drawn, which is only their inner part.
   */
  const edgesOf = (
    map: string,
    size: [number, number],
    player: Place,
    window: WindowSize,
  ) => {
    const view = viewFrom(world, player, window)
    const corner = (x: number, y: number, height = 0) =>
      toScreen(view, toSpace(at(map, x, y), height))
    const start = 1 - WALL_THICKNESS
    const [east, south] = size.map((length) => length - start)
    return {
      left: corner(start, south).x,
      right: corner(east, start).x,
      top: corner(start, start, WALL_HEIGHT).y,
      bottom: corner(east, south).y,
    }
  }

  it("stays still with a small room in the middle, walls and all", () => {
    for (const window of [desktop, { width: 900, height: 700 }]) {
      const edges = edgesOf("small", [8, 6], at("small", 2, 2), window)
      expect((edges.left + edges.right) / 2).toBeCloseTo(window.width / 2)
      expect((edges.top + edges.bottom) / 2).toBeCloseTo(window.height / 2)
      expect(viewFrom(world, at("small", 6, 4), window)).toEqual(
        viewFrom(world, at("small", 2, 2), window),
      )
    }
  })

  it.each([
    ["north", 1, 1],
    ["east", 59, 1],
    ["south", 59, 59],
    ["west", 1, 59],
  ])("stops just past the edges of a big room, going %s", (_, x, y) => {
    for (const window of [desktop, narrow]) {
      const player = at("big", x, y)
      const edges = edgesOf("big", [60, 60], player, window)
      const margin = viewFrom(world, player, window).pixelsPerTile / 2
      expect(edges.left).toBeLessThan(margin + 0.001)
      expect(edges.top).toBeLessThan(margin + 0.001)
      expect(edges.right).toBeGreaterThan(window.width - margin - 0.001)
      expect(edges.bottom).toBeGreaterThan(window.height - margin - 0.001)

      const seen = seenFrom(player, window)
      expect(seen.x).toBeGreaterThan(margin)
      expect(seen.x).toBeLessThan(window.width - margin)
      expect(seen.y).toBeGreaterThan(margin)
      expect(seen.y).toBeLessThan(window.height - margin)
    }
  })

  it("shows 12 tiles from top to bottom, or 14.4 across if that is less", () => {
    const tilesIn = (window: WindowSize) => {
      const { pixelsPerTile } = viewFrom(world, at("big", 30, 30), window)
      return [window.width / pixelsPerTile, window.height / pixelsPerTile]
    }
    expect(tilesIn(desktop)[1]).toBeCloseTo(12)
    expect(tilesIn(narrow)[0]).toBeCloseTo(14.4)
  })

  it.each([
    ["16:9", desktop],
    ["16:10", { width: 1440, height: 900 }],
  ])(
    "shows every bedroom whole in a %s window, without moving",
    (_, window) => {
      for (const map of ["room-3", "room-1", "manager-room"]) {
        const { floors, markers } = innWorld.rooms[map]
        const [first, ...others] = Object.values(markers).map((marker) =>
          viewFrom(innWorld, marker, window),
        )
        for (const other of others) expect(other).toEqual(first)
        for (const { x, y, width, height } of floors) {
          for (const [cornerX, cornerY, up] of [
            [x, y, WALL_HEIGHT],
            [x + width, y, WALL_HEIGHT],
            [x, y + height, WALL_HEIGHT],
            [x + width, y + height, 0],
          ]) {
            const seen = toScreen(
              first,
              toSpace({ x: cornerX, y: cornerY }, up),
            )
            expect(seen.x).toBeGreaterThan(0)
            expect(seen.x).toBeLessThan(window.width)
            expect(seen.y).toBeGreaterThan(0)
            expect(seen.y).toBeLessThan(window.height)
          }
        }
      }
    },
  )

  it.each([
    ["16:9", desktop],
    ["16:10", { width: 1440, height: 900 }],
    ["half as wide", { width: 720, height: 900 }],
    ["small", { width: 480, height: 320 }],
  ])("goes along with them through the inn, window %s", (_, window) => {
    const step = tiles(1) / 8
    /** How far a step takes them across the screen, but for rounding. */
    const { x: right, y: down } = flatten(toSpace({ x: step, y: 0 }))
    for (const { floors, descent } of Object.values(innWorld.rooms)) {
      // Down steps they are seen to go that much further.
      const sinks = descent ? (step * descent.rise) / descent.steps.width : 0
      const { y: deeper } = flatten({ x: 0, y: -sinks / tiles(1), z: 0 })
      const most = { x: right + 1e-9, y: down + deeper + 1e-9 }
      for (const floor of floors) {
        // Its far edges are not on it, and may be in the room next door.
        const last = { x: floor.width - 1, y: floor.height - 1 }
        for (const share of [0, 0.5, 1]) {
          const y = floor.y + last.y * share
          let before: ReturnType<typeof viewFrom> | undefined
          for (let x = floor.x; x <= floor.x + last.x; x += step) {
            const view = viewFrom(innWorld, { x, y }, window)
            // All of them, with room to spare for what is over their head
            const feet = toScreen(view, toSpace({ x, y }))
            const head = toScreen(view, toSpace({ x, y }, 1.6))
            const { pixelsPerTile } = view
            expect(feet.x).toBeGreaterThan(pixelsPerTile / 2)
            expect(feet.x).toBeLessThan(window.width - pixelsPerTile / 2)
            expect(feet.y).toBeLessThan(window.height - pixelsPerTile / 2)
            expect(head.y).toBeGreaterThan(pixelsPerTile / 2)
            // It never jumps, nor goes further than they do.
            if (before) {
              const x = view.centre.x - before.centre.x
              const y = view.centre.y - before.centre.y
              expect(x).toBeGreaterThanOrEqual(0)
              expect(x).toBeLessThanOrEqual(most.x)
              expect(y).toBeGreaterThanOrEqual(0)
              expect(y).toBeLessThanOrEqual(most.y)
            }
            before = view
          }
        }
      }
    }
  })

  it.each([
    ["a laptop", { width: 1440, height: 900 }],
    ["a small one", { width: 1280, height: 720 }],
  ])("has all of the front desk as one comes out to it, on %s", (_, window) => {
    const { rooms, desk, guestRooms } = innWorld
    const { markers, doors, furniture, frontDoor } = rooms.lobby
    const out = markers["manager-room-door"]
    const view = viewFrom(innWorld, out, window)
    const counter = furniture.find(({ kind }) => kind === "desk")!
    const hooks = Object.values(guestRooms).map(({ keySlot }) => keySlot)
    const seen = [
      // The guest, head and feet
      ...[toSpace(desk), toSpace(desk, 1.6)],
      ...[...hooks, ...doors, frontDoor!, counter].flatMap((area) => {
        const { x, y, width, height } = area
        const end = { x: x + width, y: y + height }
        return [toSpace({ x, y }, 1), toSpace(end), toSpace({ x, y: end.y })]
      }),
    ]
    for (const point of seen) {
      const { x, y } = toScreen(view, point)
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(window.width)
      expect(y).toBeGreaterThan(0)
      expect(y).toBeLessThan(window.height)
    }
  })

  it("is still a view in a window with no size, as when minimised", () => {
    for (const window of [
      { width: 0, height: 0 },
      { width: 0, height: 600 },
    ]) {
      const { pixelsPerTile, centre } = viewFrom(
        world,
        at("big", 30, 30),
        window,
      )
      expect(pixelsPerTile).toBeGreaterThan(0)
      // In line with the middle of the room
      expect(centre.x).toBeCloseTo(flatten(toSpace(at("big", 30, 30))).x)
      expect(Number.isFinite(centre.y)).toBe(true)
    }
  })
})

describe("the camera going into another room", () => {
  const window = { width: 1200, height: 750 }
  const hall = inRoom("hallway", { x: tiles(15), y: tiles(8) })
  const room3 = inRoom("room-3", { x: tiles(9), y: tiles(10) })
  const [inHall, inRoom3] = [hall, room3].map((place) =>
    viewFrom(innWorld, place, window),
  )

  it("glides there over half a second, easing in and out", () => {
    const glide = createGlide()
    expect(glide(inHall, "hallway", 10)).toEqual(inHall)
    expect(glide(inRoom3, "room-3", 10).centre).toEqual(inHall.centre)
    const early = glide(inRoom3, "room-3", 10.05).centre
    const half = glide(inRoom3, "room-3", 10 + GLIDE_SECONDS / 2).centre
    const way = inRoom3.centre.x - inHall.centre.x
    expect((early.x - inHall.centre.x) / way).toBeLessThan(0.1)
    expect((half.x - inHall.centre.x) / way).toBeCloseTo(0.5)
    expect(glide(inRoom3, "room-3", 10 + GLIDE_SECONDS)).toEqual(inRoom3)
  })

  it("follows the player in a room at once", () => {
    const glide = createGlide()
    glide(inHall, "hallway", 10)
    const on = viewFrom(innWorld, { ...hall, x: hall.x + tiles(3) }, window)
    expect(glide(on, "hallway", 10.01)).toEqual(on)
  })

  it("goes on from where it is if they turn back halfway", () => {
    const glide = createGlide()
    glide(inHall, "hallway", 10)
    glide(inRoom3, "room-3", 10)
    const half = glide(inRoom3, "room-3", 10 + GLIDE_SECONDS / 2).centre
    expect(glide(inHall, "hallway", 10 + GLIDE_SECONDS / 2).centre).toEqual(
      half,
    )
  })

  it("keeps the pace it followed the player at as they go into a room", () => {
    const frame = 1 / 60
    const beside = viewFrom(
      innWorld,
      { ...hall, x: hall.x - tiles(0.05) },
      window,
    )
    /** How far it goes in the first picture of the room. */
    const firstOf = (before: typeof inHall) => {
      const glide = createGlide()
      glide(before, "hallway", 10)
      glide(inHall, "hallway", 10 + frame)
      const { centre } = glide(inRoom3, "room-3", 10 + 2 * frame)
      return centre.x - inHall.centre.x
    }
    const pace = inHall.centre.x - beside.centre.x
    expect(pace).not.toBe(0)
    const kept = firstOf(beside) - firstOf(inHall)
    expect(kept / pace).toBeGreaterThan(0.9)
    expect(kept / pace).toBeLessThanOrEqual(1)
  })

  it("cuts with reduced motion", () => {
    const glide = createGlide()
    glide(inHall, "hallway", 10)
    expect(glide(inRoom3, "room-3", 10, true)).toEqual(inRoom3)
  })
})

describe("the camera going closer up", () => {
  it("starts where it is asked to, and eases to the next without passing it", () => {
    const ease = createZoomEase()
    expect(ease(1, 10)).toBe(1)
    let before = 1
    for (let frame = 1; frame <= 60; frame += 1) {
      const zoom = ease(2, 10 + frame / 60)
      if (frame === 1) expect(zoom).toBeLessThan(1.5)
      expect(zoom).toBeGreaterThanOrEqual(before)
      expect(zoom).toBeLessThanOrEqual(2)
      before = zoom
    }
    // Quite there, so that the picture stands still again.
    expect(before).toBe(2)
  })

  it("cuts with reduced motion", () => {
    const ease = createZoomEase()
    ease(1, 10)
    expect(ease(2, 10.01, true)).toBe(2)
  })
})

describe("the shake of the picture", () => {
  const far = (seconds: number) => {
    const { x, y } = shakeAt(seconds)
    return Math.hypot(x, y)
  }
  const most = (from: number) =>
    Math.max(...Array.from({ length: 20 }, (_, i) => far(from + i / 100)))

  it("is there at once, gets less, and is over in under a second", () => {
    expect(most(0)).toBeGreaterThan(0.05)
    expect(most(0.25)).toBeLessThan(most(0))
    expect(most(1)).toBe(0)
  })

  it("is for the wind at the front door, and the lightning that puts the power out", () => {
    const none = { step: 100, wind: null, power: null }
    expect(bangedAt(none)).toBeNull()
    expect(bangedAt({ ...none, wind: { blows: 90 } })).toBe(90)
    const cut = { ...none, power: { out: 95, work: 0 } }
    expect(bangedAt(cut)).toBe(95)
    expect(bangedAt({ ...cut, wind: { blows: 90 } })).toBe(95)
    expect(bangedAt({ ...none, power: { back: 98 } })).toBeNull()
  })

  it("isn't there before the bang", () => {
    expect(far(-0.1)).toBe(0)
  })
})
