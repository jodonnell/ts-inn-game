import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import type { KitchenPiece } from "@/src/sim/cooking"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { by, inKitchen, KITCHEN } from "../sim/breakfastTime"

/*
 * What stands in the kitchen.
 */

const { unitsPerTile } = CONFIG

it("has a place along its front for all that can be bought for it", () => {
  const { y, furniture, walls } = world.rooms[KITCHEN]
  const front = furniture.filter((each) => each.y - y === 5 * unitsPerTile)
  expect(front.map(({ kind }) => kind)).toEqual([
    ...(["trash", "juicer", "griddle", "pass", "pot"] as const),
    ...(["ham", "cheese", "tomato", "cabinet"] as const),
  ])
  // Side by side, with nowhere to get in between
  for (const [i, { x, width }] of front.slice(0, -1).entries())
    expect(front[i + 1].x).toBe(x + width)
  expect(walls.some((wall) => wall.y === y + 6 * unitsPerTile)).toBe(true)
})

it("has room in front of each piece for two to get past each other", () => {
  const room = world.rooms[KITCHEN]
  const middle = room.y + 3.5 * unitsPerTile
  for (const { kind } of room.furniture) {
    if (["table", "stool"].includes(kind)) continue
    const { x, y } = by(kind as KitchenPiece)
    const back = 2 * CONFIG.playerHalfSize
    const behind = { x, y: y < middle ? y + back : y - back }
    expect(isStuck({ x, y }, room, CONFIG), kind).toBe(false)
    expect(isStuck(behind, room, CONFIG), kind).toBe(false)
  }
})

it("reads a save with somebody and a tray right beside each piece", () => {
  const { furniture } = world.rooms[KITCHEN]
  const pieces = (["trays", "cooker", "sink", "rack", "trash"] as const).filter(
    (kind) => furniture.some((each) => each.kind === kind),
  )
  expect(pieces).toHaveLength(5)
  for (const kind of pieces) {
    const { x, y } = by(kind)
    const { width, height } = CONFIG.breakfast.traySize
    const state: GameState = {
      ...inKitchen({ ann: { x, y } }),
      // As the kitchen was saved then: with no rack
      kitchen: { opensOn: 1, eggs: 1, sink: 1, work: 2 },
      trays: {
        "breakfast-tray-1": {
          ...{ kind: "floor", used: true },
          ...{
            x: x - Math.floor(width / 2),
            y: kind === "trash" ? y - height : y,
          },
        },
      },
    }
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.players, kind).toEqual(state.players)
    expect(read.ok && read.state.kitchen).toEqual(state.kitchen)
    expect(read.ok && read.state.trays).toEqual(state.trays)
  }
})
