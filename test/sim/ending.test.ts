import { describe, expect, it } from "vitest"
import { minuteOfDayAt } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import {
  ENDING_PARTS,
  endingAt,
  endingStartOf,
  isCutToBlack,
  isEndingOver,
  isLookingOn,
  TITLE,
} from "@/src/sim/ending"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { OVER, SERVED, startOf } from "../ending"
import { HOUR } from "./saturday"

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const FIRST = startOf("headlights")
const WAITS = CONFIG.ending.waits
/** A game whose play began at some step, so many steps into play. */
const after = (
  played: number,
  playFrom = 0,
  visit: GameState["visit"] = {
    served: SERVED.visit.served + playFrom,
  },
): GameState => ({ ...game, playFrom, step: playFrom + played, visit })
const partsFrom = (part: (typeof ENDING_PARTS)[number]) =>
  ENDING_PARTS.slice(ENDING_PARTS.indexOf(part))

describe("the ending of the first day", () => {
  it("begins at 8 PM, and its parts follow one another", () => {
    expect(minuteOfDayAt(FIRST)).toBe(20 * HOUR)
    expect(endingAt(after(FIRST - 1))).toBeNull()
    const seen = Array.from(
      { length: OVER - FIRST },
      (_, i) => endingAt(after(FIRST + i))!.part,
    )
    expect(seen.filter((part, i) => part !== seen[i - 1])).toEqual([
      ...ENDING_PARTS,
    ])
    expect(endingAt(after(OVER))).toBeNull()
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
        steps: { ...CONFIG.ending.steps, comesIn: 40 },
      },
    }
    const start = endingStartOf("comesIn", SERVED, config)
    expect(endingAt(after(start + 10), 0, config)).toEqual({
      ...{ part: "comesIn", seconds: 0.5, share: 0.25 },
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
      isLookingOn(after(startOf(part))),
    )
    expect(looksOn).toEqual(partsFrom("quiet"))
  })

  it("waits for them to have the key, for so long and no longer", () => {
    const partAt = (played: number, visit: GameState["visit"]) =>
      endingAt(after(played, 0, visit))?.part
    const asks = startOf("asks")
    expect(partAt(asks + WAITS.unanswered - 1, null)).toBe("asks")
    // Whoever has been answered waits for longer.
    const told = asks + WAITS.unanswered - 1
    expect(partAt(told + WAITS.answered - 1, { told })).toBe("asks")
    // All that comes after it comes as soon as they have it.
    for (const served of [asks, told]) {
      const visit = { served }
      expect(partAt(served, visit)).toBe("looks")
      const rest = OVER - startOf("looks")
      expect(partAt(served + rest - 1, visit)).toBe(ENDING_PARTS.at(-1))
      expect(isEndingOver(after(served + rest - 1, 0, visit))).toBe(false)
      expect(isEndingOver(after(served + rest, 0, visit))).toBe(true)
    }
    // A game in which nobody ever got it is past it.
    const never = after(asks + WAITS.unanswered + 1, 0, null)
    expect(endingAt(never)).toBeNull()
    expect(isEndingOver(never)).toBe(true)
  })

  it("has the title in black, a word at a time, each with a part of its own", () => {
    const black = ENDING_PARTS.filter((part) =>
      isCutToBlack(after(startOf(part))),
    )
    expect(black).toEqual(["black", ...TITLE.map(({ part }) => part)])
    expect(black).toEqual(partsFrom("black"))
  })
})
