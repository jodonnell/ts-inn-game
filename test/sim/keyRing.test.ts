import { describe, expect, it } from "vitest"
import { payBill } from "@/src/sim/checkingOut"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { keysCarriedBy } from "@/src/sim/keys"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { keyToGive } from "@/src/sim/talking"
import type { Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"
import { PRESS } from "./states"
import { busyMorning } from "./busyMorning"

/*
 * The big key ring, on which one player carries as many keys as they like: see keys.ts.
 */

const ROOMS = Object.keys(world.guestRooms)
const [first, second, third] = ROOMS
const ANN = { kind: "player", id: "ann" } as const

/** Below the hook of a room's key, at the wall it is on. */
const under = (room: string): Place => {
  const { x, width } = world.guestRooms[room].keySlot
  const { y } = world.rooms.lobby.floors[0]
  return { x: x + width / 2, y: y + CONFIG.playerHalfSize }
}
const morning = (place: Place, change: Partial<GameState> = {}): GameState => ({
  ...emptyInn(1, 7 * HOUR),
  players: [{ id: "ann", place, owns: ["keyRing"] }],
  ...change,
})
const step = (state: GameState, inputs: Inputs = {}) => {
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}
const moved = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) => ({ ...each, place })),
})
const held = ({ keys }: GameState, id = "ann") => keysCarriedBy(keys, id)
const withKeys = (state: GameState, rooms: readonly string[]): GameState => ({
  ...state,
  keys: {
    ...state.keys,
    ...Object.fromEntries(rooms.map((room) => [room, ANN])),
  },
})
const press = { ann: PRESS }

describe("a player with the key ring", () => {
  it("takes one key after another, and hangs each up on its own hook", () => {
    let state = morning(under(first))
    for (const room of ROOMS) state = step(moved(state, under(room)), press)
    expect(held(state)).toEqual(ROOMS)
    for (const room of ROOMS) {
      state = step(moved(state, under(room)), press)
      expect(state.keys[room]).toBe("rack")
    }
    expect(held(state)).toEqual([])
  })

  it("is the only one who can: a friend without it has one at a time", () => {
    const start = morning(under(third))
    const bob = { id: "bob", place: under(second) }
    const both = { ...start, players: [...start.players, bob] }
    const holding: GameState = {
      ...both,
      keys: { ...both.keys, [first]: { kind: "player", id: "bob" } },
    }
    const { tap } = interactionsOf(world, holding, bob, CONFIG)
    expect(tap).not.toEqual({ kind: "takeKey", room: second })
    expect(held(step(holding, { bob: PRESS }), "bob").length).toBeLessThan(2)
  })

  it("hangs up all of them if they leave for good", () => {
    const start = withKeys(morning(under(first)), [first, third])
    const away = { ann: { ...NO_INPUT, away: "forGood" as const } }
    const left = step(start, away)
    expect(Object.values(left.keys)).toEqual(ROOMS.map(() => "rack"))
  })
})

describe("a guest and a player with several keys", () => {
  const [newcomer] = busyMorning(world, { seed: 1, players: [] }).guests.filter(
    ({ wasHere }) => !wasHere,
  )
  const waits: Guest = { ...newcomer, plan: "wait", place: world.desk }
  const settled = (room: string): Guest => ({
    ...{ ...newcomer, id: "pat", plan: "out", room },
  })

  it("is given the first of a room that they can have", () => {
    const start = withKeys(morning(world.desk), [first, second, third])
    const give = (state: GameState, kept: readonly string[] = []) =>
      keyToGive(state, "ann", waits.id, kept)
    const alone = { ...start, guests: [waits] }
    expect(give(alone)).toBe(first)
    expect(give(alone, [first])).toBe(second)
    expect(give({ ...alone, closedRooms: [first] }, [second])).toBe(third)
    expect(give({ ...alone, guests: [waits, settled(first)] })).toBe(second)
    expect(give(alone, ROOMS)).toBeNull()
  })

  it("has their key go on the ring as they check out, also beside others", () => {
    const leaves: Guest = { ...waits, plan: "checkOut", room: first }
    const paidTo = (owns: readonly "keyRing"[]) => {
      const start = withKeys(morning(world.desk), [second])
      const [ann] = start.players
      const state: GameState = {
        ...start,
        guests: [leaves],
        players: [{ ...ann, owns }],
        keys: { ...start.keys, [first]: { kind: "guest", id: leaves.id } },
      }
      return payBill(state, leaves.id, "ann", state.step, CONFIG).keys
    }
    expect(paidTo(["keyRing"])).toMatchObject({ [first]: ANN, [second]: ANN })
    expect(paidTo([])).toMatchObject({ [first]: "rack", [second]: ANN })
  })
})
