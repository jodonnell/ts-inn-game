import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean, wrongIn } from "@/src/sim/faults"
import { KEEPSAKES, keepsakeIdOf } from "@/src/sim/keepsakes"
import { litterIn, kindOf } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { fridayNight, UP_ALL_NIGHT } from "./saturday"
import { PRESS } from "./states"

const [CLOCK, OTHER] = KEEPSAKES.map(keepsakeIdOf)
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

describe("a guest's belongings", () => {
  it("are none as a game starts", () => {
    expect(night.keepsakes).toEqual({})
  })

  it("are picked up with a press, and put down with another", () => {
    const start = beside({ [CLOCK]: lying(HALL) })
    expect(kindOf(world, start, CLOCK)).toBe(KEEPSAKES[0])
    const held = tick(world, start, { ann: PRESS }, UP_ALL_NIGHT)
    expect(held.keepsakes).toEqual({ [CLOCK]: { kind: "carried", by: "ann" } })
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
      { ...lying(apart), id: CLOCK, kind: KEEPSAKES[0] },
    ])
  })

  it("are kept by a save, also in hand, and go with who has them", () => {
    const state = beside({
      [CLOCK]: lying(HALL),
      [OTHER]: { kind: "carried", by: "ann" },
    })
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read).toMatchObject({
      ok: true,
      state: { keepsakes: state.keepsakes },
    })
    expect(swapPlayers(state).keepsakes[OTHER]).toEqual({
      ...{ kind: "carried", by: "bob" },
    })
  })

  it("can be in the hands of a guest who is there, and of nobody else", () => {
    const by = (id: string) => beside({ [CLOCK]: { kind: "carried", by: id } })
    const theirs = by(night.guests[0].id)
    expect(stateOf(theirs, world)).toBe(theirs)
    expect(stateOf(by("nobody"), world)).toBeNull()
    const unknown = beside({ "keepsake-anvil": lying(HALL) })
    expect(stateOf(unknown, world)).toBeNull()
  })

  it("are nothing wrong with a room that they lie in", () => {
    const { guestDestination } = world.guestRooms[ROOM]
    const state = beside({ [CLOCK]: lying(guestDestination) })
    expect(litterIn(world, state, ROOM)).toHaveLength(1)
    expect(wrongIn(world, state, ROOM)).toBeNull()
    expect(isFullyClean(world, state, ROOM)).toBe(
      isFullyClean(world, night, ROOM),
    )
  })
})
