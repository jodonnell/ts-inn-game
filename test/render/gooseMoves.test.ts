import { describe, expect, it } from "vitest"
import {
  createGooseActor,
  GOOSE_MOODS,
  gooseStanding,
  type GooseDoing,
  type GooseMood,
  type GooseStance,
} from "@/src/render/gooseMoves"
import { rhythmOf } from "@/src/render/life"
import { SIDES } from "@/src/shared/render/stance"

const FPS = 60
const STILL = { mood: "calm", walked: 0, pace: 0, towards: null } as const
/** How fast it goes, in tiles a second: about, and when it runs for its life. */
const PACES = { waddle: 0.9, run: 5 }

/** A goose that does what `doing` says at each time, for so many seconds. */
const watch = (
  doing: (seconds: number) => Partial<GooseDoing>,
  seconds: number,
  { id = "goose", isCalm = false } = {},
) => {
  const act = createGooseActor(rhythmOf(id))
  return Array.from({ length: Math.round(seconds * FPS) }, (_, i) =>
    act({ ...STILL, ...doing(i / FPS) }, i / FPS, isCalm),
  )
}
const going = (pace: number, mood: GooseMood = "calm") =>
  watch((seconds) => ({ mood, pace, walked: pace * seconds }), 4)
const inMood = (mood: GooseMood, more: Partial<GooseDoing> = {}) =>
  watch(() => ({ mood, ...more }), 6).slice(FPS)

type Part = Exclude<keyof GooseStance, "legs">
const partsOf = (stances: GooseStance[], part: Part) =>
  stances.map((stance) => stance[part])
const mean = (all: number[]) =>
  all.reduce((sum, one) => sum + one, 0) / all.length
const rangeOf = (all: number[]) => Math.max(...all) - Math.min(...all)
const PARTS = Object.keys(gooseStanding()).filter(
  (part) => part !== "legs",
) as Part[]

describe("a goose that stands", () => {
  const seen = watch(() => ({}), 60)

  it("looks about in quick turns, and holds its head still between them", () => {
    const turns = partsOf(seen, "turn")
    const steps = turns.slice(1).map((turn, i) => Math.abs(turn - turns[i]))
    const still = steps.filter((step) => step < 1e-3)
    expect(still.length / steps.length).toBeGreaterThan(0.7)
    // Far quicker than a person
    expect(Math.max(...steps) * FPS).toBeGreaterThan(5)
    expect(Math.max(...turns)).toBeGreaterThan(0.5)
    expect(Math.min(...turns)).toBeLessThan(-0.5)
  })

  it("wags its tail, blinks and breathes", () => {
    expect(rangeOf(partsOf(seen, "tailAside"))).toBeGreaterThan(0.2)
    expect(Math.min(...partsOf(seen, "eyes"))).toBeLessThan(0.2)
    expect(mean(partsOf(seen, "eyes"))).toBeGreaterThan(0.9)
    expect(rangeOf(partsOf(seen, "rise"))).toBeGreaterThan(0)
  })

  it("keeps its feet where they are", () => {
    for (const { legs } of seen) expect(legs).toEqual(gooseStanding().legs)
  })

  it("has a rhythm of its own, the same on every screen", () => {
    const [one, same, other] = ["a", "a", "b"].map((id) =>
      watch(() => ({}), 10, { id }),
    )
    expect(one).toEqual(same)
    expect(one).not.toEqual(other)
  })
})

describe("a goose on its feet", () => {
  it.each(Object.entries(PACES))(
    "doesn't slide on the floor at a %s",
    (_, pace) => {
      const seen = going(pace).slice(FPS)
      let planted = 0
      seen.slice(1).forEach(({ legs }, i) => {
        for (const side of SIDES) {
          const [before, now] = [seen[i].legs[side], legs[side]]
          if (before.up > 0 || now.up > 0) continue
          planted += 1
          expect(before.ahead - now.ahead).toBeCloseTo(pace / FPS, 5)
        }
      })
      expect(planted).toBeGreaterThan(20)
      for (const side of SIDES) {
        const lifted = seen.filter(({ legs }) => legs[side].up > 0.02)
        expect(lifted.length).toBeGreaterThan(20)
      }
    },
  )

  it("rolls from side to side over the foot it stands on, its head steady", () => {
    const seen = going(PACES.waddle).slice(FPS)
    const rolls = partsOf(seen, "roll")
    expect(Math.max(...rolls)).toBeGreaterThan(0.08)
    expect(Math.min(...rolls)).toBeLessThan(-0.08)
    for (const { legs, bodyAside } of seen) {
      if (legs.left.up > 0.02) expect(bodyAside).toBeLessThan(0)
      if (legs.right.up > 0.02) expect(bodyAside).toBeGreaterThan(0)
    }
    expect(rangeOf(partsOf(seen, "headAside"))).toBeLessThan(0.01)
    expect(rangeOf(partsOf(seen, "tilt"))).toBeLessThan(0.05)
    expect(rangeOf(partsOf(seen, "turn"))).toBeLessThan(0.05)
  })

  it("can waddle in any mood", () => {
    for (const mood of GOOSE_MOODS) {
      const lifts = going(PACES.waddle, mood).map(({ legs }) => legs.left.up)
      expect(Math.max(...lifts)).toBeGreaterThan(0.02)
    }
  })
})

describe("the moods of a goose", () => {
  const { headAhead, headUp } = gooseStanding()

  it("flees with its neck stretched ahead and its wings half out, flapping", () => {
    const seen = going(PACES.run, "flee").slice(FPS)
    expect(Math.min(...partsOf(seen, "headAhead"))).toBeGreaterThan(headAhead)
    expect(Math.max(...partsOf(seen, "headUp"))).toBeLessThan(headUp)
    const open = mean(partsOf(seen, "open"))
    expect(open).toBeGreaterThan(0.3)
    expect(open).toBeLessThan(0.9)
    const lifts = partsOf(seen, "lift")
    const beats = lifts.filter(
      (lift, i) =>
        lift > (lifts[i - 1] ?? lift) && lift > (lifts[i + 1] ?? lift),
    )
    expect(beats.length / (seen.length / FPS)).toBeGreaterThan(2)
    expect(rangeOf(lifts)).toBeGreaterThan(0.5)
  })

  it("hisses with its neck low and long, its wings spread and its beak open", () => {
    for (const stance of inMood("hiss")) {
      expect(stance.headUp).toBeLessThan(headUp - 0.2)
      expect(stance.headAhead).toBeGreaterThan(headAhead + 0.1)
      expect(stance.open).toBeGreaterThan(0.9)
      expect(stance.gape).toBeGreaterThan(0.4)
    }
  })

  it("hisses at who it is told to, on either side", () => {
    for (const towards of [-0.8, 0.8]) {
      const seen = inMood("hiss", { towards })
      expect(Math.sign(mean(partsOf(seen, "turn")))).toBe(Math.sign(towards))
      expect(Math.sign(mean(partsOf(seen, "headAside")))).toBe(
        Math.sign(towards),
      )
    }
  })

  it("looks at who it is told to while it stands or honks", () => {
    for (const mood of ["calm", "honk"] as const) {
      const turns = partsOf(inMood(mood, { towards: 0.8 }), "turn")
      expect(mean(turns)).toBeCloseTo(0.8, 1)
    }
  })

  it("honks with its neck up, its beak open at once and then again", () => {
    const seen = watch(() => ({ mood: "honk" }), 6)
    const gapes = partsOf(seen, "gape")
    expect(Math.max(...gapes.slice(0, FPS / 2))).toBeGreaterThan(0.7)
    const honks = gapes.filter((gape, i) => gape > 0.5 && gapes[i - 1] <= 0.5)
    expect(honks.length).toBeGreaterThan(4)
    expect(Math.min(...gapes.slice(FPS))).toBeLessThan(0.1)
    expect(mean(partsOf(seen.slice(FPS), "headUp"))).toBeGreaterThan(headUp)
  })

  it("runs from one into another without a snap, also halfway", () => {
    for (const from of GOOSE_MOODS) {
      for (const to of GOOSE_MOODS) {
        if (from === to) continue
        // Only the way from one to the other: nothing moves by itself.
        const seen = watch(
          (seconds) => ({
            mood: seconds < 2 || seconds > 2.12 ? from : to,
          }),
          4,
          { isCalm: true },
        )
        const settled = watch(() => ({ mood: to }), 2, { isCalm: true })
        for (const part of PARTS) {
          const far = Math.abs(settled.at(-1)![part] - seen[FPS][part])
          partsOf(seen, part).forEach((now, i, all) => {
            const step = Math.abs(now - (all[i - 1] ?? now))
            expect(step).toBeLessThanOrEqual(0.2 * far + 1e-9)
          })
          expect(seen.at(-1)![part]).toBeCloseTo(seen[FPS][part])
        }
      }
    }
  })

  it("starts and stops waddling without a snap", () => {
    const seen = watch((seconds) => {
      const walks = Math.min(1, Math.max(0, seconds - 1))
      return {
        pace: seconds > 1 && seconds < 2 ? PACES.waddle : 0,
        walked: walks * PACES.waddle,
      }
    }, 3)
    /** The most that anything moves from one picture to the next. */
    const quickest = (stances: GooseStance[]) => {
      const most = { roll: 0, ahead: 0 }
      stances.slice(1).forEach(({ roll, legs }, i) => {
        const { roll: rolled, legs: stood } = stances[i]
        most.roll = Math.max(most.roll, Math.abs(roll - rolled))
        for (const side of SIDES) {
          const step = Math.abs(legs[side].ahead - stood[side].ahead)
          most.ahead = Math.max(most.ahead, step)
        }
      })
      return most
    }
    // Hardly more than while it just goes on
    const usual = quickest(going(PACES.waddle).slice(FPS))
    const { roll, ahead } = quickest(seen)
    expect(roll).toBeLessThan(1.3 * usual.roll)
    expect(ahead).toBeLessThan(1.3 * usual.ahead)
    expect(seen.at(-1)!.legs).toEqual(gooseStanding().legs)
  })
})

describe("a goose with reduced motion", () => {
  it("stays as it is, but for its feet when it goes somewhere", () => {
    for (const mood of GOOSE_MOODS) {
      const seen = watch(() => ({ mood }), 5, { isCalm: true })
      for (const stance of seen.slice(FPS)) expect(stance).toEqual(seen.at(-1))
      const walks = watch(
        (seconds) => ({ mood, pace: 1, walked: seconds }),
        3,
        { isCalm: true },
      ).slice(FPS)
      expect(rangeOf(partsOf(walks, "roll"))).toBe(0)
      expect(rangeOf(walks.map(({ legs }) => legs.left.up))).toBeGreaterThan(0)
    }
  })

  it("is in its mood at once when it is first seen, or time jumps back", () => {
    const act = createGooseActor(1)
    const hiss = { ...STILL, mood: "hiss" } as const
    const first = act(hiss, 100, true)
    expect(first).toEqual(act(hiss, 105, true))
    act(STILL, 110, true)
    expect(act(hiss, 20, true)).toEqual(first)
  })
})
