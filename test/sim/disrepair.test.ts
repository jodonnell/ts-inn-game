import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isInReach } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import { findRoom, isOverlapping, type RoomMap } from "@/src/sim/world"

/*
 * What is run down about the inn as a game starts: where its cobwebs hang, and which
 * boards of its floors are broken.
 */

const { unitsPerTile: TILE } = CONFIG
const rooms = Object.entries(world.rooms)
const isIndoors = ({ floors }: RoomMap) =>
  floors.every(({ kind }) => kind !== "street")
const indoors = rooms.filter(([, room]) => isIndoors(room))
const TILED = ["bathroom", "kitchen", "street"]
const isBoarded = ({ floors }: RoomMap) =>
  floors.some(({ kind }) => !TILED.includes(kind))

/**
 * Nobody cleans in the cellar. The passage, the bar and the lean-to came later, and saves of before
 * know of nothing broken there.
 */
const NONE_IN = [world.cellar!, world.passage!, world.bar!, "lean-to"]
const isUpstairs = ([name]: readonly [string, RoomMap]) =>
  !NONE_IN.includes(name)

/** Whether somebody can stand anywhere in a room to reach this. */
const canBeReached = (name: string, thing: Parameters<typeof isInReach>[1]) => {
  const room = world.rooms[name]
  for (let x = room.x; x <= room.x + room.width; x += TILE / 4)
    for (let y = room.y; y <= room.y + room.height; y += TILE / 4) {
      const spot = { x, y }
      if (
        findRoom(world, spot) === name &&
        !isStuck(spot, room, CONFIG) &&
        isInReach(spot, thing, CONFIG)
      )
        return true
    }
  return false
}

it("has an id of its own for each web and board", () => {
  const ids = rooms.flatMap(([, { webs = [], boards = [] }]) =>
    [...webs, ...boards].map(({ id }) => id),
  )
  expect(new Set(ids).size).toBe(ids.length)
})

describe("the cobwebs of the inn", () => {
  it.each(indoors.filter(isUpstairs))(
    "hang on the walls of %s, in reach",
    (name, room) => {
      const { webs = [], floors } = room
      expect(webs.length).toBeGreaterThan(0)
      for (const { on, ...web } of webs) {
        const isOnEdge = floors.some(({ x, y }) =>
          on.facing === "south" ? on.y === y : on.x === x,
        )
        expect(isOnEdge, web.id).toBe(true)
        expect(canBeReached(name, web), web.id).toBe(true)
      }
      expect(webs.filter(({ kind }) => kind === "corner")).toHaveLength(1)
    },
  )

  it("are more of them along a longer wall", () => {
    const along = (name: string) =>
      world.rooms[name].webs!.filter(({ kind }) => kind === "along").length
    expect(along("hallway")).toBeGreaterThan(along("room-1"))
  })

  it("are nowhere out of doors", () => {
    const outside = rooms.filter(([, room]) => !isIndoors(room))
    expect(outside.length).toBeGreaterThan(0)
    for (const [, { webs }] of outside) expect(webs).toBeUndefined()
  })
})

it.each(NONE_IN)("has no web or broken board in the %s", (name) => {
  expect(world.rooms[name]).not.toHaveProperty("webs")
  expect(world.rooms[name]).not.toHaveProperty("boards")
})

describe("the broken boards of the inn", () => {
  it.each(rooms.filter(isUpstairs))(
    "are in the open in %s, if it has boards",
    (name, room) => {
      const { boards = [], floors, walls, furniture, fixtures, litter } = room
      if (!isBoarded(room)) return expect(room.boards).toBeUndefined()
      // Fewer where hardly any floor is free, as between the machines of the closet
      expect(boards.length).toBeGreaterThanOrEqual(2)
      const inTheWay = [
        ...[walls, furniture, fixtures].flat(),
        ...litter.flatMap((thing) =>
          (thing.landsAt ?? []).map((at) => ({ ...thing, ...at })),
        ),
      ]
      boards.forEach((board, i) => {
        const { x, y, width, height } = board
        expect([x, y, width, height].every(Number.isInteger)).toBe(true)
        expect(floors.some((floor) => isOverlapping(board, floor))).toBe(true)
        for (const other of [...inTheWay, ...boards.slice(i + 1)])
          expect(isOverlapping(board, other), board.id).toBe(false)
        expect(canBeReached(name, board), board.id).toBe(true)
      })
      // Not all in the same way
      expect(new Set(boards.map(({ kind }) => kind)).size).toBeGreaterThan(1)
    },
  )
})
