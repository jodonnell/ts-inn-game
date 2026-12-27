import { describe, expect, it } from "vitest"
import { mindAt, stepMinds } from "@/src/outside/combat/sim/raid/minds"
import type { Noise } from "@/src/outside/combat/sim/raid/noises"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Rect } from "@/src/shared/sim/places"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import {
  farBetween,
  TURN,
  turned,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter, Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { EMPTY, quietYard, runner, TILE } from "../yard/play"

const WEST = TURN / 2
const [NEAR, FAR] = [RAID.foes.sight.near, RAID.foes.sight.far]
const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE })
const wall = (x: number, y: number, width: number, height: number): Rect => ({
  ...at(x, y),
  ...{ width: width * TILE, height: height * TILE },
})
const arenaWith = (...things: Rect[]): Arena => ({
  ...EMPTY,
  things: things.map((thing) => ({ ...thing, kind: "wall" }) as never),
})

/** Somebody who is at home there, and stays put until something happens. */
const guest = (x: number, y: number, more: Partial<Foe> = {}): Foe =>
  runner(x * TILE, y * TILE, {
    mind: mindAt({ ...at(x, y), wanders: 0 }, 0),
    ...more,
  })
const ann = (x: number, y: number): Fighter => ({
  ...quietYard().fighters.ann,
  ...at(x, y),
})

type Play = Readonly<{
  arena?: Arena
  /** What is to be heard in a step. */
  noises?: (step: number) => readonly Noise[]
  /** Where ann is in a step. */
  goes?: (step: number) => Fighter
}>
/** What a guest is like after each step. */
const lived = (
  foe: Foe,
  steps: number,
  { arena = EMPTY, noises = () => [], goes = () => ann(2, 2) }: Play = {},
): Foe[] => {
  const all: Foe[] = []
  let now: Pick<Yard, "foes" | "spits"> = { foes: { foe }, spits: {} }
  for (let step = 1; step <= steps; step += 1) {
    const yard = { ...now, fighters: { ann: goes(step) } }
    const around = { arena, seed: 5, now: step, numbers: YARD }
    now = stepMinds(yard, noises(step), around)
    all.push(now.foes.foe)
  }
  return all
}
const moods = (all: readonly Foe[]) => [
  ...new Set(all.map(({ mind }) => mind!.mood)),
]
const once =
  (at: Readonly<{ x: number; y: number }>, far: number) => (step: number) =>
    step === 1 ? [{ ...at, far }] : []

describe("who is about out there", () => {
  it("chases whom they see before them, and not who is behind them", () => {
    const far = (0.6 * FAR) / TILE
    const seeing = guest(20, 20, { way: WEST })
    const goes = () => ann(20 - far, 20)
    expect(moods(lived(seeing, 60, { goes }))).toContain("chases")
    const away = guest(20, 20, { way: 0 })
    expect(moods(lived(away, 20, { goes }))).not.toContain("chases")
  })

  it("takes the longer to notice somebody, the further away they are", () => {
    const after = (far: number) =>
      lived(guest(30, 20, { way: WEST }), 200, {
        goes: () => ann(30 - far / TILE, 20),
      }).findIndex(({ mind }) => mind!.mood === "chases")
    const [near, further] = [after(NEAR + TILE), after(0.8 * FAR)]
    expect(near).toBeGreaterThanOrEqual(0)
    expect(further).toBeGreaterThan(near + 5)
  })

  it("wonders first, and forgets who is gone before they were sure", () => {
    const goes = (step: number) =>
      ann(step < 10 ? 20 - (0.8 * FAR) / TILE : 2, 20)
    const all = lived(guest(20, 20, { way: WEST }), 400, {
      goes: (step) => (step < 10 ? goes(step) : ann(20, 2)),
    })
    expect(moods(all)).toContain("listens")
    expect(moods(all)).not.toContain("chases")
    expect(all.at(-1)!.mind!.mood).toBe("dozes")
  })

  it("doesn't see through a wall", () => {
    const arena = arenaWith(wall(17, 10, 0.5, 20))
    const goes = () => ann(15, 20)
    const all = lived(guest(20, 20, { way: WEST }), 40, { arena, goes })
    expect(moods(all)).not.toContain("chases")
  })

  it("turns to a noise, and goes to look what it was", () => {
    const place = at(12, 20)
    const all = lived(guest(20, 20, { way: 0 }), 200, {
      noises: once(place, 12 * TILE),
    })
    const listening = all.filter(({ mind }) => mind!.mood === "listens").at(-1)!
    expect(
      Math.abs(turned(listening.way, wayTo(listening, place))),
    ).toBeLessThan(TURN / 16)
    expect(moods(all)).toContain("looks")
    const nearest = Math.min(...all.map((foe) => farBetween(foe, place)))
    expect(nearest).toBeLessThan(2 * TILE)
  })

  it("doesn't hear what is too far away, and a wall takes some of it", () => {
    const place = at(12, 20)
    const hears = (far: number, arena = EMPTY) =>
      lived(guest(20, 20), 2, { arena, noises: once(place, far * TILE) }).at(
        -1,
      )!.mind!.mood !== "dozes"
    expect(hears(7)).toBe(false)
    expect(hears(9)).toBe(true)
    expect(hears(9, arenaWith(wall(16, 10, 0.5, 20)))).toBe(false)
  })

  it("goes to where they saw somebody last, looks about, and goes home", () => {
    // Ann goes behind a wall, and is gone from there.
    const arena = arenaWith(wall(10, 5, 0.5, 14))
    const all = lived(guest(18, 20, { way: WEST }), 1200, {
      arena,
      goes: (step) => (step < 30 ? ann(12, 20) : ann(2, 36)),
    })
    const seen = moods(all)
    expect(seen.indexOf("seeks")).toBeGreaterThan(seen.indexOf("chases"))
    const nearest = Math.min(...all.map((foe) => farBetween(foe, ann(12, 20))))
    expect(nearest).toBeLessThan(2 * TILE)
    const last = all.at(-1)!
    expect(last.mind!.mood).toBe("dozes")
    expect(farBetween(last, at(18, 20))).toBeLessThan(1.5 * TILE)
  })

  it("knows at once who has hit them", () => {
    const hit = guest(20, 20, { way: 0, hit: 1 })
    expect(lived(hit, 1, { goes: () => ann(8, 20) })[0].mind!.mood).not.toBe(
      "dozes",
    )
  })

  it("wanders about where they are at home, now and then", () => {
    const home = { ...at(20, 20), wanders: 3 * TILE }
    const all = lived(guest(20, 20, { mind: mindAt(home, 0) }), 1500)
    expect(moods(all).sort()).toEqual(["dozes", "wanders"])
    const far = all.map((foe) => farBetween(foe, home))
    expect(Math.max(...far)).toBeGreaterThan(TILE)
    expect(Math.max(...far)).toBeLessThan(4 * TILE)
  })
})

describe("who sits there", () => {
  const sitting = (sits: "awake" | "asleep" | "busy") =>
    guest(10, 10, {
      way: 0,
      mind: mindAt({ ...at(10, 10), wanders: 0, sits }, 0),
    })
  const before = ann(10 + (NEAR + FAR) / 2 / TILE, 10)

  it("stays where they sit, and stirs now and then unless they are asleep", () => {
    for (const sits of ["awake", "asleep", "busy"] as const) {
      const all = lived(sitting(sits), 600)
      for (const { x, y, mind } of all)
        expect({ x, y, sits: mind!.sits }).toEqual({ ...at(10, 10), sits })
      const ways = new Set(all.map(({ way }) => way))
      expect(ways.size > 1).toBe(sits !== "asleep")
    }
  })

  it("sees who comes before them, unless they are asleep", () => {
    const sees = (sits: "awake" | "asleep") =>
      moods(lived(sitting(sits), 60, { goes: () => before }))
    expect(sees("awake")).toContain("chases")
    expect(sees("asleep")).toEqual(["dozes"])
  })

  it("takes longer to see somebody than who stands about, and so does who is busy", () => {
    const seesAfter = (foe: ReturnType<typeof guest>) =>
      lived(foe, 200, { goes: () => before }).findIndex(
        ({ mind }) => mind!.mood === "chases",
      )
    const { mind: _, ...standing } = sitting("awake")
    void _
    const stands = seesAfter({
      ...standing,
      mind: mindAt({ ...at(10, 10), wanders: 0 }, 0),
    })
    expect(stands).toBeGreaterThan(0)
    for (const sits of ["awake", "busy"] as const)
      expect(seesAfter(sitting(sits))).toBeGreaterThan(2 * stands)
  })

  it("gets up for what they hear, for which it takes more if they are asleep", () => {
    const far = 6 * TILE
    const from = at(10, 15)
    const hears = (sits: "awake" | "asleep", noise: number) =>
      lived(sitting(sits), 60, { noises: once(from, noise) })
    expect(moods(hears("awake", far))).toContain("looks")
    expect(moods(hears("asleep", far))).toEqual(["dozes"])
    const woken = hears("asleep", 3 * far)
    expect(moods(woken)).toContain("looks")
    // They are still sitting as they listen, and not any more once they go.
    for (const { mind } of woken)
      expect(mind!.sits !== undefined).toBe(mind!.mood === "listens")
  })
})
