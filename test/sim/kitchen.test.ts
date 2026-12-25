import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/*
 * The kitchen, in front of the lobby: see kitchen.ts. It is shut with boards until the inn
 * has bought it.
 */

const DAY_BOUGHT = 2
const KITCHEN = world.kitchen!
const [door] = world.rooms[KITCHEN].doors
/** In the lobby, right before its door. */
const beforeDoor = world.rooms[door.to.room].markers[door.to.marker]

const inn = (day: number, opensOn: number | null): GameState => ({
  ...emptyInn(day, 12 * HOUR),
  kitchen: opensOn === null ? null : { opensOn },
  players: [{ id: "ann", place: beforeDoor }],
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

describe("the kitchen", () => {
  it("is off the lobby, with one door, and is no guest room", () => {
    expect(world.rooms[KITCHEN].doors).toHaveLength(1)
    expect(door.to.room).toBe(roomAt(world, world.desk))
    expect(Object.keys(world.guestRooms)).not.toContain(KITCHEN)
  })

  it("is shut until it is bought, and until the day as which it opens", () => {
    const shut = [inn(DAY_BOUGHT, null), inn(DAY_BOUGHT, DAY_BOUGHT + 1)]
    for (const state of shut) {
      expect(stateOf(state, world)).toBe(state)
      expect(isKitchenOpen(state, CONFIG)).toBe(false)
      expect(isClosed(world, state, KITCHEN)).toBe(true)
      expect(tapOf(state)?.kind).not.toBe("door")
    }
  })

  it("opens like any other room from then on", () => {
    for (const later of [1, 2]) {
      const state = inn(DAY_BOUGHT + later, DAY_BOUGHT + 1)
      expect(stateOf(state, world)).toBe(state)
      expect(isKitchenOpen(state, CONFIG)).toBe(true)
      expect(isClosed(world, state, KITCHEN)).toBe(false)
      const { id } = door
      expect(tapOf(state)).toEqual({ kind: "door", door: id, opens: true })
    }
  })

  it("has nobody in it, nor its door open, before that", () => {
    const state = inn(DAY_BOUGHT, null)
    const place = world.rooms[KITCHEN].markers.entrance
    const inside = { ...state, players: [{ id: "ann", place }] }
    expect(stateOf(inside, world)).toBeNull()
    const doors = { ...state.doors, [door.id]: true }
    expect(stateOf({ ...state, doors }, world)).toBeNull()
  })

  it("opens on the next day at the latest", () => {
    expect(stateOf(inn(DAY_BOUGHT, DAY_BOUGHT + 2), world)).toBeNull()
  })
})
