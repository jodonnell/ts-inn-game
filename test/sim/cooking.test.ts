import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cookedOn, trayIdsOf, traysLeft } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { Course, GameState } from "@/src/sim/state"
import { by, inKitchen, KITCHEN, step } from "./breakfastTime"
import { PRESS } from "./states"

/*
 * Cooking breakfast in the kitchen: see cooking.ts.
 */

const COURSES = [
  { course: "toast", piece: "toaster" },
  { course: "eggs", piece: "cooker" },
] as const
const { recipes, breakfast } = CONFIG
const { trays: ALL } = breakfast
const takesOf = (course: Course) =>
  stepsIn(recipes[course].steps[0].takes, CONFIG)
const BURNS =
  takesOf("eggs") + stepsIn(recipes.eggs.steps[0].burnsAfter!, CONFIG)
/** Far longer than anything takes to burn */
const LONG = 10 * BURNS

const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(
    world,
    state,
    state.players.find((player) => player.id === id)!,
    CONFIG,
  ).tap
const press = (state: GameState, id = "ann") =>
  step(step(state, { [id]: PRESS }))
/** Somebody is by another piece of the kitchen now. */
const goTo = (
  state: GameState,
  piece: Parameters<typeof by>[0],
  id = "ann",
): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === id ? { ...each, place: by(piece) } : each,
  ),
})
/** So many steps later, with nobody doing anything. */
const later = (state: GameState, steps: number) => ({
  ...state,
  step: state.step + steps,
})
const trayOf = (id: string): GameState["trays"] => ({
  "breakfast-tray-1": { kind: "carried", by: id },
})

describe.each(COURSES)("cooking $course", ({ course, piece }) => {
  const start = inKitchen({ ann: by(piece) })
  const started = press(start)
  const how = (state: GameState) => cookedOn(state, course, CONFIG)

  it("is begun with empty hands, and goes on by itself until it is done", () => {
    expect(tapOf(start)).toEqual({ kind: "cook", course })
    expect(how(start)).toBeNull()
    expect(how(started)).toBe("raw")
    const { step: since } = started
    const at = (steps: number) => ({ ...started, step: since + steps })
    expect(how(at(takesOf(course) - 5))).toBe("raw")
    expect(how(at(takesOf(course) + 1))).toBe("good")
  })

  it("leaves nothing to do for empty hands while it is good", () => {
    const COOKING = ["cook", "liftPan", "plate"]
    // There may be something else in reach, such as a tray.
    for (const steps of [0, takesOf(course)])
      expect(COOKING).not.toContain(tapOf(later(started, steps))?.kind)
  })

  it("puts it on a tray that is in hand, but not raw", () => {
    const held = { ...started, trays: trayOf("ann") }
    expect(tapOf(held)?.kind).not.toBe("plate")
    for (const [steps, is] of [
      [takesOf(course), "good"],
      [LONG, course === "eggs" ? "burnt" : "good"],
    ] as const) {
      const ready = later(held, steps)
      expect(tapOf(ready)).toEqual({ kind: "plate", course })
      const plated = press(ready)
      expect(plated.trays["breakfast-tray-1"]).toMatchObject({ [course]: is })
      expect(how(plated)).toBeNull()
      // It has some already.
      const again = { ...plated, kitchen: ready.kitchen }
      expect(tapOf(again)?.kind).not.toBe("plate")
    }
  })

  it("is begun once if two press at once, and goes on one tray", () => {
    const both = inKitchen({ ann: by(piece), bob: by(piece) })
    const begun = step(both, { ann: PRESS, bob: PRESS })
    expect(how(begun)).toBe("raw")
    const trays: GameState["trays"] = {
      ...trayOf("ann"),
      "breakfast-tray-2": { kind: "carried", by: "bob" },
    }
    const ready = { ...later(begun, takesOf(course)), trays }
    const plated = step(step(ready), { ann: PRESS, bob: PRESS })
    const full = Object.values(plated.trays).filter((tray) => tray[course])
    expect(full).toHaveLength(1)
  })
})

/** What is done about burnt eggs is in pan.test.ts. */
describe("what has been on for long", () => {
  const longOn = (course: Course) =>
    later(
      press(inKitchen({ ann: by(course === "eggs" ? "cooker" : "toaster") })),
      LONG,
    )

  it("is burnt if it is eggs, which goes gradually up to then", () => {
    const { step: since } = longOn("eggs")
    expect(cookedOn(longOn("eggs"), "eggs", CONFIG)).toBe("burnt")
    const at = (steps: number) =>
      cookedOn(
        { step: since + steps, kitchen: { opensOn: 1, eggs: since } },
        "eggs",
        CONFIG,
      )
    expect([at(BURNS - 5), at(BURNS + 1)]).toEqual(["good", "burnt"])
  })

  it("is as good as ever if it is toast, which waits", () => {
    expect(cookedOn(longOn("toast"), "toast", CONFIG)).toBe("good")
  })
})

describe("the trays", () => {
  it("come off their shelf, as many as there are, and go back", () => {
    let state = inKitchen({ ann: by("trays") })
    for (let left = ALL; left > 0; left -= 1) {
      expect(traysLeft(state, CONFIG)).toBe(left)
      expect(tapOf(state)).toEqual({ kind: "takeTray" })
      state = press(state)
      const [id] = Object.entries(state.trays).find(
        ([, { kind }]) => kind === "carried",
      )!
      expect(tapOf(state)).toEqual({ kind: "returnTray" })
      const { x, y } = world.rooms[KITCHEN].markers.entrance
      const lying = { ...state.trays, [id]: { kind: "floor", x, y } as const }
      state = { ...state, trays: lying }
    }
    expect(traysLeft(state, CONFIG)).toBe(0)
    // It is only said.
    expect(tapOf(state)).toEqual({ kind: "noTrays" })
    expect(press(state)).toMatchObject({
      ...{ trays: state.trays, kitchen: state.kitchen },
    })
    const back = press({ ...state, trays: trayOf("ann") })
    expect(back.trays).toEqual({})
  })

  it("need both hands, as is said to who has a key in one", () => {
    const withKey = (state: GameState): GameState => ({
      ...state,
      keys: { ...state.keys, "room-1": { kind: "player", id: "ann" } },
    })
    const washed = { opensOn: 1, rack: 1 }
    const burnt = { opensOn: 1, eggs: 1 }
    for (const state of [
      withKey(inKitchen({ ann: by("trays") })),
      { ...withKey(inKitchen({ ann: by("rack") })), kitchen: washed },
      { ...withKey(inKitchen({ ann: by("cooker") })), kitchen: burnt },
    ]) {
      expect(tapOf(state)).toEqual({
        kind: "keyInHand",
        at: expect.any(String),
      })
      const after = press(state)
      expect(after.trays).toEqual({})
      expect(after.kitchen).toEqual(state.kitchen)
    }
  })

  it("are put down and picked up with all that is on them", () => {
    const { entrance } = world.rooms[KITCHEN].markers
    const tray = {
      ...({ toast: "good", eggs: "burnt", since: 1 } as const),
      ...({ kind: "carried", by: "ann" } as const),
    }
    const start: GameState = {
      ...inKitchen({ ann: { ...entrance, y: entrance.y + 1600 } }),
      trays: { "breakfast-tray-2": tray },
    }
    expect(tapOf(start)).toMatchObject({ kind: "putDown" })
    const down = press(start)
    expect(down.trays["breakfast-tray-2"]).toMatchObject({
      ...{ kind: "floor", toast: "good", eggs: "burnt" },
    })
    const { kind: _, by: __, ...on } = tray
    void [_, __]
    expect(press(down).trays["breakfast-tray-2"]).toEqual({
      ...{ ...on, kind: "carried", by: "ann" },
    })
  })

  it("are put down by who leaves for good", () => {
    const { entrance } = world.rooms[KITCHEN].markers
    const state = {
      ...inKitchen({ ann: entrance, bob: entrance }),
      trays: trayOf("ann"),
    }
    const left = step(state, { ann: { ...PRESS, away: "forGood" } })
    expect(left.trays["breakfast-tray-1"].kind).toBe("floor")
    const away = step(state, { ann: { ...PRESS, away: "briefly" } })
    expect(away.trays).toEqual(state.trays)
  })
})

describe("what is cooked in a state", () => {
  const cooking = goTo(press(inKitchen({ ann: by("toaster") })), "trays")
  const state = {
    ...cooking,
    trays: {
      "breakfast-tray-1": {
        kind: "carried",
        by: "ann",
        eggs: "good",
        since: 1,
      },
    } as const,
  }

  it("is saved and read back, and goes with who has it in hand", () => {
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.trays).toEqual(state.trays)
    expect(read.ok && read.state.kitchen).toEqual(state.kitchen)
    const two = { ...state, players: [...state.players, bobIn(state)] }
    expect(swapPlayers(two).trays["breakfast-tray-1"]).toMatchObject({
      by: "bob",
    })
  })

  it("is only what there can be", () => {
    const { kitchen } = state
    const wrong: unknown[] = [
      {
        trays: {
          ...state.trays,
          "breakfast-tray-0": state.trays["breakfast-tray-1"],
        },
      },
      {
        trays: {
          "breakfast-tray-1": {
            ...state.trays["breakfast-tray-1"],
            eggs: "raw",
          },
        },
      },
      { trays: { "breakfast-tray-1": { kind: "carried", by: "nobody" } } },
      { kitchen: { ...kitchen, toast: state.step + 1 } },
      { kitchen: null, innOwns: [] },
      { cups: { "cup-1": { kind: "carried", by: "ann" } } },
    ]
    for (const change of wrong)
      expect(stateOf({ ...state, ...(change as object) }, world)).toBeNull()
    expect(trayIdsOf(CONFIG)).toHaveLength(ALL)
  })
})

const bobIn = ({ players }: GameState) => ({ ...players[0], id: "bob" })
