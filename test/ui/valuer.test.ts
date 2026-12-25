import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Valuer } from "@/src/sim/state"
import { VALUER_LINES } from "@/src/sim/valuer"
import { hudOf } from "@/src/ui/hud"
import { valuersDay } from "../sim/valuersDay"

const state = valuersDay(undefined, ["ann", "bob"])
const { goods = [], guestRooms, desk } = world
const by = { kind: "valuer", id: "valuer" } as const

/** Ann in front of the desk with him, and Bob in the hallway. */
const withHim = (here: Partial<Valuer["here"]>): GameState => ({
  ...state,
  bags: {},
  players: state.players.map((each, i) => ({
    ...each,
    place: i === 0 ? desk : guestRooms["room-1"].hallwayEntrance,
  })),
  valuer: {
    ...state.valuer!,
    here: { place: desk, stop: goods.length - 1, began: 0, ...here },
  },
})
const hudFor = (now: GameState, id = "ann") =>
  hudOf(world, { previous: now, current: now, alpha: 1 }, id, CONFIG)!

describe("the valuer, beside a player", () => {
  it("is marked and hinted at, to be shown round", () => {
    const hud = hudFor(withHim({}))
    expect(hud).toMatchObject({ tap: { kind: "showRound" }, marks: [by] })
    expect(hudFor(withHim({ toured: true })).marks).toEqual([])
  })

  it("has what he says over his head, for who sees him", () => {
    const line = VALUER_LINES.lists[0]
    const now = withHim({ says: { line, since: state.step } })
    expect(hudFor(now).saying).toMatchObject([{ by, line }])
    expect(hudFor(now, "bob").saying).toEqual([])
  })

  it("is heard all over the inn as he comes, through the door towards him", () => {
    const says = { line: VALUER_LINES.announces, since: state.step }
    const [said, ...others] = hudFor(withHim({ says }), "bob").saying
    expect(said).toMatchObject({ by, line: says.line })
    expect(said.door).toBeDefined()
    expect(others).toEqual([])
  })
})
