import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { createGame, type GameState } from "@/src/sim/state"
import { box, type Fixture, type Place, type World } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { NO_SCENERY } from "@/src/sim/buildWorld"
import { HOLD, PRESS, TAP } from "./states"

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
          id: "den/hall",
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
  seats: [],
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

const held = (steps: number) => Array.from({ length: steps }, () => HOLD)
const placeOf = (state: GameState, id = "ann") =>
  state.players.find((player) => player.id === id)?.place
const workOf = (state: GameState, id = "cot") => state.fixtures[id].work
/** Whether the door from the hall is open: a tap on it opens it. */
const isOpen = (state: GameState) => state.doors["den/hall"]

describe("E at an open door that is far off", () => {
  /** Out of ordinary reach of the door and of the cot, on the way to it. */
  const start = inHall(24000, 26300)
  const open = (state: GameState) => ({
    ...state,
    doors: { ...state.doors, "den/hall": true },
  })

  it("closes it, and held on works on what comes in reach", () => {
    const right = { ...HOLD, moveX: 1 as const, moveY: -1 as const }
    const next = run(open(gameOf({ ann: start })), [{ ann: PRESS }])
    expect(isOpen(next)).toBe(false)
    expect(workOf(next)).toBe(0)
    const there = run(next, Array(5).fill({ ann: right }))
    expect(workOf(there)).toBeGreaterThan(0)
    expect(isOpen(there)).toBe(false)
  })

  it("closes it once, however long it is held", () => {
    const next = run(open(gameOf({ ann: start })), [{ ann: PRESS }])
    const again = run(
      open(next),
      [...held(9), up].map((ann) => ({ ann })),
    )
    expect(isOpen(again)).toBe(true)
  })
})

describe("E where it could both tap and clean", () => {
  // A quarter of a second is 5 steps.
  it.each([0, 1, 4])(
    "taps when let go, after %i more steps of holding",
    (steps) => {
      const waiting = ann(atBoth, [PRESS, ...held(steps)])
      expect(placeOf(waiting)).toEqual(atBoth)
      expect(isOpen(waiting)).toBe(false)
      expect(workOf(waiting)).toBe(0)
      const next = run(waiting, [{ ann: up }])
      expect(next.players).toStrictEqual([{ id: "ann", place: atBoth }])
      expect(isOpen(next)).toBe(true)
      expect(workOf(next)).toBe(0)
    },
  )

  it("cleans once held for a quarter of a second, and can't tap then", () => {
    const cleaning = ann(atBoth, [PRESS, ...held(5)])
    expect(workOf(cleaning)).toBe(1)
    const more = run(cleaning, [{ ann: HOLD }])
    expect(workOf(more)).toBe(2)
    const next = run(more, [{ ann: up }])
    expect(next.players).toStrictEqual([{ id: "ann", place: atBoth }])
    expect(isOpen(next)).toBe(false)
    expect(workOf(next)).toBe(1)
  })

  it("taps at once when let go within the step", () => {
    expect(isOpen(ann(atBoth, [TAP]))).toBe(true)
  })

  it("waits as long as the config says", () => {
    const config = { ...CONFIG, tapSteps: 2 }
    expect(workOf(ann(atBoth, [PRESS, HOLD], config))).toBe(0)
    expect(workOf(ann(atBoth, [PRESS, HOLD, HOLD], config))).toBe(1)
  })

  it("waits on while an input is late, neither cleaning nor letting go", () => {
    const late = { ...HOLD, isLate: true } as const
    const waiting = ann(atBoth, [PRESS, HOLD, ...held(20).map(() => late)])
    expect(placeOf(waiting)).toEqual(atBoth)
    expect(isOpen(waiting)).toBe(false)
    expect(workOf(waiting)).toBe(0)
    expect(isOpen(run(waiting, [{ ann: up }]))).toBe(true)
    expect(workOf(run(waiting, [{ ann: HOLD }]))).toBe(0)
    expect(
      workOf(
        run(
          waiting,
          held(4).map(() => ({ ann: HOLD })),
        ),
      ),
    ).toBe(1)
  })

  it("goes on cleaning while an input is late", () => {
    const late = { ...HOLD, isLate: true } as const
    expect(workOf(ann(atBoth, [PRESS, ...held(5), late, late]))).toBe(3)
  })

  it("waits for each player alone, in different rooms", () => {
    const start = gameOf({ ann: atBoth, bob: inside })
    const both = { ann: PRESS, bob: PRESS }
    const next = run(start, [both, { ann: up, bob: HOLD }])
    expect(isOpen(next)).toBe(true)
    expect(workOf(next, "crib")).toBe(2)
    const later = run(start, [{ bob: PRESS }, both, { ann: HOLD, bob: up }])
    expect(placeOf(later)).toEqual(atBoth)
    expect(isOpen(later)).toBe(false)
    expect(workOf(later, "crib")).toBe(1)
  })
})

describe("E where only one is possible", () => {
  it("opens the door at once, and then does nothing until pressed again", () => {
    const opened = ann(atDoor, [PRESS])
    expect(opened.players).toStrictEqual([{ id: "ann", place: atDoor }])
    expect(isOpen(opened)).toBe(true)
    const holding = run(
      opened,
      held(10).map((input) => ({ ann: input })),
    )
    expect(isOpen(holding)).toBe(true)
    expect(isOpen(run(holding, [{ ann: PRESS }]))).toBe(false)
  })

  it("cleans at once, and that press never taps", () => {
    const cleaning = ann(atCot, [PRESS])
    expect(workOf(cleaning)).toBe(1)
    const left = { ...HOLD, moveX: -1 } as const
    // Off to where the door is in reach.
    const walked = run(cleaning, [{ ann: left }, { ann: left }, { ann: left }])
    expect(isOpen(run(walked, [{ ann: TAP }]))).toBe(true)
    const stayed = run(walked, [{ ann: up }])
    expect(placeOf(stayed)).toEqual(inHall(24700, 23700))
    expect(isOpen(stayed)).toBe(false)
  })

  it("never taps after being pressed where there was nothing", () => {
    const right = { ...PRESS, moveX: 1 } as const
    const start = inHall(16000, 21000)
    const next = ann(start, [
      right,
      { ...HOLD, moveX: 1 },
      { ...HOLD, moveX: 1 },
    ])
    expect(placeOf(next)).toEqual(inHall(17800, 21000))
    expect(placeOf(run(next, [{ ann: up }]))).toEqual(inHall(17800, 21000))
    expect(placeOf(ann(nowhere, [PRESS, up]))).toEqual(nowhere)
  })
})

describe("what changes while E waits", () => {
  const left = { ...HOLD, moveX: -1 } as const

  it("taps from where the player stands when letting go", () => {
    // The bed is out of reach below 22800.
    const walked = ann(atBoth, [PRESS, left, left, left])
    expect(placeOf(walked)).toEqual(inHall(22200, 21000))
    expect(isOpen(run(walked, [{ ann: up }]))).toBe(true)
  })

  it("does nothing when the door is out of reach by then", () => {
    const edge = inHall(24000, 24400)
    const down = { ...up, moveY: 1 } as const
    const next = ann(edge, [PRESS, down])
    expect(next.players).toStrictEqual([
      { id: "ann", place: inHall(24000, 25000) },
    ])
    expect(isOpen(next)).toBe(false)
  })

  it("still counts from when E went down, with the bed out of reach", () => {
    const next = ann(atBoth, [PRESS, left, left, left, HOLD, HOLD])
    const after = run(next, [{ ann: up }])
    expect(placeOf(after)).toEqual(inHall(22200, 21000))
    expect(isOpen(after)).toBe(false)
  })

  it("carries on when a friend finishes the job", () => {
    const start = gameOf({ ann: atBoth, bob: atCot })
    const nearlyDone = {
      ...start,
      fixtures: { ...start.fixtures, cot: { done: false, work: 49 } },
    }
    const waiting = run(nearlyDone, [{ ann: PRESS, bob: PRESS }])
    expect(waiting.fixtures.cot).toEqual({ done: true, work: 0 })
    expect(placeOf(waiting)).toEqual(atBoth)
    expect(isOpen(run(waiting, [{ ann: up }]))).toBe(true)
    const past = run(
      waiting,
      [...held(5), up].map((input) => ({ ann: input })),
    )
    expect(placeOf(past)).toEqual(atBoth)
    expect(isOpen(past)).toBe(false)
  })

  it.each<[string, unknown]>([
    ["lost", {}],
    ["malformed", { ann: { ...HOLD, moveX: 7 } }],
  ])("counts %s input as letting go, which needs a new press", (_, inputs) => {
    const waiting = ann(atBoth, [PRESS, HOLD])
    const next = run(waiting, [inputs as Inputs])
    expect(next.players).toStrictEqual([{ id: "ann", place: atBoth }])
    expect(isOpen(next)).toBe(true)
    expect(workOf(run(next, [{ ann: HOLD }]))).toBe(0)
    const cleaning = ann(atCot, [PRESS, HOLD])
    const stopped = run(cleaning, [inputs as Inputs, { ann: HOLD }])
    expect(workOf(stopped)).toBe(0)
  })

  it("starts over when E is let go and pressed again within a step", () => {
    const again = ann(atBoth, [PRESS, ...held(4), PRESS, ...held(4)])
    expect(workOf(again)).toBe(0)
    expect(placeOf(again)).toEqual(atBoth)
    expect(isOpen(again)).toBe(false)
    expect(workOf(run(again, [{ ann: HOLD }]))).toBe(1)
    expect(isOpen(run(again, [{ ann: up }]))).toBe(true)
  })
})
