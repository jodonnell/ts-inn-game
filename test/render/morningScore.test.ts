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
import { leavingOf, type Leaving } from "@/src/sim/morningAfter"
import { innWorld } from "@/src/sim/rooms"
import { SNORES_EVERY } from "@/src/sim/morningPlan"

/** The morning in the real inn, as players get up. */
const { left: LONG } = leavingOf(
  innWorld,
  {
    ...{ playFrom: 0, visit: { served: 1 }, players: [], guests: [] },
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

describe("how the children twitch in their sleep", () => {
  const MANY = 8
  const PIECES = Object.entries(HEARD) as [
    keyof typeof LENGTHS,
    (typeof HEARD)["asleep"],
  ][]
  const twitching = (since: number, count = MANY) =>
    Array.from({ length: count }, (_, i) => rest(since).twitches(i, count))

  it("is another one with each note of the tune, right on it", () => {
    let last = -1
    for (const [name, { notes }] of PIECES)
      for (const note of notes) {
        const all = twitching(begins(name) + note)
        const who = all.findIndex((each) => each > 0.99)
        expect(who, `${name} ${note}`).toBeGreaterThan(-1)
        expect(all.filter((each) => each > 0.99).length).toBe(1)
        expect(who).not.toBe(last)
        last = who
      }
  })

  it("goes through all of them in turn, from one side of the room to the other", () => {
    const { notes } = HEARD.asleep
    const turns = notes
      .slice(0, 2 * MANY)
      .map((note) => twitching(STARTS + note).indexOf(1))
    for (const [i, who] of turns.slice(1).entries())
      expect(who).toBe((turns[i] + 1) % MANY)
  })

  it("leaves one who is alone in a room some rest", () => {
    const [first, second] = HEARD.asleep.notes
    expect(rest(STARTS + first).twitches(0, 1)).toBe(1)
    expect(rest(STARTS + second).twitches(0, 1)).toBeLessThan(0.5)
  })

  it("is all of them together on the drums, once there are any", () => {
    for (const [name, { thumps }] of PIECES)
      for (const thump of thumps)
        expect(rest(begins(name) + thump).bounce).toBeCloseTo(1)
    const [note] = HEARD.asleep.notes
    expect(rest(STARTS + note).bounce).toBe(0)
  })

  it("is nobody while the tune comes that wakes them, or without music", () => {
    const again = begins("awake") + HEARD.awake.king[0]
    const stills = [
      ...[STARTS + KING, STARTS + KING + 1, HUSH, ALONE],
      ...[again, again + 1, LONG - 1],
    ]
    for (const since of stills) {
      expect(Math.max(...twitching(since)), String(since)).toBeLessThan(0.5)
      expect(rest(since).bounce).toBeLessThan(0.5)
    }
    expect(Math.max(...twitching(HUSH))).toBe(0)
    expect(restAt(null, 12).twitches(0, 1)).toBe(0)
    expect(restAt(null, 12).bounce).toBe(0)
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
