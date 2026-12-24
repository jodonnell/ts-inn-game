import { describe, expect, it } from "vitest"
import HEARD from "@/assets/music/snores.json"
import {
  blowsAt,
  breathAt,
  LENGTHS,
  piecesFor,
  restAt,
  WHISTLES,
} from "@/src/render/morningScore"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { leavingOf, SNORES_EVERY, type Leaving } from "@/src/sim/morningAfter"
import { innWorld } from "@/src/sim/rooms"

/** The morning in the real inn, as players get up. */
const { left: LONG } = leavingOf(
  innWorld,
  {
    ...{ playFrom: 0, visit: { served: 1 }, players: [] },
    step:
      CONFIG.stepsPerDay +
      stepsIn(CONFIG.bedtime.wakeAt - CONFIG.startMinute, CONFIG),
  },
  CONFIG,
)!
const at = (since: number): Leaving => ({ since, left: LONG - since })
const rest = (since: number) => restAt(at(since), since)
/** When a piece begins, by what it is. */
const begins = (name: keyof typeof LENGTHS) =>
  LONG - piecesFor(LONG).find((piece) => piece.name === name)!.before
const STARTS = begins("asleep")
const [KING] = HEARD.asleep.king
const ALONE = STARTS + HEARD.asleep.alone[0]
/** All of its notes are heard, and nobody makes a sound. */
const HUSH = STARTS + HEARD.asleep.king.at(-1)! + 1

describe("how the children breathe", () => {
  it("is in with a snore, out after it, and then not until the next", () => {
    expect(breathAt(0)).toBe(0)
    expect(breathAt(1.2)).toBe(1)
    expect(breathAt(2)).toBeLessThan(1)
    expect(breathAt(3)).toBe(0)
    expect(blowsAt(1)).toBe(0)
    expect(blowsAt(1.8)).toBeGreaterThan(0)
    expect(blowsAt(3)).toBe(0)
  })

  it("goes with the snores in the music, each with those of one of the three", () => {
    for (const [name, { snores }] of Object.entries(HEARD))
      snores.forEach((times, voice) => {
        for (const time of times) {
          const now = begins(name as keyof typeof LENGTHS) + time + 0.3
          expect(rest(now).snored[voice], `${name} ${time}`).toBeCloseTo(0.3)
        }
      })
  })

  it("goes with the snore of the game until there is music", () => {
    const every = SNORES_EVERY / CONFIG.stepsPerSecond
    expect(rest(every + 0.5).snored).toEqual([0.5, 0.5, 0.5].map(near))
    expect(restAt(null, 3 * every + 1).snored).toEqual([1, 1, 1].map(near))
    // None of these is on its way still as the music begins.
    expect(breathAt(rest(STARTS - 0.01).snored[1])).toBe(0)
  })

  it("stops for all but the whistler after the tune that wakes them", () => {
    for (const since of rest(HUSH).snored) expect(breathAt(since)).toBe(0)
    const { snored, isAlone } = rest(ALONE + 1.8)
    expect(isAlone).toBe(true)
    expect(blowsAt(snored[WHISTLES])).toBeGreaterThan(0)
    expect(breathAt(snored[0])).toBe(0)
    expect(rest(ALONE - 1).isAlone).toBe(false)
  })
})

describe("how the children stir", () => {
  const first = STARTS + KING + 0.3

  it("is one with one eye at the first note, and then ever more of them", () => {
    expect(rest(first - 1).stirs(0)).toEqual([0, 0])
    expect(rest(first).stirs(0)).toEqual([1, 0])
    expect(rest(first).stirs(1)).toEqual([0, 0])
    for (const rank of [0, 1, 5, 20])
      expect(rest(HUSH).stirs(rank), String(rank)).toEqual([1, 1])
  })

  it("is over as the whistler whistles, for all to sleep on", () => {
    expect(rest(ALONE + 1).stirs(3)[0]).toBe(1)
    expect(rest(ALONE + 2.3).stirs(3)).toEqual([0, 0])
  })

  it("comes again before they get up, and stays", () => {
    const again = begins("awake") + HEARD.awake.king[0]
    expect(rest(again - 0.1).stirs(0)).toEqual([0, 0])
    expect(rest(again + 0.3).stirs(0)).toEqual([1, 0])
    expect(rest(LONG - 1).stirs(4)).toEqual([1, 1])
  })

  it("is nothing while there is no music", () => {
    expect(restAt(null, 12).stirs(0)).toEqual([0, 0])
  })
})

function near(value: number): unknown {
  return expect.closeTo(value, 5)
}
