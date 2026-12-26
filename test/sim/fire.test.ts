import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isFireLow } from "@/src/sim/fire"
import { type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, HOUR, minutesOf } from "./saturday"
import { dusted } from "../dusted"
import { HOLD, PRESS } from "./states"

const { lasts, workSteps } = CONFIG.fire
const NOW = 12 * HOUR
const stove = world.rooms.lobby.furniture.find(({ kind }) => kind === "stove")!
/** Right in front of the stove. */
const BY_STOVE: Place = {
  x: stove.x + stove.width / 2 + 1,
  y: stove.y + stove.height + CONFIG.playerHalfSize + 1,
}
/** Nobody but players is there, and the fire was last seen to so long ago. */
const inn = (ago: number, ids: readonly string[] = ["ann"]): GameState => {
  const game = createGame(world, { seed: 1, players: ids })
  return at(
    {
      ...{ ...game, mud: [], guests: [], ...dusted(world) },
      phone: { ...game.phone, day: 0 },
      players: ids.map((id) => ({ id, place: BY_STOVE })),
      fire: { fed: NOW - ago, work: 0 },
      keys: Object.fromEntries(
        Object.keys(game.keys).map((room) => [room, "rack" as const]),
      ),
    },
    NOW,
  )
}
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const holdOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).hold
/** Holds E for as long as the fire is low, and says how many steps that took. */
const feed = (start: GameState, ids: readonly string[]) => {
  const inputs = (input: PlayerInput) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  let state = step(start, inputs(PRESS))
  let steps = 1
  for (; isFireLow(state, CONFIG); steps += 1) {
    if (steps > 60 * CONFIG.stepsPerSecond) throw new Error("It never ends")
    state = step(state, inputs(HOLD))
  }
  return { state, steps }
}

describe("the fire in the lobby", () => {
  it("burns down some time after it was seen to, and wants wood then", () => {
    let state = inn(lasts - 1)
    expect(isFireLow(state, CONFIG)).toBe(false)
    expect(holdOf(state)).toBeNull()
    for (let i = 0; i < stepsIn(2, CONFIG); i += 1) state = step(state)
    expect(isFireLow(state, CONFIG)).toBe(true)
    expect(holdOf(state)?.type).toBe("fire")
  })

  it("lasts for four to five hours of the clock, but not on a freezing evening", () => {
    expect(lasts).toBeGreaterThanOrEqual(4 * HOUR)
    expect(lasts).toBeLessThanOrEqual(5 * HOUR)
    expect(CONFIG.troubles.cold.fireLasts).toBeLessThan(lasts)
  })

  it("burns well again once somebody has held E for long enough", () => {
    const { state, steps } = feed(inn(lasts), ["ann"])
    expect(steps).toBe(workSteps)
    expect(state.fire).toEqual({ fed: Math.floor(minutesOf(state)), work: 0 })
    expect(holdOf(state)).toBeNull()
  })

  it("takes two half as long", () => {
    const { steps } = feed(inn(lasts, ["ann", "bob"]), ["ann", "bob"])
    expect(steps).toBe(Math.ceil(workSteps / 2))
  })

  it("loses the work on it bit by bit once it is left", () => {
    let state = step(inn(lasts), { ann: PRESS })
    for (let i = 0; i < 4; i += 1) state = step(state, { ann: HOLD })
    expect(state.fire.work).toBe(5)
    expect(step(state).fire.work).toBe(4)
  })

  it("can wait for as long as it takes", () => {
    const state = inn(3 * lasts)
    const later = step(state)
    expect(later.fire).toBe(state.fire)
    expect(isFireLow(later, CONFIG)).toBe(true)
  })

  it("is kept in a save as it is", () => {
    const state = step(inn(lasts), { ann: PRESS })
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.fire).toEqual(state.fire)
  })

  it("is not for who can reach a key's hook, who gets the key at once", () => {
    const { x, y, width, height } = world.rooms.lobby
    const start = inn(lasts)
    const tile = CONFIG.unitsPerTile
    const places = Array.from({ length: (width / tile) * 4 }, (_, i) =>
      Array.from({ length: (height / tile) * 4 }, (__, j) => ({
        x: x + (i * tile) / 4,
        y: y + (j * tile) / 4,
      })),
    ).flat()
    const taps = places.map((place) =>
      interactionsOf(world, start, { id: "ann", place }, CONFIG),
    )
    const atHooks = taps.filter(({ tap }) => tap?.kind === "takeKey")
    expect(atHooks.length).toBeGreaterThan(0)
    for (const { hold } of atHooks) expect(hold).toBeNull()
    expect(taps.some(({ hold }) => hold?.type === "fire")).toBe(true)
  })
})
