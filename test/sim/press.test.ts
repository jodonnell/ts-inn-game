import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { createGame, type GameState } from "@/src/sim/state"
import {
  NO_SCENERY,
  box,
  type Fixture,
  type Place,
  type World,
} from "@/src/sim/world"
import { frozenTick } from "./frozen"

const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const hold = { ...NO_INPUT, interactHeld: true }
const tap = { ...NO_INPUT, interactPressed: true }
const up = NO_INPUT

const job = (id: string, x: number, y: number): Fixture => ({
  ...box(x, y, 2000, 2000),
  id,
  type: "bed",
  startsDone: false,
  workSteps: 50,
})

const inHall = (x: number, y: number): Place => ({ x, y })
/** The den is to the right of the hall, with a gap. A spot from its corner. */
const DEN_X = 100000
const inDen = (x: number, y: number): Place => ({ x: DEN_X + x, y })

/** A door and a bed side by side in the hall, and a bed inside the den. */
const room = {
  y: 0,
  width: 60000,
  height: 60000,
  walls: [],
  furniture: [],
  floors: [],
  windows: [],
  lamps: [],
  scenery: NO_SCENERY,
  litter: [],
  markers: {},
}
const world: World = {
  rooms: {
    hall: {
      ...room,
      x: 0,
      doors: [
        {
          ...box(20000, 20000, 2000, 2000),
          to: { room: "den", marker: "inside" },
        },
      ],
      fixtures: [job("cot", 26000, 20000)],
    },
    den: {
      ...room,
      x: DEN_X,
      markers: { inside: inDen(5000, 5000) },
      doors: [],
      fixtures: [job("crib", DEN_X + 7000, 4000)],
    },
  },
  playerStarts: [inHall(5000, 5000)],
  desk: inHall(5000, 5000),
  guestRooms: {},
}

const inside: Place = inDen(5000, 5000)
const atBoth = inHall(24000, 21000)
const atDoor = inHall(21000, 23000)
const atCot = inHall(26500, 23700)
const nowhere = inHall(50000, 50000)

const gameOf = (places: Record<string, Place>): GameState => ({
  ...createGame(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
})

const run = (state: GameState, steps: Inputs[], config = CONFIG) =>
  steps.reduce(
    (current, inputs) => frozenTick(world, current, inputs, config),
    state,
  )

/** Runs a step for each of ann's inputs. */
const ann = (
  place: Place,
  inputs: Inputs[string][],
  config = CONFIG,
): GameState =>
  run(
    gameOf({ ann: place }),
    inputs.map((input) => ({ ann: input })),
    config,
  )

const held = (steps: number) => Array.from({ length: steps }, () => hold)
const placeOf = (state: GameState, id = "ann") =>
  state.players.find((player) => player.id === id)?.place
const workOf = (state: GameState, id = "cot") => state.fixtures[id].work

describe("E where it could both tap and clean", () => {
  // A quarter of a second is 5 steps.
  it.each([0, 1, 4])(
    "taps when let go, after %i more steps of holding",
    (steps) => {
      const waiting = ann(atBoth, [press, ...held(steps)])
      expect(placeOf(waiting)).toEqual(atBoth)
      expect(workOf(waiting)).toBe(0)
      const next = run(waiting, [{ ann: up }])
      expect(next.players).toStrictEqual([{ id: "ann", place: inside }])
      expect(workOf(next)).toBe(0)
    },
  )

  it("cleans once held for a quarter of a second, and can't tap then", () => {
    const cleaning = ann(atBoth, [press, ...held(5)])
    expect(workOf(cleaning)).toBe(1)
    const more = run(cleaning, [{ ann: hold }])
    expect(workOf(more)).toBe(2)
    const next = run(more, [{ ann: up }])
    expect(next.players).toStrictEqual([{ id: "ann", place: atBoth }])
    expect(workOf(next)).toBe(1)
  })

  it("taps at once when let go within the step", () => {
    expect(placeOf(ann(atBoth, [tap]))).toEqual(inside)
  })

  it("waits as long as the config says", () => {
    const config = { ...CONFIG, tapSteps: 2 }
    expect(workOf(ann(atBoth, [press, hold], config))).toBe(0)
    expect(workOf(ann(atBoth, [press, hold, hold], config))).toBe(1)
  })

  it("waits on while an input is late, neither cleaning nor letting go", () => {
    const late = { ...hold, isLate: true } as const
    const waiting = ann(atBoth, [press, hold, ...held(20).map(() => late)])
    expect(placeOf(waiting)).toEqual(atBoth)
    expect(workOf(waiting)).toBe(0)
    expect(placeOf(run(waiting, [{ ann: up }]))).toEqual(inside)
    expect(workOf(run(waiting, [{ ann: hold }]))).toBe(0)
    expect(
      workOf(
        run(
          waiting,
          held(4).map(() => ({ ann: hold })),
        ),
      ),
    ).toBe(1)
  })

  it("goes on cleaning while an input is late", () => {
    const late = { ...hold, isLate: true } as const
    expect(workOf(ann(atBoth, [press, ...held(5), late, late]))).toBe(3)
  })

  it("waits for each player alone, in different rooms", () => {
    const start = gameOf({ ann: atBoth, bob: inside })
    const both = { ann: press, bob: press }
    const next = run(start, [both, { ann: up, bob: hold }])
    expect(placeOf(next)).toEqual(inside)
    expect(workOf(next, "crib")).toBe(2)
    const later = run(start, [{ bob: press }, both, { ann: hold, bob: up }])
    expect(placeOf(later)).toEqual(atBoth)
    expect(workOf(later, "crib")).toBe(1)
  })
})

describe("E where only one is possible", () => {
  it("opens the door at once, and then does nothing until pressed again", () => {
    const arrived = ann(atDoor, [press])
    expect(arrived.players).toStrictEqual([{ id: "ann", place: inside }])
    const holding = run(
      arrived,
      held(10).map((input) => ({ ann: input })),
    )
    expect(workOf(holding, "crib")).toBe(0)
    expect(workOf(run(holding, [{ ann: press }]), "crib")).toBe(1)
  })

  it("cleans at once, and that press never taps", () => {
    const cleaning = ann(atCot, [press])
    expect(workOf(cleaning)).toBe(1)
    const left = { ...hold, moveX: -1 } as const
    // Off to where the door is in reach.
    const walked = run(cleaning, [{ ann: left }, { ann: left }, { ann: left }])
    expect(placeOf(run(walked, [{ ann: tap }]))).toEqual(inside)
    expect(placeOf(run(walked, [{ ann: up }]))).toEqual(inHall(24700, 23700))
  })

  it("never taps after being pressed where there was nothing", () => {
    const right = { ...press, moveX: 1 } as const
    const start = inHall(16000, 21000)
    const next = ann(start, [
      right,
      { ...hold, moveX: 1 },
      { ...hold, moveX: 1 },
    ])
    expect(placeOf(next)).toEqual(inHall(17800, 21000))
    expect(placeOf(run(next, [{ ann: up }]))).toEqual(inHall(17800, 21000))
    expect(placeOf(ann(nowhere, [press, up]))).toEqual(nowhere)
  })
})

describe("what changes while E waits", () => {
  const left = { ...hold, moveX: -1 } as const

  it("taps from where the player stands when letting go", () => {
    // The bed is out of reach below 22800.
    const walked = ann(atBoth, [press, left, left, left])
    expect(placeOf(walked)).toEqual(inHall(22200, 21000))
    expect(placeOf(run(walked, [{ ann: up }]))).toEqual(inside)
  })

  it("does nothing when the door is out of reach by then", () => {
    const edge = inHall(24000, 24400)
    const down = { ...up, moveY: 1 } as const
    const next = ann(edge, [press, down])
    expect(next.players).toStrictEqual([
      { id: "ann", place: inHall(24000, 25000) },
    ])
  })

  it("still counts from when E went down, with the bed out of reach", () => {
    const next = ann(atBoth, [press, left, left, left, hold, hold])
    expect(placeOf(run(next, [{ ann: up }]))).toEqual(inHall(22200, 21000))
  })

  it("carries on when a friend finishes the job", () => {
    const start = gameOf({ ann: atBoth, bob: atCot })
    const nearlyDone = {
      ...start,
      fixtures: { ...start.fixtures, cot: { done: false, work: 49 } },
    }
    const waiting = run(nearlyDone, [{ ann: press, bob: press }])
    expect(waiting.fixtures.cot).toEqual({ done: true, work: 0 })
    expect(placeOf(waiting)).toEqual(atBoth)
    expect(placeOf(run(waiting, [{ ann: up }]))).toEqual(inside)
    const past = run(
      waiting,
      [...held(5), up].map((input) => ({ ann: input })),
    )
    expect(placeOf(past)).toEqual(atBoth)
  })

  it.each<[string, unknown]>([
    ["lost", {}],
    ["malformed", { ann: { ...hold, moveX: 7 } }],
  ])("counts %s input as letting go, which needs a new press", (_, inputs) => {
    const waiting = ann(atBoth, [press, hold])
    const next = run(waiting, [inputs as Inputs])
    expect(next.players).toStrictEqual([{ id: "ann", place: inside }])
    expect(workOf(run(next, [{ ann: hold }]), "crib")).toBe(0)
    const cleaning = ann(atCot, [press, hold])
    const stopped = run(cleaning, [inputs as Inputs, { ann: hold }])
    expect(workOf(stopped)).toBe(0)
  })

  it("starts over when E is let go and pressed again within a step", () => {
    const again = ann(atBoth, [press, ...held(4), press, ...held(4)])
    expect(workOf(again)).toBe(0)
    expect(placeOf(again)).toEqual(atBoth)
    expect(workOf(run(again, [{ ann: hold }]))).toBe(1)
    expect(placeOf(run(again, [{ ann: up }]))).toEqual(inside)
  })
})
