import { expect, it } from "vitest"
import { GOOSE_CALLS } from "@/src/session/sounds/animals"
import { heightOf, listenTo, RATE } from "../shared/ui/listening"

/*
 * What the goose sounds like: its calls, as scripts/make-goose.mjs makes them, and its
 * bite with the yelp that comes of it, by scripts/make-bite.mjs.
 */

const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)
const [goose, chomp, yelp] = ["goose", "chomp", "yelp"].map(listenTo)
const partOf = (from: number, to: number) =>
  goose.slice((from * RATE) / 1000, (to * RATE) / 1000)

it("has each call where the game plays it from, with silence around it", () => {
  for (const { at, length } of Object.values(GOOSE_CALLS)) {
    expect(peakOf(partOf(at, at + length))).toBeGreaterThan(0.2)
    expect(peakOf(partOf(at + length - 5, at + length + 5))).toBeLessThan(0.05)
  }
})

it.each([
  { name: "bite", samples: chomp },
  { name: "yelp", samples: yelp },
])(
  "has a $name that is short, never clipped, and silent at its end",
  (made) => {
    const { samples } = made
    expect(samples.length / RATE).toBeLessThan(0.6)
    for (const each of [samples[0], ...samples.slice(-RATE / 100)])
      expect(Math.abs(each)).toBeLessThan(0.01)
    expect(peakOf(samples)).toBeGreaterThan(0.5)
    expect(peakOf(samples)).toBeLessThan(0.95)
  },
)

it("has a yelp as high as that of a person in a fright", () => {
  const height = heightOf(yelp.slice(0.1 * RATE, 0.25 * RATE))
  expect(height).toBeGreaterThan(450)
  expect(height).toBeLessThan(1100)
})
