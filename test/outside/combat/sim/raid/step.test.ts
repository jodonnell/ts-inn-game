import { describe, expect, it } from "vitest"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import type { Carried } from "@/src/outside/combat/sim/raid/noises"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  RAID_YARD,
  stepRaid,
  withSurge,
} from "@/src/outside/combat/sim/raid/step"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { doing, EMPTY, quietYard, runner, spitter, TILE } from "../yard/play"

const { noises } = RAID
const START = EMPTY.starts[0]

/** Ann in the middle of nothing, and somebody so many tiles east of her who looks away. */
const yardWith = (tiles: number, make = runner): Yard => {
  const at = { x: START.x + tiles * TILE, y: START.y }
  const foe: Foe = make(at.x, at.y, {
    mind: mindAt({ ...at, wanders: 0 }, 0),
  })
  return { ...quietYard(), arena: "street", foes: { foe } }
}
const played = (
  yard: Yard,
  steps: number,
  input: FightingInput,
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
const notices = (far: number, input: FightingInput) =>
  played(yardWith(far / TILE), 2, input).at(-1)!.foes.foe.mind!.mood !== "dozes"

const NORTH = (3 * TURN) / 4
const walking = doing({ way: NORTH, aim: NORTH })
const running = doing({ way: NORTH, aim: NORTH }, { runs: true })
const shooting = doing({ aim: NORTH, fires: true })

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
    expect(noises.shot).toBeGreaterThan(1.3 * noises.run)
    expect(noises.run).toBeGreaterThan(2 * noises.walk)
    // Further than they feel somebody beside them
    const close = (RAID.foes.sight.near + noises.walk) / 2
    expect(notices(close, walking)).toBe(true)
    expect(notices(close, doing())).toBe(false)
  })

  it("has who runs get further than who walks, but not while they shoot", () => {
    const far = (input: FightingInput) =>
      farBetween(START, played(yardWith(15), 10, input).at(-1)!.fighters.ann)
    expect(far(running)).toBeGreaterThan(1.3 * far(walking))
    const both = doing({ way: NORTH, aim: NORTH, fires: true }, { runs: true })
    expect(far(both)).toBe(far(walking))
  })

  it("hurts who knows nothing more than who does", () => {
    const shots = (yard: Yard) => {
      const all = played(yard, 60, doing({ aim: 0, fires: true }))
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

  it("has those who are after one catch up with who walks, but not with who runs", () => {
    const farAfter = (input: FightingInput) => {
      const { ann } = quietYard().fighters
      const yard = yardWith(10)
      const { foe } = yard.foes
      const mind = { ...foe.mind!, mood: "chases", saw: 0, at: ann } as const
      const all = played(
        { ...yard, foes: { foe: { ...foe, mind } } },
        40,
        input,
      )
      const far = ({ foes, fighters }: Yard) =>
        farBetween(foes.foe, fighters.ann)
      return far(all.at(-1)!) - far(all[0])
    }
    const away = doing({ way: TURN / 2, aim: 0 })
    expect(farAfter(away)).toBeLessThan(0)
    expect(farAfter({ ...away, runs: true })).toBeGreaterThan(0)
  })

  it("has whoever goes for one who runs aim for where they are going", () => {
    const yard = yardWith(5)
    const { ann } = yard.fighters
    // She runs past them.
    const foe = { ...yard.foes.foe, x: ann.x + 3 * TILE, y: ann.y - 4 * TILE }
    const mind = { ...foe.mind!, mood: "chases", saw: 0, at: ann } as const
    const chased = { ...yard, foes: { foe: { ...foe, mind, way: TURN / 2 } } }
    const on = played(chased, 45, running)
    expect(on.some(({ foes }) => foes.foe.does === "runs")).toBe(true)
    expect(on.at(-1)!.fighters.ann.hearts).toBeLessThan(ann.hearts)
  })

  it("has who carries much heard further as they walk and run, but not as they shoot or roll", () => {
    const loud = 150
    const hears = (far: number, input: FightingInput, carried?: Carried) => {
      const yard = yardWith(far / TILE)
      const next = stepRaid(EMPTY, yard, 0, { ann: input }, [], carried)
      return next.foes.foe.mind!.mood !== "dozes"
    }
    const laden = { ann: { loud, strays: 100 } }
    for (const [input, far] of [
      [running, noises.run],
      [walking, noises.walk],
    ] as const) {
      const further = (far * loud) / 100
      expect(hears(further - TILE / 4, input)).toBe(false)
      expect(hears(further - TILE / 4, input, laden)).toBe(true)
      expect(hears(further + TILE / 4, input, laden)).toBe(false)
      // Of somebody else's backpack nobody is louder.
      expect(
        hears(further - TILE / 4, input, { bob: { loud, strays: 100 } }),
      ).toBe(false)
    }
    expect(hears(noises.shot + TILE / 2, shooting, laden)).toBe(false)
    const rolling = doing({ way: NORTH, aim: NORTH, rolls: true })
    expect(hears(noises.roll - TILE / 2, rolling, laden)).toBe(true)
    expect(hears(noises.roll + TILE / 2, rolling, laden)).toBe(false)
  })
})

describe("in a surge", () => {
  const { surge } = RAID
  /** The same as `played`, with all of them on edge or not. */
  const steps = (
    yard: Yard,
    input: FightingInput,
    isSurge: boolean,
    many: number,
  ) => {
    let now = yard
    const all = Array.from({ length: many }, (_, step) => {
      const numbers = isSurge ? withSurge(RAID_YARD) : RAID_YARD
      now = stepRaid(EMPTY, now, step, { ann: input }, [], {}, numbers)
      return now
    })
    return all
  }

  it("has them hear one from further away", () => {
    const hears = (far: number, isSurge: boolean) =>
      steps(yardWith(far / TILE), running, isSurge, 2).at(-1)!.foes.foe.mind!
        .mood !== "dozes"
    const further = noises.run + 2 * TILE
    expect(hears(further, false)).toBe(false)
    expect(hears(further, true)).toBe(true)
    // Though not from anywhere
    expect(hears((noises.run * surge.far) / 100 + TILE, true)).toBe(false)
  })

  it("has them notice sooner whom they see, and see further", () => {
    const noticedAfter = (tiles: number, isSurge: boolean) => {
      const yard = yardWith(tiles)
      const facing = { ...yard.foes.foe, way: TURN / 2 }
      const at = steps(
        { ...yard, foes: { foe: facing } },
        ...([doing({ aim: NORTH }), isSurge, 200] as const),
      ).findIndex(({ foes }) => foes.foe.mind!.mood === "chases")
      return at < 0 ? Infinity : at
    }
    expect(noticedAfter(6, true)).toBeLessThan(0.7 * noticedAfter(6, false))
    const { far } = RAID.foes.sight
    const beyond = far / TILE + 1
    expect(noticedAfter(beyond, false)).toBe(Infinity)
    expect(noticedAfter(beyond, true)).toBeLessThan(200)
  })
})
