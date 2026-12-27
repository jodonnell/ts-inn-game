import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { BOARD, boardIn, pinnedIn } from "@/src/sim/stories/board"
import type { StoryStep } from "@/src/sim/stories/story"
import { settle } from "@/src/sim/settle"
import { middleOf } from "@/src/sim/world"
import { innAt, playedUntil, standingAt } from "./playing"

/** The inn a few days after Lyle has left for good, with his comb behind. */
const inn = (past: readonly StoryStep[] = [["sally-5-leaves"]]): GameState =>
  innAt(11 * 60, { past, day: 30 })

describe("the board behind the desk", () => {
  it("is empty until a story has left something", () => {
    expect(pinnedIn(innAt(11 * 60), CONFIG)).toEqual([])
    const [{ line }] = pinnedIn(inn(), CONFIG)
    expect(DIALOGUE[line].choices).toEqual([])
  })

  const state = inn()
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
