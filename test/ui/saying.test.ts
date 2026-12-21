import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { GOING_SECONDS, sayingAt, typedAt } from "@/src/ui/saying"

const { steps: STAYS, stepsPerCharacter: PER } = CONFIG.sentence
/** How many steps a sentence of so many characters stays. */
const staysFor = (length: number) => STAYS + PER * length
const GOING = GOING_SECONDS * CONFIG.stepsPerSecond

/** A short sentence, a long one and a last one. */
const LENGTHS = [12, 45, 20]

describe("a line said a sentence at a time", () => {
  it("stays about a second, and a little more for each character", () => {
    const { stepsPerSecond } = CONFIG
    expect(STAYS / stepsPerSecond).toBe(1)
    expect(PER / stepsPerSecond).toBeCloseTo(0.035)
  })

  it("types out its first sentence a character at a time", () => {
    expect(sayingAt(LENGTHS, 0, CONFIG)).toEqual({
      index: 0,
      shown: 1,
      going: null,
    })
    expect(sayingAt(LENGTHS, PER * 3.5, CONFIG).shown).toBe(4)
    expect(sayingAt(LENGTHS, PER * 11.5, CONFIG).shown).toBe(12)
    expect(sayingAt(LENGTHS, staysFor(12) - 1, CONFIG)).toEqual({
      index: 0,
      shown: 12,
      going: null,
    })
  })

  it("goes on to the next, as the one before rises and fades", () => {
    const next = staysFor(12)
    expect(sayingAt(LENGTHS, next, CONFIG)).toEqual({
      index: 1,
      shown: 1,
      going: { index: 0, gone: 0 },
    })
    expect(sayingAt(LENGTHS, next + GOING / 2, CONFIG).going).toEqual({
      index: 0,
      gone: 0.5,
    })
    expect(sayingAt(LENGTHS, next + GOING, CONFIG).going).toBeNull()
  })

  it("keeps the last sentence, the question, once it is said", () => {
    const last = staysFor(12) + staysFor(45)
    expect(sayingAt(LENGTHS, last, CONFIG).index).toBe(2)
    expect(sayingAt(LENGTHS, last + staysFor(20) * 10, CONFIG)).toEqual({
      index: 2,
      shown: 20,
      going: null,
    })
  })

  it("shows each sentence whole at once with reduced motion", () => {
    expect(sayingAt(LENGTHS, 0, CONFIG, true)).toEqual({
      index: 0,
      shown: 12,
      going: null,
    })
    const next = staysFor(12)
    expect(sayingAt(LENGTHS, next, CONFIG, true)).toMatchObject({
      index: 1,
      shown: 45,
    })
  })

  it("is the first sentence before it starts, as a picture may be of then", () => {
    expect(sayingAt(LENGTHS, -1, CONFIG)).toEqual({
      index: 0,
      shown: 0,
      going: null,
    })
  })
})

describe("how much of a sentence has been typed, for its voice", () => {
  it("is the sentence being said, and its characters shown, as moving words", () => {
    for (const steps of [-1, 0, PER * 3.5, staysFor(12), staysFor(12) + 4]) {
      const { index, shown } = sayingAt(LENGTHS, steps, CONFIG)
      expect(typedAt(LENGTHS, steps, CONFIG)).toEqual({ index, typed: shown })
    }
  })

  it("goes on past the end, as the time to type more goes by", () => {
    // Halfway through a character, to be clear of rounding.
    expect(typedAt(LENGTHS, PER * 14.5, CONFIG)).toEqual({
      index: 0,
      typed: 15,
    })
    const last = staysFor(12) + staysFor(45)
    expect(typedAt(LENGTHS, last + PER * 30.5, CONFIG)).toEqual({
      index: 2,
      typed: 31,
    })
  })
})

describe("the words over a head", () => {
  const css = readFileSync("src/ui/ui.css", "utf8")
  const rule = /\n\.sentence \{([^}]*)\}/.exec(css)?.[1] ?? ""
  const valueOf = (property: string) =>
    new RegExp(`\\n\\s*${property}: ([^;]+);`).exec(rule)?.[1]

  /** The relative luminance of a colour in sRGB, from 0 to 255 each. */
  const luminance = (rgb: readonly number[]) => {
    const [r, g, b] = rgb.map((each) => {
      const c = each / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (one: readonly number[], other: readonly number[]) => {
    const [light, dark] = [luminance(one), luminance(other)].sort(
      (a, b) => b - a,
    )
    return (light + 0.05) / (dark + 0.05)
  }

  it("are on a box of black that leaves the text easy to read on a white floor", () => {
    const box = /^rgb\(0 0 0 \/ (\d+)%\)$/.exec(valueOf("background") ?? "")
    expect(box).not.toBeNull()
    const black = Number(box![1]) / 100
    expect(black).toBeGreaterThanOrEqual(0.58)
    const white = 255
    const overWhite = [0, 0, 0].map(() => white * (1 - black))
    const text = /^#(\w\w)(\w\w)(\w\w)$/
      .exec(valueOf("color") ?? "")!
      .slice(1)
      .map((hex) => parseInt(hex, 16))
    expect(contrast(text, overWhite)).toBeGreaterThan(8)
    expect(valueOf("border-radius")).toBeDefined()
  })
})
