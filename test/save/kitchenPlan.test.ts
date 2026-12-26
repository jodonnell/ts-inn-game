import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { by, inKitchen, KITCHEN } from "../sim/breakfastTime"

/*
 * What stands in the kitchen, for saves from before its trash can and its rack.
 */

const { unitsPerTile } = CONFIG

/** Where something stood in the first kitchen, in tiles from its corner. Nobody was ever there. */
const ALWAYS_TAKEN = [
  { x: 1, y: 1, width: 3, height: 1 },
  { x: 8, y: 1, width: 3, height: 1 },
  { x: 10, y: 4, width: 1, height: 1 },
  { x: 1, y: 4, width: 1, height: 1 },
]

it("has nothing where somebody can be in a save from before", () => {
  const { x: west, y: north, furniture } = world.rooms[KITCHEN]
  for (const { kind, x, y, width, height } of furniture) {
    // Who stands there is put beside them: see pass.test.ts.
    if (kind === "pass" || kind === "stool") continue
    const [left, top] = [(x - west) / unitsPerTile, (y - north) / unitsPerTile]
    const [right, bottom] = [
      left + width / unitsPerTile,
      top + height / unitsPerTile,
    ]
    const isIn = ALWAYS_TAKEN.some(
      (area) =>
        left >= area.x &&
        top >= area.y &&
        right <= area.x + area.width &&
        bottom <= area.y + area.height,
    )
    expect(isIn, kind).toBe(true)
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
