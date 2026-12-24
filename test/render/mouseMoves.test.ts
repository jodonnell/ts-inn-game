import { describe, expect, it } from "vitest"
import { rhythmOf } from "@/src/render/life"
import {
  createMouseActor,
  MOUSE_MOODS,
  mouseStanding,
  PAWS,
  type MouseDoing,
  type MouseMood,
  type MouseStance,
} from "@/src/render/mouseMoves"

const FPS = 60
const STILL = {
  ...({ mood: "scurry", walked: 0, pace: 0 } as const),
  ...{ heading: 0, towards: null },
}
/** How fast it goes, in tiles a second. */
const PACES = { scurry: 3.5, flee: 7 }

/** A mouse that does what `doing` says at each time, for so many seconds. */
const watch = (
  doing: (seconds: number) => Partial<MouseDoing>,
  seconds: number,
  { id = "mouse", isCalm = false } = {},
) => {
  const act = createMouseActor(rhythmOf(id))
  return Array.from({ length: Math.round(seconds * FPS) }, (_, i) =>
    act({ ...STILL, ...doing(i / FPS) }, i / FPS, isCalm),
  )
}
const going = (
  mood: MouseMood,
  pace: number,
  heading: (seconds: number) => number = () => 0,
) =>
  watch(
    (seconds) => ({
      ...{ mood, pace, walked: pace * seconds },
      heading: heading(seconds),
    }),
    4,
  ).slice(FPS)
const inMood = (mood: MouseMood, more: Partial<MouseDoing> = {}, seconds = 6) =>
  watch(() => ({ mood, ...more }), seconds).slice(FPS)

type Part = Exclude<keyof MouseStance, "paws" | "tail">
const partsOf = (stances: MouseStance[], part: Part) =>
  stances.map((stance) => stance[part])
const mean = (all: number[]) =>
  all.reduce((sum, one) => sum + one, 0) / all.length
const rangeOf = (all: number[]) => Math.max(...all) - Math.min(...all)
/** How far to its left the tip of the tail points. */
const tipOf = ({ tail }: MouseStance) => tail.at(-1)!
/** Everything about a stance that is a number, in one list. */
const numbersOf = ({ tail, paws, ...rest }: MouseStance) => [
  ...Object.values(rest),
  ...tail,
  ...PAWS.flatMap((paw) => Object.values(paws[paw])),
]

describe("a mouse on its feet", () => {
  it.each(Object.entries(PACES))("doesn't slide in a %s", (mood, pace) => {
    const seen = going(mood as MouseMood, pace)
    for (const paw of PAWS) {
      let planted = 0
      seen.slice(1).forEach(({ paws }, i) => {
        const [before, now] = [seen[i].paws[paw], paws[paw]]
        if (before.up > 0 || now.up > 0) return
        planted += 1
        expect(before.ahead - now.ahead).toBeCloseTo(pace / FPS, 5)
      })
      expect(planted).toBeGreaterThan(5)
      expect(Math.max(...seen.map(({ paws }) => paws[paw].up))).toBeGreaterThan(
        0.02,
      )
    }
  })

  it("takes many little steps in a scurry, and leaps when it flees", () => {
    const [scurry, flee] = (["scurry", "flee"] as const).map((mood) => {
      const seen = going(mood, PACES[mood])
      const lands = seen.filter(
        ({ paws }, i) =>
          paws.leftHind.up === 0 && (seen[i - 1]?.paws.leftHind.up ?? 0) > 0,
      ).length
      return {
        stride: (PACES[mood] * seen.length) / FPS / lands,
        rises: rangeOf(partsOf(seen, "rise")),
        stretch: Math.max(...partsOf(seen, "stretch")),
        /** Whether both hind paws go together. */
        apart: Math.max(
          ...seen.map(({ paws }) =>
            Math.abs(paws.leftHind.ahead - paws.rightHind.ahead),
          ),
        ),
      }
    })
    expect(flee.stride).toBeGreaterThan(1.5 * scurry.stride)
    expect(flee.rises).toBeGreaterThan(3 * scurry.rises)
    expect(flee.stretch).toBeGreaterThan(scurry.stretch + 0.1)
    expect(flee.apart).toBeLessThan(scurry.apart)
  })

  it("trails its tail in a wave, with the tip going furthest", () => {
    const seen = going("scurry", PACES.scurry)
    const [base, tip] = [
      rangeOf(seen.map(({ tail }) => tail[0])),
      rangeOf(seen.map(tipOf)),
    ]
    expect(tip).toBeGreaterThan(0.3)
    expect(tip).toBeGreaterThan(2 * base)
  })

  it("swings its tail after it when it turns sharply, either way", () => {
    for (const way of [-1, 1]) {
      const turned = (seconds: number) => (seconds < 2 ? 3 : 3 + way * 1.5)
      const seen = going("flee", PACES.flee, turned)
      const at = FPS
      const wave = Math.max(...seen.slice(0, at).map((s) => Math.abs(tipOf(s))))
      // The tail still points where it did, so it is on the other side now.
      expect(way * tipOf(seen[at])).toBeGreaterThan(1)
      // Its base comes round first.
      const soon = seen[at + 6].tail
      expect(way * soon.at(-1)!).toBeGreaterThan(way * soon[0])
      const later = seen.slice(at + FPS).map((s) => Math.abs(tipOf(s)))
      expect(Math.max(...later)).toBeLessThan(1.3 * wave)
    }
  })

  it("doesn't swing its tail when its heading goes past a whole turn", () => {
    const wound = (seconds: number) => (seconds < 2 ? 3.1 : 3.1 - 2 * Math.PI)
    const turned = going("scurry", PACES.scurry, wound).map(tipOf)
    const straight = going("scurry", PACES.scurry).map(tipOf)
    turned.forEach((tip, i) => expect(tip).toBeCloseTo(straight[i], 5))
  })
})

describe("the moods of a mouse", () => {
  it("flees low, with its ears flat and its eyes wide", () => {
    const flees = going("flee", PACES.flee)
    const scurries = going("scurry", PACES.scurry)
    expect(Math.min(...partsOf(flees, "ears"))).toBeGreaterThan(
      Math.max(...partsOf(scurries, "ears")) + 0.4,
    )
    expect(mean(partsOf(flees, "eyes"))).toBeGreaterThan(1.1)
    expect(mean(partsOf(flees, "headAhead"))).toBeGreaterThan(
      mean(partsOf(scurries, "headAhead")),
    )
  })

  it("sits up with its forepaws off the floor, and looks about", () => {
    const seen = inMood("sit", {}, 40)
    const { headUp } = mouseStanding()
    for (const { paws, headUp: up } of seen) {
      expect(up).toBeGreaterThan(headUp + 0.1)
      expect(paws.leftFore.up).toBeGreaterThan(0.1)
      expect(paws.rightFore.up).toBeGreaterThan(0.1)
      expect(paws.leftHind.up).toBe(0)
      expect(paws.rightHind.up).toBe(0)
    }
    const turns = partsOf(seen, "turn")
    expect(Math.max(...turns)).toBeGreaterThan(0.4)
    expect(Math.min(...turns)).toBeLessThan(-0.4)
    expect(rangeOf(partsOf(seen, "twitch"))).toBeGreaterThan(0.5)
  })

  it("washes its face now and then", () => {
    const heights = inMood("sit", {}, 40).map(({ paws }) => paws.leftFore.up)
    const [low, high] = [Math.min(...heights), Math.max(...heights)]
    const washing = heights.map((up) => up > (low + high) / 2)
    const times = washing.filter((is, i) => is && washing[i - 1] === false)
    expect(times.length).toBeGreaterThan(1)
    const share = washing.filter(Boolean).length / washing.length
    expect(share).toBeGreaterThan(0.05)
    expect(share).toBeLessThan(0.5)
  })

  it("freezes stock-still but for a tremble, staring at who is there", () => {
    const seen = inMood("freeze", { towards: 0.8 })
    for (const part of ["turn", "headUp", "headAhead", "ears"] as const) {
      expect(rangeOf(partsOf(seen, part))).toBeLessThan(0.01)
    }
    expect(mean(partsOf(seen, "turn"))).toBeCloseTo(0.8, 1)
    expect(mean(partsOf(seen, "eyes"))).toBeGreaterThan(1.1)
    const tremble = rangeOf(partsOf(seen, "bodyAside"))
    expect(tremble).toBeGreaterThan(0)
    expect(tremble).toBeLessThan(0.03)
  })

  it("only sits and freezes where it stands", () => {
    for (const mood of ["sit", "freeze"] as const) {
      expect(going(mood, 2)).toEqual(going("scurry", 2))
    }
  })

  it("runs from one into another without a snap, also halfway", () => {
    for (const from of MOUSE_MOODS) {
      for (const to of MOUSE_MOODS) {
        if (from === to) continue
        // Only the way from one to the other: nothing moves by itself.
        const isThere = (seconds: number) => seconds >= 2 && seconds <= 2.1
        const seen = watch(
          (seconds) => ({ mood: isThere(seconds) ? to : from }),
          4,
          { isCalm: true },
        ).map(numbersOf)
        const settled = watch(() => ({ mood: to }), 2, { isCalm: true })
        const there = numbersOf(settled.at(-1)!)
        there.forEach((value, part) => {
          const far = Math.abs(value - seen[FPS][part])
          seen.slice(1).forEach((now, i) => {
            const step = Math.abs(now[part] - seen[i][part])
            expect(step).toBeLessThanOrEqual(0.25 * far + 1e-9)
          })
          expect(seen.at(-1)![part]).toBeCloseTo(seen[FPS][part])
        })
      }
    }
  })
})

describe("a mouse with a rhythm", () => {
  it("is the same on every screen, and not like another", () => {
    const [one, same, other] = ["a", "a", "b"].map((id) =>
      watch(() => ({ mood: "sit" }), 10, { id }),
    )
    expect(one).toEqual(same)
    expect(one).not.toEqual(other)
  })

  it("stays as it is with reduced motion, but for its feet and tail", () => {
    for (const mood of MOUSE_MOODS) {
      const seen = watch(() => ({ mood }), 5, { isCalm: true })
      for (const stance of seen.slice(FPS)) expect(stance).toEqual(seen.at(-1))
    }
    const runs = watch(
      (seconds) => ({ mood: "flee", pace: 5, walked: 5 * seconds }),
      3,
      { isCalm: true },
    ).slice(FPS)
    expect(rangeOf(partsOf(runs, "rise"))).toBe(0)
    expect(rangeOf(runs.map(({ paws }) => paws.leftHind.up))).toBeGreaterThan(0)
  })
})
