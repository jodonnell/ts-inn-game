import { describe, expect, it } from "vitest"
import type { PlayerInput } from "@/src/sim/input"
import { mindAt } from "@/src/sim/raid/minds"
import { RAID } from "@/src/sim/raid/numbers"
import { stepRaid } from "@/src/sim/raid/step"
import type { Arena } from "@/src/sim/yard/arena"
import { farBetween, TURN } from "@/src/sim/yard/geometry"
import type { Foe, Yard } from "@/src/sim/yard/state"
import { doing, EMPTY, quietYard, runner, spitter, TILE } from "../yard/play"

const { noises } = RAID
const START = EMPTY.starts[0]

/** Ann in the middle of nothing, and somebody so many tiles east of her who looks away. */
const yardWith = (tiles: number, make = runner): Yard => {
  const at = { x: START.x + tiles * TILE, y: START.y }
  const foe: Foe = make(at.x, at.y, {
    mind: mindAt({ ...at, wanders: 0 }, 0),
  })
  return { ...quietYard(), raid: { lies: {} }, foes: { foe } }
}
const played = (
  yard: Yard,
  steps: number,
  input: PlayerInput,
  arena: Arena = EMPTY,
) => {
  const all: Yard[] = []
  let now = yard
  for (let step = 0; step < steps; step += 1) {
    now = stepRaid(arena, now, step, { ann: input })
    all.push(now)
  }
  return all
}
/** Whether they notice something within a moment, so far away. */
const notices = (far: number, input: PlayerInput) =>
  played(yardWith(far / TILE), 2, input).at(-1)!.foes.foe.mind!.mood !== "dozes"

const NORTH = (3 * TURN) / 4
const walking = doing({ way: NORTH, aim: NORTH })
const running = doing({ way: NORTH, aim: NORTH }, { runs: true })
const shooting = doing({ aim: NORTH, shoots: true })

describe("a step of going out", () => {
  it("has a shot heard far, a run near, and a walk hardly", () => {
    for (const [input, far] of [
      [shooting, noises.shot],
      [running, noises.run],
      [walking, noises.walk],
    ] as const) {
      expect(notices(far - TILE / 2, input)).toBe(true)
      expect(notices(far + TILE / 2, input)).toBe(false)
    }
    expect(noises.shot).toBeGreaterThan(2 * noises.run)
    expect(noises.run).toBeGreaterThan(2 * noises.walk)
    // Further than they feel somebody beside them
    const close = (RAID.foes.sight.near + noises.walk) / 2
    expect(notices(close, walking)).toBe(true)
    expect(notices(close, doing())).toBe(false)
  })

  it("has who runs get further than who walks, but not while they shoot", () => {
    const far = (input: PlayerInput) =>
      farBetween(START, played(yardWith(15), 10, input).at(-1)!.fighters.ann)
    expect(far(running)).toBeGreaterThan(1.3 * far(walking))
    const both = doing({ way: NORTH, aim: NORTH, shoots: true }, { runs: true })
    expect(far(both)).toBe(far(walking))
  })

  it("hurts who knows nothing more than who does", () => {
    const shots = (yard: Yard) => {
      const all = played(yard, 60, doing({ aim: 0, shoots: true }))
      return all.find(({ foes }) => !foes.foe)!.fighters.ann.fired
    }
    const knowing = yardWith(5)
    const { foe } = knowing.foes
    const mind = { ...foe.mind!, mood: "chases", saw: 0 } as const
    const awake = {
      ...knowing,
      foes: { foe: { ...foe, mind: { ...mind, at: START } } },
    }
    expect(shots(yardWith(5))).toBeLessThan(shots(awake))
    expect(shots(yardWith(5, spitter))).toBeLessThanOrEqual(2)
  })
})
