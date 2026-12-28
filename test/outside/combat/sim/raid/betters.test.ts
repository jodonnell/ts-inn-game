import { describe, expect, it } from "vitest"
import {
  GUN_STEPS,
  KNIFE_STEPS,
  numbersOf,
} from "@/src/outside/combat/sim/raid/betters"
import {
  gunWith,
  kitOf,
  NO_ROUNDS,
  outfitted,
  type FoundId,
} from "@/src/outside/combat/sim/raid/kit"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { stepRaid } from "@/src/outside/combat/sim/raid/step"
import { isYard } from "@/src/outside/combat/sim/yard/check"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import {
  doing,
  EMPTY,
  quietYard,
  runner,
  TILE,
  withFighter,
} from "../yard/play"
import { NO_KIT, withKit } from "./having"

/* What Ambrose makes of a weapon, one step after another. */

const START = EMPTY.starts[0]
const GEAR = { hearts: 6, speed: 720, rounds: RAID.pistol.holds }
const shooting = doing({ aim: 0, fires: true })
const FOUND = ["shotgun", "nailer"] as const

/** Ann with this weapon in her hands, bettered so many times, and with rounds for it. */
const holding = (kind: FoundId, steps: number, loaded = 1): Yard => {
  const yard: Yard = { ...quietYard(), arena: "street" }
  const arm = { kind, loaded, ...(steps > 0 && { steps }) }
  const kit = { ...NO_KIT, arms: [arm], shells: 40, nails: 40 }
  const fighter = withKit(yard.fighters.ann, kit)
  return withFighter(yard, {
    found: { ...fighter.found!, hand: kind },
  })
}
const withPistol = (steps: number, more = {}): Yard =>
  withFighter(
    { ...quietYard(), arena: "street" },
    { gear: { ...GEAR, ...(steps > 0 && { pistol: steps }) }, ...more },
  )
const played = (yard: Yard, steps: number, input: FightingInput) => {
  const all: Yard[] = []
  let now = yard
  for (let step = 0; step < steps; step += 1) {
    now = stepRaid(EMPTY, now, step, { ann: input })
    all.push(now)
  }
  return all
}
const annOf = ({ fighters }: Yard) => fighters.ann
/** Steps until it is loaded, from empty. */
const loadsFor = (yard: Yard) =>
  played(yard, 60, doing()).findIndex(
    (each) =>
      annOf(each).rounds > annOf(yard).rounds ||
      kitOf(annOf(each)).arms.some(({ loaded }) => loaded > 0),
  )
/** One after another in a line to the east, who know of nobody, and are gone with one hit. */
const row = (yard: Yard, ...tiles: readonly number[]): Yard => {
  const foes = tiles.map((far, i): [string, Foe] => {
    const at = { x: START.x + far * TILE, y: START.y }
    const mind = mindAt({ ...at, wanders: 0 }, 0)
    return [`foe-${i}`, runner(at.x, at.y, { does: "rests", mind })]
  })
  return { ...yard, foes: Object.fromEntries(foes) }
}
const leftOf = (yard: Yard, steps = 14) =>
  Object.keys(played(yard, steps, shooting).at(-1)!.foes)

describe.each(FOUND)("the %s", (kind) => {
  it("holds more from the first step on", () => {
    const larger = numbersOf(kind, 1).holds
    expect(larger).toBeGreaterThan(RAID.arms[kind].holds)
    const loaded = played(holding(kind, 1, 0), 60, doing()).at(-1)!
    expect(kitOf(annOf(loaded)).arms[0].loaded).toBe(larger)
  })

  it("is loaded sooner from the second step on, and not before", () => {
    const [none, one, two] = [0, 1, 2].map((steps) =>
      loadsFor(holding(kind, steps, 0)),
    )
    expect(one).toBe(none)
    expect(two).toBeLessThan(one)
  })

  it("is full in the hands of who goes out with it", () => {
    const { ann } = quietYard().fighters
    const more = { ...NO_ROUNDS, shells: 20, nails: 20 }
    const arms = [gunWith(kind, 1)]
    const out = outfitted(ann, { arms, bandages: 0 }, more)
    const { holds } = numbersOf(kind, 1)
    expect(kitOf(out).arms).toEqual([{ kind, steps: 1, loaded: holds }])
    // The same once more changes nothing, and another of its kind does.
    expect(outfitted(out, { arms, bandages: 0 })).toBe(out)
    const plain = outfitted(out, { arms: [kind], bandages: 0 })
    const [arm] = kitOf(plain).arms
    expect(arm).toEqual({ kind, loaded: RAID.arms[kind].holds })
    expect(kitOf(plain)).toMatchObject(
      kind === "shotgun" ? { shells: 20 - arm.loaded } : {},
    )
  })
})

describe("the last step", () => {
  it("has the shotgun reach further", () => {
    const { range } = RAID.arms.shotgun
    const far = range / TILE + 1
    expect(leftOf(row(holding("shotgun", 2), far))).toHaveLength(1)
    expect(leftOf(row(holding("shotgun", GUN_STEPS), far))).toEqual([])
  })

  it("has a nail go through one, and into the next, but no further", () => {
    const three = [2, 4, 6]
    expect(leftOf(row(holding("nailer", 2), ...three))).toHaveLength(2)
    const all = played(
      row(holding("nailer", GUN_STEPS), ...three),
      14,
      shooting,
    )
    expect(Object.keys(all.at(-1)!.foes)).toEqual(["foe-2"])
    for (const yard of all)
      expect(isYard(JSON.parse(JSON.stringify(yard)))).toBe(true)
  })

  it("doesn't have a nail hit the same one twice", () => {
    const tough = (yard: Yard) => ({
      ...yard,
      foes: { foe: { ...yard.foes["foe-0"], left: 20 } },
    })
    const leftAfter = (steps: number) =>
      played(tough(row(holding("nailer", steps), 3)), 14, shooting).at(-1)!.foes
        .foe.left
    expect(leftAfter(GUN_STEPS)).toBe(leftAfter(2))
  })

  it("has the pistol heard by fewer", () => {
    const { shot } = RAID.noises
    const quiet = numbersOf("pistol", GUN_STEPS).noise
    expect(quiet).toBeLessThan(shot)
    const mood = (steps: number) => {
      const yard = row(withPistol(steps), (quiet / TILE + shot / TILE) / 2)
      const north = doing({ aim: 3072, fires: true })
      return played(yard, 3, north).at(-1)!.foes["foe-0"].mind!.mood
    }
    expect(mood(2)).not.toBe("dozes")
    expect(mood(GUN_STEPS)).toBe("dozes")
  })
})

it("has the pistol loaded sooner from the second step on", () => {
  const empty = { rounds: 0, found: { kit: { ...NO_KIT, cartridges: 9 } } }
  const [one, two] = [1, 2].map((steps) => loadsFor(withPistol(steps, empty)))
  expect(two).toBeLessThan(one)
})

it("has the knife stab sooner again", () => {
  const stabs = (knife: number) => {
    const { ann } = withPistol(0).fighters
    const yard = withFighter(withPistol(0), {
      gear: { ...GEAR, ...(knife > 0 && { knife }) },
      found: { ...withKit(ann, NO_KIT).found!, hand: "knife" },
    })
    return annOf(played(yard, 60, shooting).at(-1)!).fired
  }
  expect(stabs(KNIFE_STEPS)).toBeGreaterThan(stabs(0))
})

describe("a yard from outside", () => {
  const isOne = (yard: Yard) => isYard(JSON.parse(JSON.stringify(yard)))

  it("may have what is bettered, but not more often than that goes", () => {
    for (const kind of FOUND) {
      expect(isOne(holding(kind, GUN_STEPS))).toBe(true)
      expect(isOne(holding(kind, GUN_STEPS + 1))).toBe(false)
    }
    expect(isOne(withPistol(GUN_STEPS))).toBe(true)
    expect(isOne(withPistol(GUN_STEPS + 1))).toBe(false)
  })

  it("says of each shot how good what it came out of was", () => {
    const [yard] = played(holding("shotgun", GUN_STEPS), 1, shooting)
    const all = Object.values(yard.shots)
    expect(all[0].steps).toBe(GUN_STEPS)
    expect(isOne(yard)).toBe(true)
    const [other] = played(withPistol(GUN_STEPS), 1, shooting)
    expect(Object.values(other.shots)[0].steps).toBe(GUN_STEPS)
  })
})
