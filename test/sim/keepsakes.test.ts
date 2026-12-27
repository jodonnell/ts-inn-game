import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean, wrongIn } from "@/src/sim/faults"
import { STORY_THINGS, thingIdOf } from "@/src/sim/keepsakes"
import { litterIn, kindOf } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { fridayNight, UP_ALL_NIGHT } from "./saturday"
import { PRESS } from "./states"

const [CASSEROLE] = STORY_THINGS.map(thingIdOf)
const night = fridayNight(world, { players: ["ann", "bob"] })
const [ROOM] = Object.keys(world.guestRooms)
const HALL = world.guestRooms[ROOM].hallwayEntrance
const { width, height } = CONFIG.keepsakes.size
/** On the floor, with its middle here. */
const lying = ({ x, y }: { x: number; y: number }) =>
  ({ kind: "floor", x: x - width / 2, y: y - height / 2 }) as const

/** Ann with nothing but this near her. */
const beside = (keepsakes: GameState["keepsakes"], place = HALL): GameState => {
  const [ann, bob] = night.players
  return { ...night, players: [{ ...ann, place }, bob], keepsakes }
}

describe("what is left in a story", () => {
  it("is none as a game starts", () => {
    expect(night.keepsakes).toEqual({})
  })

  it("is picked up with a press, and put down with another", () => {
    const start = beside({ [CASSEROLE]: lying(HALL) })
    expect(kindOf(world, start, CASSEROLE)).toBe(STORY_THINGS[0])
    const held = tick(world, start, { ann: PRESS }, UP_ALL_NIGHT)
    expect(held.keepsakes).toEqual({
      [CASSEROLE]: { kind: "carried", by: "ann" },
    })
    // Between two doors, out of reach of both
    const doors = ["room-3", "room-1"].map(
      (room) => world.guestRooms[room].hallwayEntrance.x,
    )
    const apart = { x: (doors[0] + doors[1]) / 2, y: HALL.y }
    const down = tick(
      world,
      beside(held.keepsakes, apart),
      { ann: PRESS },
      UP_ALL_NIGHT,
    )
    expect(litterIn(world, down, "hallway")).toMatchObject([
      { ...lying(apart), id: CASSEROLE, kind: STORY_THINGS[0] },
    ])
  })

  it("is kept by a save, also in hand, and goes with who has it", () => {
    const lies = beside({ [CASSEROLE]: lying(HALL) })
    const held = beside({ [CASSEROLE]: { kind: "carried", by: "ann" } })
    for (const state of [lies, held]) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toMatchObject({
        ok: true,
        state: { keepsakes: state.keepsakes },
      })
    }
    expect(swapPlayers(held).keepsakes[CASSEROLE]).toEqual({
      ...{ kind: "carried", by: "bob" },
    })
  })

  it("is in the hands of nobody who isn't there", () => {
    const by = (id: string) =>
      beside({ [CASSEROLE]: { kind: "carried", by: id } })
    expect(stateOf(by("nobody"), world)).toBeNull()
    const unknown = beside({ "keepsake-anvil": lying(HALL) })
    expect(stateOf(unknown, world)).toBeNull()
  })

  it("is nothing wrong with a room that it lies in", () => {
    const { guestDestination } = world.guestRooms[ROOM]
    const state = beside({ [CASSEROLE]: lying(guestDestination) })
    expect(litterIn(world, state, ROOM)).toHaveLength(1)
    expect(wrongIn(world, state, ROOM)).toBeNull()
    expect(isFullyClean(world, state, ROOM)).toBe(
      isFullyClean(world, night, ROOM),
    )
  })
})
