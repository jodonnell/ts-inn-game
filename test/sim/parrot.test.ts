import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { REPEATS } from "@/src/sim/parrot"
import { innWorld as world } from "@/src/sim/rooms"
import { lineSteps } from "@/src/sim/speech"
import type { GameState } from "@/src/sim/state"
import { spotOf } from "@/src/sim/upgradeSpots"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { passing } from "./passerBy"

/*
 * The parrot in the lobby, once the inn has bought it: see parrot.ts.
 */

const { markers } = world.rooms.lobby
const AT = middleOf(spotOf(world, "parrot")!.area)
const NEAR = markers.desk
const COMPLAINT = "machineIsEmpty" satisfies LineId
const door = world.rooms.lobby.doors.find(({ to }) => to.room === "hallway")!
const OUTSIDE = world.rooms.hallway.markers["lobby-door"]
const FAR = world.guestRooms["room-5"].guestDestination

/** A guest who stands in the lobby and says this, with these players about. */
const saying = (
  line: LineId | null,
  places: Readonly<Record<string, Place>> = { ann: FAR },
  change: Partial<GameState> = {},
): GameState => {
  const start = passing({ place: NEAR })
  const [guest] = start.guests
  const { step } = start
  return {
    ...{ ...start, innOwns: ["parrot"] },
    guests: [{ ...guest, ...(line && { says: { line, since: step + 1 } }) }],
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    ...change,
  }
}
const step = (state: GameState) => {
  const next = frozenTick(world, state)
  expect(stateOf(next, world)).toBe(next)
  return next
}
const run = (start: GameState, steps: number) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = step(state)
  return state
}
/** Nobody but Ann, who was out in the hallway a step ago, and is in the lobby now. */
const comingIn = (state: GameState) => {
  const out = { ...state, guests: [], players: [{ id: "ann", place: OUTSIDE }] }
  const keys = Object.fromEntries(
    Object.keys(state.keys).map((room) => [room, "rack" as const]),
  )
  const doors = { ...state.doors, [door.id]: true }
  let now: GameState = { ...out, keys, doors }
  while (roomAt(world, now.players[0].place) !== "lobby")
    now = frozenTick(world, now, {
      ann: {
        ...{ moveX: 1, moveY: 0, choice: null },
        ...{ interactPressed: false, interactHeld: false },
      },
    })
  return now
}
const heardAll = lineSteps(COMPLAINT, CONFIG)

describe("the parrot", () => {
  it("says to who comes in next what it has last heard complained of near it", () => {
    const heard = step(saying(COMPLAINT))
    expect(heard.parrot).toEqual({ heard: COMPLAINT })
    const met = comingIn(run(heard, heardAll))
    expect(met.parrot?.says).toEqual({ line: COMPLAINT, since: met.step })
    // Once, and then it is quiet until it hears another.
    const quiet = run(met, heardAll + 1)
    expect(quiet.parrot).toEqual({})
    expect(comingIn(quiet).parrot).toEqual({})
  })

  it("keeps only the last of them", () => {
    const first = step(saying(COMPLAINT))
    const other = "isMiserable" satisfies LineId
    const second = saying(other, { ann: FAR }, { parrot: first.parrot })
    expect(step(second).parrot).toEqual({ heard: other })
  })

  it("hears what is said to a player there too", () => {
    const start = saying(null)
    const [ann] = saying(null, { ann: NEAR }).players
    const talk = {
      ...{ guest: start.guests[0].id, line: "goodbyeUnhappy" as const },
      since: start.step + 1,
    }
    const leaves = { ...start.guests[0], plan: "leave" as const }
    const heard = frozenTick(world, {
      ...{ ...start, guests: [leaves], players: [{ ...ann, talk }] },
    })
    expect(heard.parrot).toEqual({ heard: "goodbyeUnhappy" })
  })

  it.each<[string, GameState]>([
    ["what is nice", saying("hums")],
    [
      "what is said elsewhere",
      {
        ...saying(COMPLAINT),
        guests: [{ ...saying(COMPLAINT).guests[0], place: OUTSIDE }],
      },
    ],
    ["anything before it is there", saying(COMPLAINT, {}, { innOwns: [] })],
  ])("doesn't repeat %s", (_, start) => {
    expect(
      step({ ...start, players: saying(null).players }).parrot?.heard,
    ).toBe(undefined)
  })

  it("says it to a guest who comes in as well", () => {
    const start = saying(null, { ann: FAR }, { parrot: { heard: COMPLAINT } })
    const comes = {
      ...{ ...start.guests[0], plan: "goOut" as const, place: OUTSIDE },
    }
    let state: GameState = { ...start, guests: [comes] }
    for (let i = 0; !state.parrot?.says; i += 1) {
      if (i > 200) throw new Error("It never said anything")
      state = step(state)
    }
    expect(state.parrot.says?.line).toBe(COMPLAINT)
    expect(roomAt(world, state.guests[0].place)).toBe("lobby")
  })

  it("can say all of it by itself, with no room or bill of a guest in it", () => {
    expect(REPEATS).toContain(COMPLAINT)
    expect(new Set(REPEATS).size).toBe(REPEATS.length)
    expect(REPEATS).not.toContain("complaint")
  })

  it("is saved with it", () => {
    const heard = step(saying(COMPLAINT))
    const met = comingIn(heard)
    for (const state of [heard, met])
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const read = (parrot: unknown) =>
      stateOf({ ...heard, parrot } as GameState, world)
    expect(read({})).not.toBeNull()
    expect(read({ heard: "hums" })).toBeNull()
    const since = heard.step + 1
    expect(read({ says: { line: COMPLAINT, since } })).toBeNull()
  })

  it("sits near the front desk", () => {
    expect(Math.hypot(AT.x - NEAR.x, AT.y - NEAR.y)).toBeLessThan(
      5 * CONFIG.unitsPerTile,
    )
  })
})
