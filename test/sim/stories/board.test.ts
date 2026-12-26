import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { BOARD, boardIn, pinnedIn } from "@/src/sim/stories/board"
import type { BeatId, DeedId } from "@/src/sim/stories/memory"
import { settle } from "@/src/sim/settle"
import { middleOf } from "@/src/sim/world"
import { innAt, playedUntil, standingAt } from "./playing"

const { first, every } = CONFIG.stories.board.postcards
type Past = readonly (readonly [BeatId, ...DeedId[]])[]
const upTo = (ending: DeedId, ...more: Past): Past => [
  ...([["affair-1"], ["affair-2", "lied"], ["affair-3", ending]] as const),
  ...more,
]
const LIED = upTo("secret", ["affair-4-secret"], ["affair-5-secret", "lied"])
const HINTED = upTo(
  "secret",
  ["affair-4-secret"],
  ["affair-5-secret", "hinted"],
)
const TOLD = upTo("told", ["affair-4-told"], ["affair-5-told"])
const COLLIDED = upTo("collided", ["affair-4-collided"], ["affair-5-collided"])

/** The inn so many days after the last beat of the affair. */
const inn = (past: Past, days: number): GameState => {
  const day = 30
  const state = innAt(11 * 60, { past, day })
  const { beats } = state.stories!
  const later = day - days - beats.at(-1)!.day
  return {
    ...state,
    stories: {
      beats: beats.map((beat) => ({ ...beat, day: beat.day + later })),
    },
  }
}

describe("the board behind the desk", () => {
  it("is empty until a story has left something", () => {
    expect(pinnedIn(innAt(11 * 60), CONFIG)).toEqual([])
    expect(pinnedIn(inn(LIED, first - 1), CONFIG)).toEqual([])
  })

  it.each([[LIED], [HINTED], [TOLD], [COLLIDED]])(
    "gets a postcard now and then once the affair is over",
    (past) => {
      const at = (days: number) => pinnedIn(inn(past, days), CONFIG)
      expect(at(first)).toHaveLength(1)
      expect(at(first + every)).toHaveLength(2)
      // Each says something else, and there is an end to them.
      const all = at(first + 10 * every)
      expect(new Set(all.map(({ line }) => line)).size).toBe(all.length)
      expect(all.length).toBeLessThan(5)
      for (const { line } of all) expect(DIALOGUE[line].choices).toEqual([])
    },
  )

  const state = inn(TOLD, first)
  const { x, y } = middleOf(boardIn(world)!)
  const near = standingAt(state, { x: x + CONFIG.unitsPerTile, y })
  const [ann] = near.players
  const tapOf = (now: GameState) =>
    interactionsOf(world, now, now.players[0], CONFIG).tap

  it("can be read there, if there is anything on it", () => {
    expect(boardIn(world)).toBeDefined()
    expect(tapOf(near)).toEqual({ kind: "readBoard" })
    expect(
      tapOf(standingAt(innAt(11 * 60), near.players[0].place))?.kind,
    ).not.toBe("readBoard")
    expect(stateOf(near, world)).toBe(near)
    const did = [{ kind: "readBoard" }] as const
    const read = {
      ...near,
      ...settle(world, near, [{ player: ann, did, worked: null }], CONFIG),
      step: near.step + 1,
    }
    const [{ line }] = pinnedIn(near, CONFIG)
    expect(read.players[0].talk).toMatchObject({ guest: BOARD, line })
    expect(stateOf(read, world)).toBe(read)
    // It is over by itself.
    playedUntil(read, ({ players }) => !players[0].talk, 60)
  })
})
