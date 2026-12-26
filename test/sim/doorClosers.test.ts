import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import type { Inputs } from "@/src/shared/sim/input"
import { NEW_INSPECTOR } from "@/src/sim/inspector"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { stepDoorClosers } from "@/src/sim/doorClosers"
import type { GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR, minutesOf, until } from "./saturday"
import { PRESS } from "./states"

/*
 * Doors that shut themselves, once the inn has bought closers: see doorClosers.ts.
 */

const { shutsAfter } = CONFIG.innShop.doorClosers
const ROOM = "room-3"
const { hallwayEntrance, interiorEntrance, bathroom } = world.guestRooms[ROOM]
const DOOR = doorOf(world, ROOM)!.id
const FAR = world.desk

/** Before Sally comes in, with this door open and everybody where these say. */
const morning = (
  places: Readonly<Record<string, Place>>,
  change: Partial<GameState> = {},
  door = DOOR,
): GameState => {
  const start = emptyInn(1, 7 * HOUR)
  return {
    ...start,
    innOwns: ["doorClosers"],
    doors: { ...start.doors, [door]: true },
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    ...change,
  }
}
const run = (start: GameState, steps: number, inputs: Inputs = {}) => {
  let state = start
  for (let i = 0; i < steps; i += 1) {
    state = frozenTick(world, state, inputs)
    expect(stateOf(state, world)).toBe(state)
  }
  return state
}
const isOpen = ({ doors }: GameState, door = DOOR) => doors[door]
const moved = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) => ({ ...each, place })),
})

describe("a door with a closer", () => {
  it("isn't shut on who has come in from outside to walk about the inn", () => {
    const start = morning({ ann: FAR })
    const { step } = start
    const due = { ...start, ajar: { [DOOR]: step - shutsAfter } }
    const isOpenWith = (somebody: Partial<GameState>) =>
      stepDoorClosers(world, { ...due, ...somebody }, CONFIG).doors[DOOR]
    const place = middleOf(doorOf(world, ROOM)!)
    expect(isOpenWith({})).toBe(false)
    const inspector = { ...NEW_INSPECTOR, place }
    expect(isOpenWith({ inspector })).toBe(true)
    expect(isOpenWith({ valuer: { day: 2, here: { place, stop: 0 } } })).toBe(
      true,
    )
  })

  it("shuts itself a while after everybody has gone from it, and stays shut", () => {
    const start = morning({ ann: FAR })
    expect(isOpen(run(start, shutsAfter))).toBe(true)
    expect(isOpen(run(start, shutsAfter + 1))).toBe(false)
    expect(isOpen(run(start, 2 * shutsAfter))).toBe(false)
  })

  it("does so before the guest of the room would mind it", () => {
    expect(shutsAfter).toBeLessThan(CONFIG.leftOpenSteps)
  })

  it("stays open in an inn that has bought none", () => {
    const start = morning({ ann: FAR }, { innOwns: [] })
    const later = run(start, 2 * shutsAfter)
    expect(isOpen(later)).toBe(true)
    expect(later).not.toHaveProperty("ajar")
  })

  it.each([
    ["in the hallway", hallwayEntrance],
    ["in the room", interiorEntrance],
  ])("waits for who stands by it %s, and then as long again", (_, place) => {
    const there = run(morning({ ann: place }), 2 * shutsAfter)
    expect(isOpen(there)).toBe(true)
    const off = moved(there, FAR)
    expect(isOpen(run(off, shutsAfter))).toBe(true)
    expect(isOpen(run(off, shutsAfter + 1))).toBe(false)
  })

  it("waits for nobody who is away, but never shuts on them", () => {
    const away = { away: true } as const
    const start = morning({ ann: FAR, bob: hallwayEntrance })
    const [ann, bob] = start.players
    const inputs = { bob: { ...PRESS, away: "briefly" as const } }
    const by = { ...start, players: [ann, { ...bob, ...away }] }
    expect(isOpen(run(by, shutsAfter + 1, inputs))).toBe(false)
    const inIt = {
      x: hallwayEntrance.x,
      y: Math.round((hallwayEntrance.y + interiorEntrance.y) / 2),
    }
    const stuck = { ...by, players: [ann, { ...bob, ...away, place: inIt }] }
    expect(isOpen(run(stuck, 2 * shutsAfter, inputs))).toBe(true)
  })

  it("never shuts on the handyman", () => {
    const place = {
      x: hallwayEntrance.x,
      y: Math.round((hallwayEntrance.y + interiorEntrance.y) / 2),
    }
    const due = run(morning({ ann: FAR }), shutsAfter)
    const handyman = { hired: [], random: 1, day: 0, here: { place } }
    const isShut = (state: GameState) =>
      !stepDoorClosers(world, state, CONFIG).doors[DOOR]
    const now = { ...due, step: due.step + 1 }
    expect(isShut(now)).toBe(true)
    expect(isShut({ ...now, handyman })).toBe(false)
  })

  it("goes together with those off a bus, who shut doors behind them", () => {
    const players = ["ann"]
    const stops = laterDay(world, { seed: 1, players, event: "tour-bus" })
    const start: GameState = { ...stops, innOwns: ["doorClosers"] }
    const states = until(
      world,
      start,
      ({ bus }) => bus?.riders.some(({ does }) => does === "leaves") ?? false,
      { latest: minutesOf(start) + 5 * HOUR },
    )
    /** The open door that one of them is on the way through. */
    const openFor = ({ bus, doors }: GameState) =>
      bus?.riders
        .flatMap(({ through }) =>
          through
            ? world.rooms[through.from].doors.filter(
                ({ id, to }) => to.room === through.to && doors[id],
              )
            : [],
        )
        .at(0)?.id
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    // Nor does one shut on any of them.
    const goes = states.find(openFor)!
    const id = openFor(goes)!
    const due = { ...goes, ajar: { [id]: goes.step - shutsAfter } }
    expect(stepDoorClosers(world, due, CONFIG).doors[id]).toBe(true)
  })

  it.each(["street", "manager-room"])("is also that to the %s", (room) => {
    const { id } = world.rooms.lobby.doors.find(({ to }) => to.room === room)!
    const start = morning({ ann: interiorEntrance }, {}, id)
    expect(isOpen(run(start, shutsAfter + 1), id)).toBe(false)
  })

  it("is that of a bathroom too", () => {
    const { id } = world.rooms[bathroom!].doors[0]
    expect(isOpen(run(morning({ ann: FAR }, {}, id), 200), id)).toBe(false)
  })

  it("can be opened again, and begins anew", () => {
    const shut = run(morning({ ann: FAR }), shutsAfter + 1)
    const open = run(moved(shut, hallwayEntrance), 1, { ann: PRESS })
    const pressed = run(open, 1)
    expect(isOpen(pressed)).toBe(true)
    const off = moved(pressed, FAR)
    expect(isOpen(run(off, shutsAfter))).toBe(true)
    expect(isOpen(run(off, shutsAfter + 1))).toBe(false)
  })

  it("can be saved while it is about to", () => {
    const state = run(morning({ ann: FAR }), shutsAfter / 2)
    expect(state.ajar).toHaveProperty([DOOR])
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  })
})

it("takes no door that is about to shut itself but is shut, or since later than now", () => {
  const state = run(morning({ ann: FAR }), 2)
  const read = (ajar: unknown) =>
    stateOf({ ...state, ajar } as GameState, world)
  expect(read({ [DOOR]: state.step })).not.toBeNull()
  const other = doorOf(world, "room-1")!.id
  for (const wrong of [{ [DOOR]: state.step + 1 }, { [other]: 1 }, { x: 1 }, 1])
    expect(read(wrong)).toBeNull()
})
