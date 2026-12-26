import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { closetOf } from "@/src/sim/washer"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { at, DAY, HOUR } from "./saturday"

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

const { opensOn } = CONFIG.cellar

describe("the cellar", () => {
  it("is off the supply closet, with one door, and is no guest room", () => {
    expect(world.rooms[CELLAR].doors).toHaveLength(1)
    expect(door.to.room).toBe(closetOf(world))
    expect(door.doorway).toBeDefined()
    expect(Object.keys(world.guestRooms)).not.toContain(CELLAR)
  })

  it("is open for good from the morning on which it opens, which is Saturday's", () => {
    expect(opensOn).toBe(1)
    const begins = opensOn * DAY + CONFIG.newDay
    const isShutAt = (minutes: number) => {
      const state = at(inn(opensOn), minutes)
      expect(stateOf(state, world)).toBe(state)
      return isClosed(world, state, CELLAR)
    }
    expect(isShutAt(begins - 1)).toBe(true)
    for (const later of [0, HOUR, DAY, 9 * DAY])
      expect(isShutAt(begins + later)).toBe(false)
  })

  it("has a door that any player opens from then on, from both sides", () => {
    const inside = world.rooms[CELLAR].markers.entrance
    for (const place of [beforeDoor, inside]) {
      const state = {
        ...inn(opensOn),
        players: ["ann", "bob"].map((id) => ({ id, place })),
      }
      expect(stateOf(state, world)).toBe(state)
      const press = { ...NO_INPUT, interactPressed: true }
      for (const id of ["ann", "bob"]) {
        const next = frozenTick(world, state, { [id]: press })
        expect(next.doors[door.id]).toBe(true)
        expect(stateOf(next, world)).toBe(next)
      }
    }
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
