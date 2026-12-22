import { describe, expect, it } from "vitest"
import { CONFIG, type Config } from "@/src/sim/config"
import { clockAt, playStepAt } from "@/src/sim/clock"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld } from "@/src/sim/rooms"
import {
  SCENE_PARTS,
  sceneAt,
  sceneRings,
  sceneStrikes,
  sceneTexts,
} from "@/src/sim/scene"
import { createGame, type GameState } from "@/src/sim/state"
import { frozenTick } from "./frozen"

const start = createGame(innWorld, {
  ...{ seed: 7, players: ["ann", "bob"], scene: true },
})
const { stepsPerSecond } = CONFIG

/** Every part two steps long, but for these. */
const withSteps = (change: Partial<Config["scene"]["steps"]>): Config => ({
  ...CONFIG,
  scene: {
    ...CONFIG.scene,
    steps: {
      ...{ bell: 2, thunder: 2, moreBells: 2, dark: 2, lightning: 2 },
      ...{ secondThunder: 2, shout: 2, texts: 2, getUp: 2 },
      ...change,
    },
  },
})

describe("the part of the opening scene", () => {
  it("is told by the state alone, with how far into it the scene is", () => {
    const config = withSteps({ bell: 20, thunder: 40 })
    const partAt = (step: number, alpha?: number) =>
      sceneAt({ ...start, step }, alpha, config)
    expect(partAt(0)).toEqual({ part: "bell", seconds: 0, share: 0 })
    expect(partAt(5)).toEqual({ part: "bell", seconds: 0.25, share: 0.25 })
    expect(partAt(5, 0.5)?.seconds).toBeCloseTo(0.275)
    expect(partAt(20)).toEqual({ part: "thunder", seconds: 0, share: 0 })
    expect(partAt(50)).toEqual({ part: "thunder", seconds: 1.5, share: 0.75 })
  })

  it("stays the last one in a picture just before play", () => {
    const config = withSteps({ getUp: 2 })
    const last = { ...start, step: 17 }
    expect(sceneAt(last, 1, config)).toMatchObject({ part: "getUp", share: 1 })
  })

  it("is none once play has begun", () => {
    const state: GameState = { ...start, step: 30, playFrom: 30 }
    expect(sceneAt(state)).toBeNull()
  })
})

describe("the opening scene", () => {
  /** When each part starts, in seconds. */
  const starts = Array.from({ length: 1000 }, (_, step) => ({
    ...{ step, part: sceneAt({ ...start, step })!.part },
  })).filter(({ part }, i, all) => part !== all[i - 1]?.part)
  const startOf = (part: string) =>
    starts.find((each) => each.part === part)!.step / stepsPerSecond

  it("has its parts in the order of the story", () => {
    expect(starts.map(({ part }) => part)).toEqual([...SCENE_PARTS])
    expect(SCENE_PARTS).toEqual([
      ...["bell", "thunder", "moreBells"],
      ...["dark", "lightning", "secondThunder"],
      ...["shout", "texts", "getUp"],
    ])
  })

  it("leaves time to read two texts", () => {
    expect(startOf("getUp") - startOf("texts")).toBeGreaterThanOrEqual(10)
  })

  it("has the first text come at once, and the second a little later", () => {
    const [first, second, ...more] = sceneTexts().map(
      (step) => step / stepsPerSecond,
    )
    expect(more).toEqual([])
    expect(first).toBe(startOf("texts"))
    expect(second - first).toBeGreaterThanOrEqual(5)
    expect(second - first).toBeLessThanOrEqual(7)
  })

  it("has the bell ring once, and then twice more, a little apart", () => {
    const [first, ...more] = sceneRings().map((step) => step / stepsPerSecond)
    // Nothing is heard of a game's first state, so it is the step after.
    expect(first).toBe(1 / stepsPerSecond)
    expect(more).toHaveLength(2)
    expect(more[0]).toBe(startOf("moreBells"))
    expect(more[1] - more[0]).toBeGreaterThan(0.5)
    expect(more[1]).toBeLessThan(startOf("dark"))
  })

  it("has thunder in the dark, and then lightning a second before its thunder", () => {
    const [clap, strike, ...rest] = sceneStrikes().map(
      ({ step, thunderAfter }) => ({
        flash: step / stepsPerSecond,
        thunder: (step + thunderAfter) / stepsPerSecond,
      }),
    )
    expect(rest).toEqual([])
    expect(clap.thunder).toBe(startOf("thunder"))
    expect(strike.flash).toBe(startOf("lightning"))
    expect(strike.thunder).toBe(strike.flash + 1)
    expect(strike.thunder).toBe(startOf("secondThunder"))
  })
})

/** Runs so many steps with the same inputs, and gives every state. */
const run = (state: GameState, steps: number, inputs: Inputs = {}) => {
  const states = [state]
  for (let i = 0; i < steps; i += 1) {
    states.push(frozenTick(innWorld, states[i], inputs))
  }
  return states
}
const holding = { ...NO_INPUT, interactHeld: true }
const pressing = { ...holding, interactPressed: true }
const LENGTH = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
/** What isn't the same after skipping: when that was. */
const withoutSteps = ({ step: _, playFrom: __, ...rest }: GameState) => {
  void _
  void __
  return rest
}

describe("play, after the opening scene", () => {
  it("begins by itself, after less than 25 seconds", () => {
    const states = run(start, LENGTH + 10)
    const scene = states.filter(({ playFrom }) => playFrom === null)
    expect(scene).toHaveLength(LENGTH)
    expect(LENGTH / stepsPerSecond).toBeLessThan(25)
    expect(states.map(({ step }) => step)).toEqual(states.map((_, i) => i))
    expect(states.at(-1)!.playFrom).toBe(LENGTH)
  })

  it("has the inn as it was, at 5:32, however long the scene was", () => {
    const states = run(start, LENGTH)
    for (const state of states) {
      expect(withoutSteps(state)).toEqual(withoutSteps(start))
      expect(clockAt(playStepAt(state))).toMatchObject({ hour: 5, minute: 32 })
    }
  })
})

describe("during the opening scene", () => {
  it("nobody walks, opens doors, works or talks", () => {
    const { entrance } = innWorld.rooms["manager-room"].markers
    const [bed] = innWorld.rooms["room-1"].fixtures
    const spots = [
      entrance,
      innWorld.desk,
      { x: bed.x + 1600, y: bed.y + bed.height + 1601 },
    ]
    for (const place of spots) {
      const state: GameState = {
        ...start,
        players: [
          { id: "ann", place },
          { id: "bob", place: innWorld.playerStarts[1] },
        ],
      }
      const ann = { ...pressing, moveX: 1, moveY: 1 } as const
      const before = { ...withoutSteps(state) }
      // Bob asks for nothing, so the scene goes on.
      const after = run(state, 5, { ann }).at(-1)!
      expect(withoutSteps(after)).toEqual({
        ...before,
        players: [{ id: "ann", place, skips: true }, state.players[1]],
      })
    }
  })

  it("holding interact or walking asks for nothing", () => {
    const ann = { ...holding, moveX: 1 } as const
    const states = run(start, 5, { ann, bob: ann })
    expect(states.at(-1)).toEqual({ ...start, step: 5 })
    expect(states.at(-1)!.players).toBe(start.players)
  })
})

describe("skipping the opening scene", () => {
  it("takes one press of interact from someone playing alone", () => {
    const alone = createGame(innWorld, {
      ...{ seed: 7, players: ["ann"], scene: true },
    })
    const [, after] = run(alone, 1, { ann: pressing })
    expect(after).toEqual({ ...alone, step: 1, playFrom: 1 })
  })

  it("takes a press from each player, at any time", () => {
    const [, asked] = run(start, 1, { ann: pressing })
    expect(asked.playFrom).toBeNull()
    expect(asked.players.map(({ skips }) => skips)).toEqual([true, undefined])
    // Asking twice does no more.
    const waiting = run(asked, 5, { ann: pressing }).at(-1)!
    expect(waiting).toEqual({ ...asked, step: 6 })
    const [, after] = run(waiting, 1, { bob: pressing })
    expect(after).toEqual({ ...start, step: 7, playFrom: 7 })
  })

  it("isn't needed: it ends by itself when one of them never answers", () => {
    const after = run(start, LENGTH, { ann: pressing }).at(-1)!
    expect(after).toEqual({ ...start, step: LENGTH, playFrom: LENGTH })
  })

  it("leads to the same as watching it all", () => {
    const keys = { ann: { ...NO_INPUT, moveX: 1 }, bob: pressing } as const
    const watched = run(start, LENGTH).at(-1)!
    const [, skipped] = run(start, 1, { ann: pressing, bob: pressing })
    const [one, other] = [watched, skipped].map((state) =>
      run(state, 40, keys).at(-1)!,
    )
    expect(withoutSteps(one)).toEqual(withoutSteps(other))
    expect([one, other].map((state) => playStepAt(state))).toEqual([40, 40])
  })

  it("does nothing else, even if interact is held on into play", () => {
    const after = run(start, 1, { ann: pressing, bob: pressing }).at(-1)!
    for (const player of after.players) {
      const can = interactionsOf(innWorld, after, player, CONFIG)
      // So neither does a press too many, in a hurry to skip it.
      expect(can).toEqual({ tap: null, hold: null })
    }
    const { desk } = innWorld
    const { entrance } = innWorld.rooms["manager-room"].markers
    // The guest has nothing to ask, so only E could start a talk at the desk.
    const guests = start.guests.map((guest) => ({
      ...guest,
      answer: "given" as const,
    }))
    for (const place of [desk, entrance]) {
      const state: GameState = {
        ...start,
        players: [{ id: "ann", place }],
        guests,
      }
      const [, begun] = run(state, 1, { ann: pressing })
      expect(begun.playFrom).toBe(1)
      const held = run(begun, 40, { ann: holding }).at(-1)!
      expect(withoutSteps(held)).toEqual(withoutSteps(state))
    }
  })
})
