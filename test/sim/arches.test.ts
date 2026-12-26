import { describe, expect, it } from "vitest"
import { openDoorsIn, placedByRoom } from "@/src/save/byRoom"
import { buildWorld } from "@/src/sim/buildWorld"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { stepDoorClosers } from "@/src/sim/doorClosers"
import { doorTapOf, farCloseTapOf } from "@/src/sim/doors"
import { createGame } from "@/src/sim/state"
import { box, type Door, type Point, type RoomPlan } from "@/src/sim/world"

/*
 * An arch is a door without a leaf: a hall opens into an alcove in front of it.
 */

const bare = (at: Point, doors: Door[]): RoomPlan => ({
  ...{ at, width: 14, height: 9, doors },
  walls: [
    box(0, 0, 14, 1),
    box(0, 8, 14, 1),
    box(0, 1, 1, 7),
    box(13, 1, 1, 7),
  ],
  floors: [{ ...box(1, 1, 12, 7), kind: "hallway" }],
  ...{ furniture: [], windows: [], lamps: [], fixtures: [] },
  markers: { middle: { x: 7, y: 4 }, "by-arch": { x: 7, y: 3 } },
})
const toArch = (room: string) => ({
  ...{ to: { room, marker: "by-arch" }, isArch: true as const },
})
const world = buildWorld({
  rooms: {
    hall: bare({ x: 0, y: 0 }, [
      { ...box(6, 7, 2, 1), facing: "north", ...toArch("alcove") },
    ]),
    alcove: bare({ x: 0, y: 8 }, [{ ...box(6, 1, 2, 1), ...toArch("hall") }]),
  },
  playerStarts: [{ room: "alcove", marker: "by-arch" }],
  desk: { room: "hall", marker: "middle" },
  guestRooms: {},
})
const [arch] = world.rooms.alcove.doors
const state = {
  ...createGame(world, { seed: 1, players: ["ann"] }),
  guests: [],
}

describe("an arch", () => {
  it("stands open from the start, and a state that has it shut is none", () => {
    expect(state.doors).toEqual({ [arch.id]: true })
    const shut = { ...state, doors: { [arch.id]: false } }
    expect(stateOf(state, world)).toBe(state)
    expect(stateOf(shut, world)).toBeNull()
  })

  it("can't be shut by hand, from nearby or further away", () => {
    const [{ place }] = state.players
    expect(doorTapOf(world, arch, state, CONFIG)).toBeNull()
    expect(farCloseTapOf(world, state, place, CONFIG)).toBeNull()
  })

  it("doesn't shut itself, as doors with closers do", () => {
    const { shutsAfter } = CONFIG.innShop.doorClosers
    const left = {
      ...{ ...state, innOwns: ["doorClosers"] as const, players: [] },
      ...{ step: 2 * shutsAfter, ajar: { [arch.id]: 0 } },
    }
    expect(stepDoorClosers(world, left, CONFIG).doors).toEqual(state.doors)
  })

  it("is open in the game that a save goes on with", () => {
    const saved = JSON.parse(JSON.stringify(placedByRoom(world, state))) as {
      doors: unknown
    }
    expect(saved.doors).toEqual({})
    expect(openDoorsIn(world, saved.doors)).toEqual(state.doors)
  })
})
