import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { closetOf } from "@/src/sim/washer"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/*
 * The junk cellar, in front of the supply closet: see cellar.ts.
 */

const CELLAR = world.cellar!
const [door] = world.rooms[CELLAR].doors
/** In the closet, right before its door. */
const beforeDoor = world.rooms[door.to.room].markers[door.to.marker]

const inn = (day: number): GameState => ({
  ...emptyInn(day, 12 * HOUR),
  players: [{ id: "ann", place: beforeDoor }],
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

describe("the cellar", () => {
  it("is off the supply closet, with one door, and is no guest room", () => {
    expect(world.rooms[CELLAR].doors).toHaveLength(1)
    expect(door.to.room).toBe(closetOf(world))
    expect(door.doorway).toBeDefined()
    expect(Object.keys(world.guestRooms)).not.toContain(CELLAR)
  })

  it("is shut on the first day, and nobody can open its door", () => {
    const state = inn(0)
    expect(stateOf(state, world)).toBe(state)
    expect(isClosed(world, state, CELLAR)).toBe(true)
    expect(tapOf(state)?.kind).not.toBe("door")
  })

  it("has nobody in it, nor its door open, while it is shut", () => {
    const state = inn(0)
    const place = world.rooms[CELLAR].markers.entrance
    const inside = { ...state, players: [{ id: "ann", place }] }
    expect(stateOf(inside, world)).toBeNull()
    const doors = { ...state.doors, [door.id]: true }
    expect(stateOf({ ...state, doors }, world)).toBeNull()
  })

  it("has nothing in it to sweep, to mend or to pick up", () => {
    const { webs, boards, litter, fixtures, bin } = world.rooms[CELLAR]
    expect([webs ?? [], boards ?? [], litter, fixtures].flat()).toEqual([])
    expect(bin).toBeUndefined()
    const { doors } = createGame(world, { seed: 1, players: ["ann"] })
    expect(doors[door.id] ?? false).toBe(false)
  })
})
