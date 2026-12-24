import { expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import {
  fullnessOf,
  levelAfterBar,
  notesIn,
  SCORE,
  speedAt,
} from "@/src/ui/score"

const partOf = (name: string) => SCORE.parts.find((part) => part.name === name)!
/** From calm to as frantic as it gets. */
const LEVELS = Array.from({ length: 21 }, (_, i) => i / 20)

it("has only sounds that there are", () => {
  for (const { notes } of SCORE.parts) {
    expect(notes.length).toBeGreaterThan(0)
    for (const [step, sound, loudness] of notes) {
      expect(SCORE.sounds[sound]).toBeDefined()
      expect(step).toBeGreaterThanOrEqual(0)
      expect(step).toBeLessThan(SCORE.steps)
      expect(loudness).toBeGreaterThan(0)
    }
  }
})

it("gives every note once each time round, however it is cut up", () => {
  const { notes } = partOf("strings")
  const count = 0.75
  const found = Array.from({ length: (2 * SCORE.steps) / count }, (_, i) =>
    notesIn(notes, i * count, count).map(({ note }) => note),
  ).flat()
  expect(found).toHaveLength(2 * notes.length)
  expect(new Set(found).size).toBe(notes.length)
})

it("tells how many steps later each note comes", () => {
  const { notes } = partOf("strings")
  const [first, later] = [notes[0], notes.find(([step]) => step > 3)!]
  const found = notesIn(notes, SCORE.steps - 2, later[0] + 3)
  const afterOf = (which: typeof first) =>
    found.find(({ note }) => note === which)!.after
  expect(afterOf(first)).toBeCloseTo(2 + first[0])
  expect(afterOf(later)).toBeCloseTo(2 + later[0])
})

it("has only the strings when all is calm, and everything at its most frantic", () => {
  const heardAt = (frenzy: number) =>
    SCORE.parts.filter((part) => fullnessOf(part, frenzy) > 0)
  expect(heardAt(0).map(({ name }) => name)).toEqual(["strings"])
  for (const part of SCORE.parts) expect(fullnessOf(part, 1)).toBe(1)
})

it("brings in one part after another, and takes none away", () => {
  for (const part of SCORE.parts) {
    const fullness = LEVELS.map((frenzy) => fullnessOf(part, frenzy))
    expect(fullness).toEqual(fullness.toSorted((one, other) => one - other))
  }
  const counts = LEVELS.map(
    (frenzy) =>
      SCORE.parts.filter((part) => fullnessOf(part, frenzy) > 0).length,
  )
  // Never more than a few at once
  counts.slice(1).forEach((count, i) => {
    expect(count - counts[i]).toBeLessThanOrEqual(3)
  })
})

it("gets faster all the way", () => {
  const speeds = LEVELS.map(speedAt)
  speeds.slice(1).forEach((speed, i) => {
    expect(speed).toBeGreaterThan(speeds[i])
  })
})

it("goes up by a little each bar, and comes down more slowly, without going past", () => {
  const up = levelAfterBar(0.1, 0.9) - 0.1
  const down = 0.9 - levelAfterBar(0.9, 0.1)
  expect(down).toBeGreaterThan(0)
  expect(up).toBeGreaterThan(down)
  for (const [from, to] of [
    [0.1, 0.12],
    [0.12, 0.1],
  ])
    expect(levelAfterBar(from, to)).toBe(to)
})

it("comes down from its loudest by day to the quiet of the evening before that is over", () => {
  const { frenzy, firstDay, ending } = CONFIG
  const steps = stepsIn(ending.from - firstDay.quiet, CONFIG)
  let level = frenzy.powerOut
  let seconds = 0
  while (level > frenzy.quiet) {
    // A bar has four beats.
    seconds += (4 * 60) / speedAt(level)
    level = levelAfterBar(level, frenzy.quiet)
  }
  expect(seconds).toBeLessThan(steps / CONFIG.stepsPerSecond)
})

it("has a crash for the band to come in with, all at once", () => {
  expect(SCORE.crash.length).toBeGreaterThan(0)
  for (const [step] of SCORE.crash) expect(step).toBe(0)
})

it("has the others give way to the drums, and to nothing else", () => {
  const leading = SCORE.parts.filter(({ leads }) => leads !== undefined)
  expect(leading.map(({ name }) => name)).toEqual(["break"])
})
