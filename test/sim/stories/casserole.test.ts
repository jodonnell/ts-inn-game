import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { thingIdOf } from "@/src/sim/keepsakes"
import { innWorld as world } from "@/src/sim/rooms"
import { settle } from "@/src/sim/settle"
import type { GameState } from "@/src/sim/state"
import { middleOf } from "@/src/sim/world"
import { HOUR } from "../saturday"
import { answered, beatIn, playedFor, standingAt } from "./playing"
import { nextDay, staffBegun, staffTalkedTo } from "./staffPlaying"

const CASSEROLE = thingIdOf("casserole")
const past = [
  ["sally-1", "joanStays"],
  ["sally-2", "lylePaid"],
] as const
const start = staffBegun("sally-3", { past })
const given = answered(staffTalkedTo(start, "sally"), "takeIt")

const closet = Object.values(world.rooms).find(({ can }) => can)!
const shelf = middleOf(closet.furniture.find(({ kind }) => kind === "linens")!)
const inFrontOfShelf = { x: shelf.x, y: closet.markers.entrance.y }
const atBin = Object.values(world.rooms).flatMap(({ bin }) => bin ?? [])[0]

const tapAt = (state: GameState, place = inFrontOfShelf) => {
  const there = standingAt(state, place)
  const { tap } = interactionsOf(world, there, there.players[0], CONFIG)
  return { there, tap }
}
/** The state after the tap that is there, with the things put where it says. */
const tapped = (state: GameState, place = inFrontOfShelf): GameState => {
  const { there, tap } = tapAt(state, place)
  const did = [tap!] as never
  const stepped = [{ player: there.players[0], did, worked: null }]
  return {
    ...{ ...there, ...settle(world, there, stepped, CONFIG) },
    step: there.step + 1,
  }
}

describe("the casserole that Sally made too much of", () => {
  it("is handed to who listens to her, to put it with his tools", () => {
    expect(start.stories!.tells!.sally).toBe("sallyMadeTooMuch")
    const [{ id }] = given.players
    expect(given.keepsakes[CASSEROLE]).toEqual({ kind: "carried", by: id })
    expect(given.stories).not.toHaveProperty("tells.sally")
    expect(tapAt(given).tap).toEqual({ kind: "leaveForLyle", id: CASSEROLE })
    const put = tapped(given)
    expect(put.keepsakes).toEqual({})
    expect(beatIn(put, "sally-3")!.did).toEqual(["casserolePut"])
    for (const state of [start, given, put])
      expect(stateOf(state, world)).toBe(state)
  })

  it.each([
    ["sallyMadeIt", ["casserolePut", "foodFound", "lyleKnows"]],
    ["fromTheInn", ["casserolePut", "foodFound"]],
  ] as const)("has Lyle wonder who cooks here: %s", (choice, did) => {
    const asks = playedFor(tapped(given), 1)
    expect(asks.stories!.tells!.lyle).toBe("lyleHadFood")
    const told = playedFor(answered(staffTalkedTo(asks, "lyle"), choice), 1)
    expect(beatIn(told, "sally-3")).toMatchObject({ did })
    expect(told.stories).not.toHaveProperty("tells")
  })

  it("can be thrown out, and nothing is said of it", () => {
    const bin = { x: middleOf(atBin).x, y: atBin.y + atBin.height }
    const { tap } = tapAt(given, bin)
    expect(tap).toMatchObject({ kind: "binThing" })
    const out = playedFor(tapped(given, bin), 1)
    expect(beatIn(out, "sally-3")!.did).toEqual(["casseroleBinned"])
    expect(out.stories).not.toHaveProperty("tells")
  })

  it("is found by a mouse if it is forgotten, but not where there is a cat", () => {
    const mice = (state: GameState) =>
      Object.values(state.mice).filter((mouse) => typeof mouse === "object")
    const over = nextDay(given, 13 * HOUR)
    expect(over.keepsakes).toEqual({})
    expect(beatIn(over, "sally-3")).toMatchObject({ did: [], over: true })
    expect(mice(over).length).toBe(mice(given).length + 1)
    const guarded = nextDay({ ...given, innOwns: ["cat"] }, 13 * HOUR)
    expect(mice(guarded).length).toBe(mice(given).length)
  })

  it("is never made for nobody", () => {
    const over = nextDay(start, 13 * HOUR)
    expect(beatIn(over, "sally-3")).toMatchObject({ did: [], over: true })
    expect(over.stories).not.toHaveProperty("tells")
    expect(over.keepsakes).toEqual({})
  })
})
