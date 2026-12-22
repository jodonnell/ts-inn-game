import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { BY_GUEST, gameWith } from "../ui/inn"
import { frozenTick } from "./frozen"

const { playerSpeed, running } = CONFIG

const east: PlayerInput = { ...NO_INPUT, moveX: 1 }
const west: PlayerInput = { ...NO_INPUT, moveX: -1 }
const runEast: PlayerInput = { ...east, runs: true }
const runWest: PlayerInput = { ...west, runs: true }

const base = createGame(innWorld, { seed: 1, players: ["ann"] })
/** The middle of the hallway, with room to run a step or two either way. */
const start = innWorld.rooms.hallway.markers["room-2-door"]
/** Ann there, with nobody else, and no report to stop her. */
const gameOf = (ann: Partial<Player> = {}): GameState => ({
  ...base,
  players: [{ id: "ann", place: start, ...ann }],
  guests: [],
  report: null,
})
const annIn = ({ players }: GameState) => players[0]

const step = (state: GameState, input: PlayerInput) =>
  frozenTick(innWorld, state, { ann: input })
const steps = (state: GameState, count: number, input: PlayerInput) => {
  let next = state
  for (let i = 0; i < count; i += 1) next = step(next, input)
  return next
}
/** Runs to and fro, so that no wall is ever reached. */
const run = (state: GameState, count: number) => {
  let next = state
  for (let i = 0; i < count; i += 1) {
    next = step(next, i % 2 === 0 ? runEast : runWest)
  }
  return next
}
/** Out of breath, just now. */
const spent = () => run(gameOf(), running.steps)

describe("running", () => {
  it("is faster than walking", () => {
    expect(running.speed).toBeGreaterThan(playerSpeed)
    const ran = step(gameOf(), runEast)
    expect(annIn(ran).place.x - start.x).toBe(running.speed)
    const walked = step(gameOf(), east)
    expect(annIn(walked).place.x - start.x).toBe(playerSpeed)
  })

  it("tires nobody who only stands or pushes against a wall", () => {
    const still = step(gameOf(), { ...NO_INPUT, runs: true })
    expect(annIn(still)).toEqual(annIn(gameOf()))
    const north: PlayerInput = { ...NO_INPUT, moveY: -1 }
    const atWall = steps(gameOf(), 40, north)
    const pushing = steps(atWall, 40, { ...north, runs: true })
    expect(annIn(pushing)).toEqual(annIn(atWall))
  })

  it("goes on until one is out of breath, and not a step longer", () => {
    expect(annIn(run(gameOf(), running.steps - 1)).puffs).toBeUndefined()
    expect(annIn(spent()).puffs).toBe(running.puffSteps)
  })
})

describe("someone out of breath", () => {
  it("can't walk or run until they have caught it", () => {
    const before = spent()
    const puffing = steps(before, running.puffSteps, runEast)
    expect(annIn(puffing).place).toEqual(annIn(before).place)
    expect(annIn(puffing).puffs).toBeUndefined()
    const after = step(puffing, runEast)
    expect(annIn(after).place.x - annIn(before).place.x).toBe(running.speed)
  })

  it("has some of their stamina back then, but not all", () => {
    const puffed = steps(spent(), running.puffSteps, NO_INPUT)
    const { tired = 0 } = annIn(puffed)
    expect(tired).toBeGreaterThan(0)
    expect(tired).toBeLessThan(running.steps)
    const again = run(puffed, running.steps - tired)
    expect(annIn(again).puffs).toBe(running.puffSteps)
  })

  it("can still talk to a guest", () => {
    const state = gameWith({ ann: { place: BY_GUEST, puffs: 10, tired: 10 } })
    const next = step(state, {
      ...NO_INPUT,
      interactPressed: true,
      interactHeld: true,
    })
    expect(annIn(next).talk).toBeDefined()
  })
})

describe("getting one's breath back", () => {
  it.each([
    ["standing", NO_INPUT, NO_INPUT],
    ["walking", east, west],
  ])("comes with %s, until nothing is left of it", (_, there, back) => {
    let state = run(gameOf(), 10)
    for (let i = 0; i < 10; i += 1) state = step(state, i % 2 ? back : there)
    expect(annIn(state)).toEqual({ id: "ann", place: annIn(state).place })
  })

  it("goes on with the report open", () => {
    const next = step(gameOf({ reads: 0, tired: 5, puffs: 3 }), NO_INPUT)
    expect(annIn(next)).toMatchObject({ tired: 4, puffs: 2 })
  })
})

describe("a state from outside", () => {
  const isTaken = (ann: Partial<Player>) =>
    stateOf(JSON.parse(JSON.stringify(gameOf(ann))), innWorld) !== null

  it("can have somebody tired or out of breath", () => {
    expect(isTaken({ tired: 1 })).toBe(true)
    expect(isTaken({ tired: running.steps, puffs: running.puffSteps })).toBe(
      true,
    )
  })

  it("can't have them more so than anyone gets", () => {
    for (const wrong of [0, -1, 1.5]) {
      expect(isTaken({ tired: wrong })).toBe(false)
      expect(isTaken({ puffs: wrong })).toBe(false)
    }
    expect(isTaken({ tired: running.steps + 1 })).toBe(false)
    expect(isTaken({ puffs: running.puffSteps + 1 })).toBe(false)
  })
})
