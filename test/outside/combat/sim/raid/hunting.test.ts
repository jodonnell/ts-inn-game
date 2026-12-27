import { describe, expect, it } from "vitest"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { stepMinds } from "@/src/outside/combat/sim/raid/minds"
import { isUnaware } from "@/src/outside/combat/sim/raid/moods"
import type { Carried, Noise } from "@/src/outside/combat/sim/raid/noises"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type {
  Fighter,
  Foe,
  HunterKind,
  Yard,
} from "@/src/outside/combat/sim/yard/state"
import { quietYard, TILE } from "../yard/play"

/* How those who hunt look for somebody: by a rough idea, and never for the last time. */

const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE })
const wall = (x: number, y: number, width: number, height: number) => ({
  ...{ ...at(x, y), width: width * TILE, height: height * TILE, kind: "wall" },
})
const FIELD: Arena = {
  ...{ size: { width: 80 * TILE, height: 80 * TILE }, things: [] },
  ...{ starts: [at(40, 40)], waves: [] },
}
const inField = (...things: ReturnType<typeof wall>[]): Arena => ({
  ...FIELD,
  things: things as never,
})
const ann = (x: number, y: number): Fighter => ({
  ...quietYard().fighters.ann,
  ...at(x, y),
})
const hunter = (
  x: number,
  y: number,
  kind: HunterKind = "clay",
  more: Partial<Foe> = {},
): Foe => ({
  ...{ ...at(x, y), kind, does: "walks", since: 0, ready: 0, left: 1 },
  ...{ way: 0, mind: huntingAt(at(x, y), 0) },
  ...more,
})
const lived = (
  foe: Foe,
  steps: number,
  {
    arena = FIELD,
    goes = () => ann(40, 40),
    noises = () => [],
    seed = 5,
    carried,
  }: Partial<
    Readonly<{
      arena: Arena
      goes: (step: number) => Fighter
      noises: (step: number) => readonly Noise[]
      seed: number
      carried: Carried
    }>
  > = {},
): Foe[] => {
  const all: Foe[] = []
  let now: Pick<Yard, "foes" | "spits"> = { foes: { foe }, spits: {} }
  for (let step = 1; step <= steps; step += 1) {
    const yard = { ...now, fighters: { ann: goes(step) } }
    const around = { arena, seed, now: step, numbers: YARD }
    now = stepMinds(yard, noises(step), around, carried)
    all.push(now.foes.foe)
  }
  return all
}
const MINUTE = 20 * 60
const SEEDS = [1, 2, 3, 4, 5, 6]
const moods = (all: readonly Foe[]) => new Set(all.map((e) => e.mind!.mood))

describe("who hunts one", () => {
  it.each(["clay", "glazed"] as const)(
    "finds somebody whom it has never seen or heard, one of %s",
    (kind) => {
      for (const seed of SEEDS) {
        const all = lived(hunter(14, 40, kind), 1.5 * MINUTE, { seed })
        expect(all.some(({ mind }) => mind!.mood === "chases")).toBe(true)
      }
    },
  )

  it("doesn't go straight there, as it knows only roughly where", () => {
    const strays = SEEDS.map((seed) => {
      const all = lived(hunter(12, 40), MINUTE, { seed })
      const hunts = all.filter(({ mind }) => mind!.mood === "hunts")
      return Math.max(...hunts.map(({ y }) => Math.abs(y - 40 * TILE)))
    })
    const straying = strays.filter((far) => far > TILE)
    expect(straying.length).toBeGreaterThan(SEEDS.length / 2)
  })

  it("knows better where somebody is who carries what draws them, and best with much of it", () => {
    /** How far off their first idea of where Ann is was, on average over many of them. */
    const offWith = (carried?: Carried) => {
      const all = Array.from({ length: 60 }, (_, seed) => {
        const [foe] = lived(hunter(12, 40), 1, { seed, carried })
        return farBetween(foe.mind!.at!, at(40, 40))
      })
      return all.reduce((sum, each) => sum + each, 0) / all.length
    }
    const drawing = (strays: number) => ({ ann: { loud: 100, strays } })
    const [none, some, much] = [
      ...[offWith(), offWith(drawing(80)), offWith(drawing(40))],
    ]
    expect(offWith(drawing(100))).toBe(none)
    expect(some).toBeLessThan(0.9 * none)
    expect(much).toBeLessThan(0.6 * some)
    // What somebody else carries doesn't give her away.
    expect(offWith({ bob: { loud: 100, strays: 40 } })).toBe(none)
  })

  it("stops to look about before it goes on with another idea", () => {
    const all = lived(hunter(4, 40), MINUTE)
    const ideas = new Set(
      all.flatMap(({ mind }) => (mind!.at ? [JSON.stringify(mind!.at)] : [])),
    )
    expect(ideas.size).toBeGreaterThan(1)
    const stands = all.find(({ mind }) => mind!.there !== undefined)
    expect(stands).toBeDefined()
  })

  it("never dozes and never goes home, with nobody to be found either", () => {
    const down = (): Fighter => ({
      ...ann(40, 40),
      down: { since: 0, helped: 0 },
    })
    const all = lived(hunter(12, 40), MINUTE, { goes: down })
    expect(moods(all)).not.toContain("dozes")
    expect(moods(all)).not.toContain("wanders")
    const last = all.at(-1)!
    expect(farBetween(last, all[0])).toBeGreaterThan(TILE)
  })

  it("goes to a noise, and goes on hunting if nobody is there", () => {
    const place = at(20, 52)
    const goes = () => ann(76, 4)
    const all = lived(hunter(20, 40), MINUTE, {
      goes,
      noises: (step) => (step === 1 ? [{ ...place, far: 20 * TILE }] : []),
    })
    expect(all[0].mind!.mood).toBe("listens")
    const there = all.findIndex((each) => farBetween(each, place) < TILE)
    expect(there).toBeGreaterThan(0)
    expect(moods(all.slice(there))).toContain("hunts")
  })

  it("loses who gets away, and hunts them again", () => {
    // Seen for two seconds, and then far off behind a wall
    const arena = inField(wall(30, 0, 1, 70))
    const goes = (step: number) => (step < 40 ? ann(20, 40) : ann(60, 20))
    const all = lived(hunter(12, 40, "glazed"), MINUTE, { arena, goes })
    const seen = all.map(({ mind }) => mind!.mood)
    const chased = seen.lastIndexOf("chases", 60)
    expect(chased).toBeGreaterThan(0)
    expect(seen.slice(chased)).toContain("seeks")
    expect(seen.slice(chased)).toContain("hunts")
  })

  it("comes into a house by its doorway", () => {
    const house = [
      ...[wall(34, 34, 12, 0.5), wall(34, 45.5, 12, 0.5)],
      ...[wall(34, 34, 0.5, 12), wall(45.5, 34, 0.5, 5)],
      wall(45.5, 41, 0.5, 5),
    ]
    const arena = inField(...house)
    const all = lived(hunter(22, 40), 2 * MINUTE, { arena })
    expect(
      all.some(
        ({ x, y }) =>
          x > 35 * TILE && x < 45 * TILE && y > 35 * TILE && y < 45 * TILE,
      ),
    ).toBe(true)
  })

  it("isn't held up for long by what stands in its way", () => {
    const things = Array.from({ length: 60 }, (_, i) =>
      wall(15 + ((i * 7) % 20), 10 + i, 1 + (i % 3), 1),
    )
    for (const seed of SEEDS) {
      const all = lived(hunter(8, 40), MINUTE, {
        ...{ arena: inField(...things), seed },
      })
      const goes = all.filter(
        ({ mind }) => mind!.mood === "hunts" && mind!.there === undefined,
      )
      const stuck = goes.filter(
        (each, i) => i >= 20 && farBetween(each, goes[i - 20]) < TILE / 4,
      )
      expect(stuck.length).toBeLessThan(goes.length / 10)
    }
  })

  it("knows of nobody as long as it only hunts", () => {
    expect(isUnaware(hunter(1, 1))).toBe(true)
    const [first] = lived(hunter(40, 44, "clay", { way: (3 * TURN) / 4 }), 1)
    expect(farBetween(first, at(40, 40))).toBeGreaterThan(RAID.foes.sight.near)
  })

  it("stays about what it keeps until it has noticed somebody", () => {
    const keeps = { ...huntingAt(at(20, 20), 0), wanders: 3 * TILE }
    const keeper = hunter(20, 20, "glazed", { mind: keeps })
    const all = lived(keeper, MINUTE, { goes: () => ann(60, 60) })
    const far = Math.max(...all.map((each) => farBetween(each, at(20, 20))))
    expect(far).toBeLessThan(4.5 * TILE)
    expect(far).toBeGreaterThan(TILE / 2)
    const woken = lived(keeper, 200, { goes: () => ann(20, 24) })
    expect(woken.some(({ mind }) => mind!.wanders === 0)).toBe(true)
  })
})
