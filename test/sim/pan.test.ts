import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cookedOn, PAN, trayOf, traysLeft, vesselOf } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { kindOf } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { by, inKitchen, KITCHEN, step } from "./breakfastTime"
import { playerOf, PRESS } from "./states"

/*
 * Eggs that have burnt, and their pan: it is carried to the trash can with them, and back.
 * See cooking.ts.
 */

const [{ takes, burnsAfter }] = CONFIG.recipes.eggs.steps
const BURNT = stepsIn(takes + burnsAfter!, CONFIG) + 1

const canDo = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG)
const press = (state: GameState, id = "ann") =>
  step(step(state, { [id]: PRESS }))
type Piece = Parameters<typeof by>[0]
const goTo = (state: GameState, piece: Piece, id = "ann"): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === id ? { ...each, place: by(piece) } : each,
  ),
})
const burntAt = (players: Parameters<typeof inKitchen>[0]): GameState => {
  const state = inKitchen(players)
  return { ...state, kitchen: { opensOn: 1, eggs: state.step - BURNT } }
}
const inHand = { kind: "carried", by: "ann" } as const

const burnt = burntAt({ ann: by("cooker") })
const lifted = press(burnt)
const emptied = press(goTo(lifted, "trash"))

describe("the pan with burnt eggs in it", () => {
  it("is picked up with empty hands, and they are in it", () => {
    expect(canDo(burnt).tap).toEqual({ kind: "liftPan" })
    expect(vesselOf(lifted, "ann")?.[1]).toMatchObject({ eggs: "burnt" })
    expect(cookedOn(lifted, "eggs", CONFIG)).toBeNull()
    expect(kindOf(world, lifted, PAN)).toBe("panOfEggs")
  })

  it("is no tray, and takes none of them", () => {
    expect(trayOf(lifted, "ann")).toBeUndefined()
    expect(traysLeft(lifted, CONFIG)).toBe(CONFIG.breakfast.trays)
    expect(canDo(goTo(lifted, "trays")).tap?.kind).not.toBe("returnTray")
    expect(canDo(goTo(lifted, "sink")).tap?.kind).not.toBe("toWash")
  })

  it("takes both hands, also the one for a key", () => {
    const withKey = {
      ...burnt,
      keys: { ...burnt.keys, "room-1": { kind: "player", id: "ann" } },
    } as const
    expect(canDo(withKey).tap?.kind).not.toBe("liftPan")
    expect(press(withKey).trays).toEqual({})
    expect(canDo(goTo(lifted, "trash")).hold).toBeNull()
  })

  it("is emptied at the trash can, and goes back on the cooker", () => {
    expect(canDo(goTo(lifted, "trash")).tap).toEqual({ kind: "tipPan" })
    expect(emptied.trays[PAN]).toEqual(inHand)
    expect(kindOf(world, emptied, PAN)).toBe("pan")
    const back = goTo(emptied, "cooker")
    expect(canDo(back).tap).toEqual({ kind: "returnPan" })
    const there = press(back)
    expect(there.trays).toEqual({})
    expect(canDo(there).tap).toEqual({ kind: "cook", course: "eggs" })
  })

  it("isn't put back with them in it, nor down there by mistake", () => {
    expect(canDo(lifted).tap).toEqual({ kind: "panFull" })
    expect(press(lifted).trays).toEqual(lifted.trays)
  })

  it("leaves no eggs to be made for as long as it is away", () => {
    const { entrance } = world.rooms[KITCHEN].markers
    const lying: GameState = {
      ...goTo(emptied, "cooker"),
      trays: { [PAN]: { kind: "floor", ...entrance } },
    }
    expect(canDo(lying).tap).toEqual({ kind: "noPan" })
    expect(press(lying).kitchen?.eggs).toBeUndefined()
  })

  it("shows where it goes: to the trash can, and then to the cooker", () => {
    const goalsOf = (state: GameState) =>
      whereItGoes(world, state, playerOf(state), CONFIG).goals
    expect(goalsOf(lifted)).toEqual([{ kind: "trash", id: KITCHEN }])
    expect(goalsOf(emptied)).toEqual([{ kind: "cooker", id: KITCHEN }])
  })

  it("is put down and picked up like anything else, by whoever comes", () => {
    const { x, y } = world.rooms[KITCHEN].markers.entrance
    // Clear of the door
    const place = { x, y: y + CONFIG.unitsPerTile / 2 }
    const there = {
      ...lifted,
      players: [{ ...lifted.players[0], place }],
    }
    const down = press(there)
    expect(down.trays[PAN]).toMatchObject({ kind: "floor", eggs: "burnt" })
    expect(canDo(down).tap).toEqual({ kind: "pickUp", id: PAN })
    expect(press(down).trays[PAN]).toMatchObject(inHand)
  })

  it("isn't lost with who has it in hand", () => {
    const both = { ...burntAt({ ann: by("cooker"), bob: by("trays") }) }
    const held = press(both)
    const left = step(held, { ann: { ...PRESS, away: "forGood" } })
    expect(left.trays[PAN]).toMatchObject({ kind: "floor", eggs: "burnt" })
    const away = step(held, { ann: { ...PRESS, away: "briefly" } })
    expect(away.trays).toEqual(held.trays)
  })

  it("is taken by one of two who press at once", () => {
    const both = burntAt({ ann: by("cooker"), bob: by("cooker") })
    const after = step(both, { ann: PRESS, bob: PRESS })
    expect(Object.keys(after.trays)).toEqual([PAN])
    expect(after.kitchen?.eggs).toBeUndefined()
    // Or one takes them on a tray, and the pan stays
    const withTray: GameState = {
      ...both,
      trays: { "breakfast-tray-1": inHand },
    }
    const plated = step(withTray, { ann: PRESS, bob: PRESS })
    expect(Object.keys(plated.trays)).toEqual(["breakfast-tray-1"])
    expect(plated.trays["breakfast-tray-1"].eggs).toBe("burnt")
  })

  it("is saved, and goes with who has it", () => {
    for (const state of [lifted, emptied]) {
      const read = readSave(writeSave(state))
      expect(read.ok && read.state.trays).toEqual(state.trays)
    }
    const two = {
      ...lifted,
      players: [...lifted.players, { ...lifted.players[0], id: "bob" }],
    }
    expect(swapPlayers(two).trays[PAN]).toMatchObject({ by: "bob" })
  })

  it("is only as it can be", () => {
    const pan = lifted.trays[PAN]
    const wrong: Partial<GameState>[] = [
      { trays: { [PAN]: { ...pan, eggs: "good" } } },
      { trays: { [PAN]: { ...pan, toast: "good" } } },
      { trays: { [PAN]: { ...inHand, used: true } } },
      // There is only one.
      { kitchen: { ...lifted.kitchen!, eggs: 1 } },
    ]
    for (const change of wrong)
      expect(stateOf({ ...lifted, ...change }, world)).toBeNull()
  })
})
