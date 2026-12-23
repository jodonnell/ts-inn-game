import { describe, expect, it } from "vitest"
import { minuteOfDayAt } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import {
  ENDING_PARTS,
  endingAt,
  endingOverAt,
  endingStartOf,
  isCutToBlack,
  isLookingOn,
  TITLE,
} from "@/src/sim/ending"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { HOUR } from "./saturday"

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const FIRST = endingStartOf("headlights")
/** A game whose play began at some step, so many steps into play. */
const after = (played: number, playFrom = 0): GameState => ({
  ...{ ...game, playFrom, step: playFrom + played },
})
const partsFrom = (part: (typeof ENDING_PARTS)[number]) =>
  ENDING_PARTS.slice(ENDING_PARTS.indexOf(part))

describe("the ending of the first day", () => {
  it("begins at 8 PM, and its parts follow one another", () => {
    expect(minuteOfDayAt(FIRST)).toBe(20 * HOUR)
    expect(endingAt(after(FIRST - 1))).toBeNull()
    const seen = Array.from(
      { length: endingOverAt() - FIRST },
      (_, i) => endingAt(after(FIRST + i))!.part,
    )
    expect(seen.filter((part, i) => part !== seen[i - 1])).toEqual([
      ...ENDING_PARTS,
    ])
    expect(endingAt(after(endingOverAt()))).toBeNull()
  })

  it("goes by the steps of play, and not of the opening scene", () => {
    const [early, late] = [0, 700].map((playFrom) =>
      endingAt(after(FIRST + 12, playFrom)),
    )
    expect(early).toEqual(late)
    expect(endingAt({ ...after(FIRST), playFrom: null })).toBeNull()
  })

  it("tells how far into a part it is, also between two steps", () => {
    const config: Config = {
      ...CONFIG,
      ending: {
        ...CONFIG.ending,
        steps: { ...CONFIG.ending.steps, asks: 40 },
      },
    }
    const start = endingStartOf("asks", config)
    expect(endingAt(after(start + 10), 0, config)).toEqual({
      ...{ part: "asks", seconds: 0.5, share: 0.25 },
    })
    expect(endingAt(after(start + 9), 1, config)?.share).toBeCloseTo(0.25)
  })

  it("comes once in a game", () => {
    expect(endingAt(after(FIRST + CONFIG.stepsPerDay))).toBeNull()
  })

  it("is over for a game from before it, with somebody in bed by then", () => {
    const state = after(FIRST + 5)
    const [ann, bob] = state.players
    expect(
      endingAt({ ...state, players: [ann, { ...bob, inBed: 0 }] }),
    ).toBeNull()
  })

  it("has players look on once somebody has gone to get the kids", () => {
    const looksOn = ENDING_PARTS.filter((part) =>
      isLookingOn(after(endingStartOf(part))),
    )
    expect(looksOn).toEqual(partsFrom("quiet"))
  })

  it("has the title in black, a word at a time, each with a part of its own", () => {
    const black = ENDING_PARTS.filter((part) =>
      isCutToBlack(after(endingStartOf(part))),
    )
    expect(black).toEqual(["black", ...TITLE.map(({ part }) => part)])
    expect(black).toEqual(partsFrom("black"))
  })
})
