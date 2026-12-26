import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { ARENAS } from "@/src/outside/combat/sim/yard/arena"
import { nightInYard } from "@/src/game/sim/tryOut"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { doing } from "../../outside/combat/sim/yard/play"

const players = ["ann", "bob"]
const first = nightInYard(innWorld, { seed: 3, players })
/** From the second wave on, in which somebody spits */
const night = { ...first, yard: { ...first.yard!, wave: 1 } }
/** Both turn round and shoot. */
const inputs = (step: number) => ({
  ann: doing({ aim: (step * 40) % 4096, shoots: true }),
  bob: doing({ aim: 9, way: (step * 9) % 4096, rolls: true }),
})
const all: WholeState[] = [night]
for (let i = 0; i < 900; i += 1) all.push(tick(innWorld, all[i], inputs(i)))
const last = all.at(-1)!

describe("a night in the yard", () => {
  it("has everybody at the gate, and nothing of it in another game", () => {
    expect(Object.keys(night.yard!.fighters)).toEqual(players)
    expect(night.yard!.fighters.ann).toMatchObject(ARENAS.front.starts[0])
  })

  it("goes on step by step while the inn stands still", () => {
    expect(last.step).toBe(night.step + 900)
    const { yard, step, ...inn } = last
    const { yard: before, step: from, ...was } = night
    expect(inn).toStrictEqual(was)
    expect(step).toBeGreaterThan(from)
    expect(yard!.fighters.ann.fired).toBeGreaterThan(before!.fighters.ann.fired)
    expect(yard!.phase.kind).not.toBe("breath")
  })

  it("is let in from a friend's window at any time", () => {
    const seen = new Set<string>()
    for (const state of all) {
      const sent = JSON.parse(JSON.stringify(state)) as unknown
      expect(sent).toStrictEqual(state)
      expect(stateOf(sent, innWorld)).not.toBeNull()
      for (const kind of ["foes", "shots", "spits", "puddles"] as const)
        if (Object.keys(state.yard![kind]).length > 0) seen.add(kind)
    }
    expect(seen.size).toBe(4)
  })

  it("isn't if any of it is wrong", () => {
    const { yard } = last
    const { ann } = yard!.fighters
    const [foe] = Object.values(all.find((s) => s.yard!.come > 1)!.yard!.foes)
    const wrong = [
      { ...yard, arena: "moon" },
      { ...yard, arena: "toString" },
      { ...yard, wave: ARENAS.front.waves.length },
      { ...yard, fighters: { ann } },
      { ...yard, fighters: { ...yard!.fighters, eve: ann } },
      { ...yard, fighters: { ...yard!.fighters, ann: { ...ann, aim: 0.5 } } },
      { ...yard, fighters: { ...yard!.fighters, ann: { ...ann, x: -1 } } },
      {
        ...yard,
        fighters: { ...yard!.fighters, ann: { ...ann, hearts: 1e9 } },
      },
      { ...yard, foes: { foe: { ...foe, kind: "goose" } } },
      { ...yard, foes: { foe: { ...foe, push: { x: 1e9, y: 0 } } } },
      { ...yard, extra: 1 },
      { ...yard, phase: { kind: "tea", since: 0 } },
    ]
    for (const each of wrong)
      expect(stateOf({ ...last, yard: each }, innWorld)).toBeNull()
    expect(stateOf({ ...last, yard }, innWorld)).not.toBeNull()
    expect(ann.hearts).toBeLessThanOrEqual(YARD.fighter.hearts)
  })
})
