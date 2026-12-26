import { describe, expect, it } from "vitest"
import { firstYard } from "@/src/outside/combat/sim/yard/create"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import {
  doing,
  EMPTY,
  NOTHING,
  played,
  quietYard,
  runner,
  TILE,
  withFighter,
} from "./play"

const { fighter, waves, startsAfter } = YARD
const options = { seed: 5, step: 0 }
const alone = firstYard("front", { ...options, players: ["ann"] }, EMPTY)
const forTwo = firstYard(
  "front",
  { ...options, players: ["ann", "bob"] },
  EMPTY,
)
const [first] = EMPTY.waves
const manyOf = (foes: Readonly<Record<string, number>>) =>
  Object.values(foes).reduce((sum, each) => sum + each, 0)
const down = { hearts: 0, down: { since: 0, helped: 0 } }
/** Everybody who has come is gone at once. */
const swept = (yard: Yard): Yard => ({ ...yard, foes: {} })

/** All steps, with whoever is there gone in every one if `isEasy`. */
const run = (yard: Yard, steps: number, isEasy = false) => {
  const all: Yard[] = []
  let now = yard
  for (let from = 0; from < steps; from += 1) {
    ;[now] = played(isEasy ? swept(now) : now, 1, NOTHING, { from })
    all.push(now)
  }
  return all
}

describe("the waves", () => {
  it("begin after a breath, with a few at once who climb in away from everybody", () => {
    const all = run(alone, waves.breath + 200)
    expect(all[waves.breath - 2].phase.kind).toBe("breath")
    expect(all[waves.breath + 1].phase.kind).toBe("fight")
    const most = Math.max(...all.map(({ foes }) => Object.keys(foes).length))
    expect(most).toBe(first.atOnce)
    const seen = new Set<string>()
    for (const { foes, fighters } of all)
      for (const [id, foe] of Object.entries(foes)) {
        if (seen.has(id)) continue
        seen.add(id)
        expect(foe.does).toBe("comes")
        expect(farBetween(foe, fighters.ann)).toBeGreaterThan(waves.away)
      }
  })

  it("come one after another, until all have checked out", () => {
    const all = run(alone, 5000, true)
    const last = all.at(-1)!
    expect(last.phase.kind).toBe("won")
    const reached = new Set(all.map(({ wave }) => wave))
    expect(reached.size).toBe(EMPTY.waves.length)
    const come = (wave: number) =>
      Math.max(...all.filter((yard) => yard.wave === wave).map((y) => y.come))
    EMPTY.waves.forEach(({ foes }, wave) =>
      expect(come(wave)).toBe(manyOf(foes)),
    )
  })

  it("give a heart back when one is over, and get up who is down", () => {
    const yard: Yard = {
      ...withFighter(
        withFighter(quietYard(["ann", "bob"]), { hearts: 2 }),
        {
          ...down,
        },
        "bob",
      ),
    }
    const [next] = played(yard, 1)
    expect(next).toMatchObject({ wave: 1, phase: { kind: "breath" } })
    expect(next.fighters.ann.hearts).toBe(2 + waves.hearts)
    expect(next.fighters.bob.hearts).toBeGreaterThan(0)
    expect(next.fighters.bob.down).toBeUndefined()
    const [full] = played(quietYard(), 1)
    expect(full.fighters.ann.hearts).toBe(fighter.hearts)
  })

  it("are bigger for two, but not if one of them is away", () => {
    const comeFor = (yard: Yard) =>
      Math.max(
        ...run(yard, 1000, true)
          .filter(({ wave }) => wave === 0)
          .map(({ come }) => come),
      )
    expect(comeFor(forTwo)).toBeGreaterThan(manyOf(first.foes))
    let now = forTwo
    let come = 0
    for (let from = 0; from < 1000 && now.wave === 0; from += 1) {
      const bob = { ...doing(), away: "forGood" as const }
      ;[now] = played(swept(now), 1, { bob }, { from })
      if (now.wave === 0) ({ come } = now)
    }
    expect(come).toBe(manyOf(first.foes))
    expect(now.fighters.bob.away).toBe(true)
  })
})

describe("who has no hearts left", () => {
  const one = quietYard(["ann", "bob"])
  const two: Yard = {
    ...one,
    foes: { far: runner(TILE, TILE, { does: "rests", since: 1e6 }) },
  }
  const lies = withFighter(two, down, "bob")
  const close = withFighter(lies, { x: lies.fighters.bob.x - TILE })
  const helps = { ann: doing({}, { interactHeld: true }) }

  it("lies there, and can do nothing", () => {
    const input = { bob: doing({ way: 0, shoots: true, rolls: true }) }
    const { fighters, phase } = played(close, 10, input).at(-1)!
    expect(fighters.bob).toStrictEqual(close.fighters.bob)
    expect(phase.kind).toBe("fight")
  })

  it("is helped up by who holds E beside them for a while", () => {
    const all = played(close, fighter.helpSteps + 1, helps)
    expect(all[fighter.helpSteps - 2].fighters.bob.down).toBeDefined()
    const { bob } = all.at(-1)!.fighters
    expect(bob.down).toBeUndefined()
    expect(bob.hearts).toBe(fighter.helpedTo)
  })

  it("isn't from afar, nor by who lets go in between", () => {
    const far = withFighter(lies, { x: lies.fighters.bob.x - 5 * TILE })
    expect(
      played(far, fighter.helpSteps + 1, helps).at(-1)!.fighters.bob.down
        ?.helped,
    ).toBe(0)
    const half = fighter.helpSteps / 2
    const all = played(close, 2 * half + 2, (_, step) =>
      step < half || step > half + 1 ? helps : NOTHING,
    )
    expect(all.at(-1)!.fighters.bob.down).toBeDefined()
  })

  it("falls down as the last heart goes", () => {
    const yard = withFighter(quietYard(["ann", "bob"]), { hearts: 1 })
    const { x, y } = yard.fighters.ann
    const foe = runner(x + 1000, y, { ready: 1e6 })
    const [{ fighters }] = played({ ...yard, foes: { foe } }, 1)
    expect(fighters.ann).toMatchObject({ hearts: 0, down: { helped: 0 } })
  })

  it("has lost if nobody else is up, and all start again with one press", () => {
    const lost = played(withFighter(close, down), startsAfter + 5)
    expect(lost[0].phase.kind).toBe("lost")
    expect(lost.at(-1)!.phase).toEqual(lost[0].phase)
    const starts = { bob: doing({ starts: true }) }
    const early = played(lost[0], 1, starts, { from: 1 })[0]
    expect(early.phase.kind).toBe("lost")
    const [again] = played(lost.at(-1)!, 1, starts, { from: startsAfter + 5 })
    expect(again).toMatchObject({
      phase: { kind: "breath" },
      wave: 0,
      foes: {},
    })
    expect(again.fighters.ann).toMatchObject({
      ...EMPTY.starts[0],
      hearts: fighter.hearts,
    })
    expect(again.seed).not.toBe(close.seed)
  })

  it("has lost too if the friend is away", () => {
    const bob = { ...doing(), away: "forGood" as const }
    const yard = withFighter(two, down)
    expect(played(yard, 1, { bob })[0].phase.kind).toBe("lost")
  })
})
