import { describe, expect, it } from "vitest"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { inRoom } from "../places"

const press = { ...NO_INPUT, interactPressed: true }
const pressing = (...ids: string[]): Inputs =>
  Object.fromEntries(ids.map((id) => [id, press]))

/** Right on top of one of the things on the floor of room 2. */
const onto = (id: string): Place => {
  const thing = innWorld.rooms["room-2"].litter.find((each) => each.id === id)!
  return middleOf(thing)
}
const gameOf = (
  places: Record<string, Place>,
  change: Partial<GameState> = {},
): GameState => ({
  ...createGame(innWorld, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  ...change,
})

describe("picking something up", () => {
  it("takes it off the floor with one press, and nothing else", () => {
    // Bob is far enough from the guest at the desk not to be asked.
    const [far] = innWorld.playerStarts
    const start = gameOf({ ann: onto("tray-1"), bob: far })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
      litter: { ...start.litter, "tray-1": false },
    })
  })

  it("works with a key in hand, which stays there", () => {
    const keys: GameState["keys"] = {
      ...{ "room-1": "rack", "room-2": { kind: "player", id: "ann" } },
    }
    const start = gameOf({ ann: onto("towels-1") }, { keys })
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["towels-1"]).toBe(false)
    expect(next.keys).toBe(keys)
  })

  it("happens once when two press at the same thing at once", () => {
    const beside = { ...onto("tray-1"), y: onto("tray-1").y + 2000 }
    const start = gameOf({ ann: onto("tray-1"), bob: beside })
    const both = frozenTick(innWorld, start, pressing("ann", "bob"))
    const one = frozenTick(innWorld, start, pressing("ann"))
    expect(both).toEqual(one)
    // A press that comes too late finds nothing more there.
    expect(frozenTick(innWorld, both, pressing("bob"))).toEqual({
      ...{ ...both, step: 2 },
    })
  })

  it("works for two at two things in the same step", () => {
    const start = gameOf({ ann: onto("bottle-1"), bob: onto("towels-1") })
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.litter).toEqual({
      ...{ "bottle-1": false, "towels-1": false },
      ...{ "pillow-1": true, "tray-1": true },
    })
  })

  it("is a quick tap beside the bed, which holding makes", () => {
    const start = gameOf({
      ann: { ...onto("pillow-1"), y: inRoom("room-2", { x: 0, y: 31000 }).y },
    })
    const held = { ann: { ...NO_INPUT, interactHeld: true } }
    const pressed = frozenTick(innWorld, start, {
      ann: { ...press, interactHeld: true },
    })
    const tapped = frozenTick(innWorld, pressed)
    expect(tapped.litter["pillow-1"]).toBe(false)
    expect(tapped.fixtures).toBe(start.fixtures)
    let state = pressed
    for (let i = 0; i < 100; i += 1) state = frozenTick(innWorld, state, held)
    expect(state.fixtures["bed-2"].done).toBe(true)
    expect(state.litter).toBe(start.litter)
  })
})
