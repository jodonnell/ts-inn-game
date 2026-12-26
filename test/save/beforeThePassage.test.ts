import { describe, expect, it } from "vitest"
import { readSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { trayIdsOf } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { findRoom, middleOf, type Place } from "@/src/sim/world"
import old from "./saves/beforeThePassage.json"

/*
 * A game that was saved while the kitchen was right in front of the lobby, with its door
 * open. Ann and Bob are in it, and Cat is on the sill of that door. Ann has a tray in hand,
 * another is on the floor, and so is some mud.
 */

const { tileOf, state } = (() => {
  const read = readSave(JSON.stringify(old))
  if (!read.ok) throw new Error(read.problem)
  const { x, y } = world.rooms[world.kitchen!]
  const tileOf = (at: Place) => [at.x - x, at.y - y]
  return { tileOf, state: read.state }
})()
const [FIRST, SECOND] = trayIdsOf(CONFIG)
const inSave = (id: string) => {
  const { x, y } = old.state.players.find((each) => each.id === id)!.place
  return [x, y]
}
const placeIn = ({ players }: GameState, id: string) =>
  players.find((each) => each.id === id)!.place

describe("a game from before there was a passage", () => {
  it("opens, with who was in the kitchen where they were in it", () => {
    for (const { id, place } of state.players) {
      expect(findRoom(world, place)).toBe(world.kitchen)
      if (id === "cat") continue
      // Or right beside that, where there is furniture now
      const [x, y] = tileOf(place)
      const [wasX, wasY] = inSave(id)
      expect(Math.hypot(x - wasX, y - wasY)).toBeLessThan(CONFIG.unitsPerTile)
    }
  })

  it("has all that was in it there too, wherever that is now", () => {
    expect(state.kitchen).toEqual(old.state.kitchen)
    expect(state.trays[FIRST]).toMatchObject({ kind: "carried", by: "ann" })
    const tray = state.trays[SECOND]
    if (tray.kind !== "floor") throw new Error("Not on the floor")
    const { x, y } = old.state.trays[SECOND as "breakfast-tray-2"]
    expect(tileOf(tray)).toEqual([x, y])
    const patch = state.mud.find(({ id }) => id.endsWith("ann"))!
    expect(findRoom(world, middleOf(patch))).toBe(world.kitchen)
  })

  it("goes on, and its door can be opened from in there", () => {
    let now = state
    for (let i = 0; i < 40; i += 1) {
      now = tick(world, now, {})
      expect(stateOf(now, world)).toBe(now)
    }
    const { markers, doors } = world.rooms[world.kitchen!]
    const inside = {
      ...now,
      trays: {},
      players: [{ ...now.players[0], place: markers.entrance }],
    }
    const { tap } = interactionsOf(world, inside, inside.players[0], CONFIG)
    expect(tap).toEqual({ kind: "door", door: doors[0].id, opens: true })
    expect(findRoom(world, placeIn(now, "cat"))).toBe(world.kitchen)
  })
})
