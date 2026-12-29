import { describe, expect, it } from "vitest"
import { isMind } from "@/src/outside/combat/sim/raid/check"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { stepMinds } from "@/src/outside/combat/sim/raid/minds"
import type { Noise } from "@/src/outside/combat/sim/raid/noises"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Sense } from "@/src/outside/combat/sim/raid/state"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter, Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { quietYard, TILE } from "../yard/play"

/* Some of those who hunt have but one sense: they see, or hear, or smell. */

const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE })
const FIELD: Arena = {
  ...{ size: { width: 80 * TILE, height: 80 * TILE }, things: [] },
  ...{ starts: [at(40, 40)], waves: [] },
}
const SENSES: readonly Sense[] = ["sees", "hears", "smells"]
/** They stand still and look at somebody who is so far before them, for so many steps. */
const moodAfter = (
  senses: Sense,
  far: number,
  { steps = 30, noise = 0, way = 0 } = {},
) => {
  const ann: Fighter = { ...quietYard().fighters.ann, ...at(40 + far, 40) }
  const foe: Foe = {
    ...{ ...at(40, 40), kind: "clay", does: "walks", since: 0, ready: 0 },
    ...{ left: 1, way },
    // They are there already, and only look about.
    mind: { ...huntingAt(at(40, 40), 0), at: at(40, 40), senses },
  }
  let yard: Pick<Yard, "foes" | "fighters" | "spits"> = {
    ...{ foes: { it: foe }, fighters: { ann }, spits: {} },
  }
  const noises: readonly Noise[] =
    noise > 0 ? [{ x: ann.x, y: ann.y, far: noise * TILE }] : []
  const moods = new Set<string>()
  for (let now = 1; now <= steps; now += 1) {
    // Always at the same place, for only what they notice to count
    const { x, y } = foe
    const it = { ...yard.foes.it, x, y, way }
    yard = {
      ...yard,
      ...stepMinds({ ...yard, foes: { it } }, noises, {
        ...{ arena: FIELD, numbers: YARD, seed: 5, now },
      }),
    }
    moods.add(yard.foes.it.mind!.mood)
  }
  return { chases: moods.has("chases"), listens: moods.has("listens") }
}

describe("those with one sense", () => {
  it("see somebody before them who makes no sound, if it is that", () => {
    const chases = SENSES.map((each) => moodAfter(each, 6).chases)
    expect(chases).toEqual([true, false, false])
    const behind = moodAfter("sees", 6, { way: 2048, noise: 8 })
    expect(behind).toEqual({ chases: false, listens: false })
  })

  it("hear whoever makes a sound, also behind them", () => {
    const heard = { way: 2048, noise: 8.5 }
    const chases = SENSES.map((each) => moodAfter(each, 6, heard).chases)
    expect(chases).toEqual([false, true, false])
  })

  it("only go and look for what is heard from far away", () => {
    const shot = { noise: 25 }
    expect(moodAfter("hears", 20, shot)).toEqual({
      ...{ chases: false, listens: true },
    })
    expect(moodAfter("smells", 20, shot).listens).toBe(false)
  })

  it("smell who is near, wherever they look", () => {
    const near = RAID.foes.smells / TILE - 0.5
    const chases = SENSES.map(
      (each) => moodAfter(each, near, { way: 2048 }).chases,
    )
    expect(chases).toEqual([false, false, true])
  })

  it("all notice who stands right beside them", () => {
    for (const each of SENSES)
      expect(moodAfter(each, 1, { way: 2048 }).chases).toBe(true)
  })
})

it("is kept with what they know", () => {
  const mind = { ...huntingAt(at(1, 1), 0), senses: "hears" }
  expect(isMind(mind)).toBe(true)
  expect(isMind({ ...mind, senses: "tastes" })).toBe(false)
})
