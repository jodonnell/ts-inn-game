import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { LooseBoard } from "@/src/sim/disrepair"
import { interactionsOf } from "@/src/sim/interaction"
import { jobsIn } from "@/src/sim/jobs"
import { isNear } from "@/src/sim/reach"
import type { GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { holdAt, innWith, run, spotsIn, workAt } from "./chores"
import { at, DAY } from "./saturday"

const { workSteps } = CONFIG.board
const { webs, boards: allMended } = dusted(world)
const tidy = (places: Record<string, Place>, change: Partial<GameState> = {}) =>
  innWith(places, { webs, ...change })

const ROOM = "hallway"
const all = world.rooms[ROOM].boards!
const broken = all.filter(({ kind }) => kind !== "mended")
const [board] = broken
const spotFor = ({ id }: LooseBoard) =>
  spotsIn(ROOM).find((place) => holdAt(tidy({ ann: place }))?.id === id)!
const BY_BOARD = spotFor(board)
const isBroken = (state: GameState, { id }: LooseBoard = board) =>
  jobsIn(world, state, ROOM, CONFIG).some((job) => job.id === id)

it("is repaired only from right beside it, so that it is seldom in the way", () => {
  const near = spotsIn(ROOM).filter(
    (place) => holdAt(tidy({ ann: place }))?.type === "board",
  )
  expect(near.length).toBeGreaterThan(0)
  const { boards = [] } = world.rooms[ROOM]
  for (const place of near) {
    const isBeside = (each: LooseBoard) =>
      each.isTucked ?? isNear(place, each, CONFIG.board.reach)
    expect(boards.some(isBeside)).toBe(true)
  }
  // Few are where nobody gets beside them.
  const tucked = boards.filter(({ isTucked }) => isTucked)
  expect(tucked.length).toBeLessThan(boards.length / 4)
  expect(CONFIG.board.reach).toBeLessThan(CONFIG.reach / 2)
})

describe("a broken floorboard", () => {
  it("is repaired by who holds E long enough, and no other is", () => {
    const from = tidy({ ann: BY_BOARD })
    expect(holdAt(from)).toMatchObject({ id: board.id, type: "board" })
    expect(isBroken(workAt(from, ["ann"], workSteps - 1))).toBe(true)
    const after = workAt(from, ["ann"], workSteps)
    expect(isBroken(after)).toBe(false)
    expect(holdAt(after)?.id).not.toBe(board.id)
    const others = broken.filter(({ id }) => id !== board.id)
    expect(others.every((other) => isBroken(after, other))).toBe(true)
  })

  it("takes two half as long, and is as it was once it is left", () => {
    const both = tidy({ ann: BY_BOARD, bob: BY_BOARD })
    const steps = Math.ceil(workSteps / 2)
    expect(isBroken(workAt(both, ["ann", "bob"], steps - 1))).toBe(true)
    expect(isBroken(workAt(both, ["ann", "bob"], steps))).toBe(false)
    const begun = workAt(tidy({ ann: BY_BOARD }), ["ann"], 5)
    expect(begun.boards).toEqual({ [board.id]: { work: 5 } })
    expect(run(begun, 5, () => ({})).boards).toEqual({})
  })

  it("takes half as long with a good hammer, which mends none by itself", () => {
    const innOwns = ["goodHammer"] as const
    const from = tidy({ ann: BY_BOARD }, { innOwns })
    const steps = Math.ceil(workSteps / 2)
    expect(holdAt(from)?.workSteps).toBe(steps)
    expect(isBroken(workAt(from, ["ann"], steps - 1))).toBe(true)
    const after = workAt(from, ["ann"], steps)
    expect(after.boards).toEqual({ [board.id]: "mended" })
    expect(run(from, 5, () => ({})).boards).toEqual({})
  })

  it("is good for ever after", () => {
    const after = workAt(tidy({ ann: BY_BOARD }), ["ann"], workSteps)
    const later = run(at(after, 9 * DAY), 3, () => ({}))
    expect(later.boards).toEqual({ [board.id]: "mended" })
    expect(isBroken(later)).toBe(false)
  })

  it("is no work if somebody mended it long ago", () => {
    const mended = all.filter(({ kind }) => kind === "mended")
    expect(mended.length).toBeGreaterThan(0)
    const state = tidy({ ann: BY_BOARD })
    expect(mended.some((each) => isBroken(state, each))).toBe(false)
  })

  it.each(Object.keys(world.rooms).filter((name) => world.rooms[name].boards))(
    "can be repaired, each one of them in %s",
    (name) => {
      const places = spotsIn(name)
      const left = world.rooms[name].boards!.filter(({ id, kind }) => {
        if (kind === "mended") return false
        const { [id]: _, ...boards } = allMended
        void _
        return !places.some(
          (place) => holdAt(tidy({ ann: place }, { boards }))?.id === id,
        )
      })
      expect(left).toEqual([])
    },
  )

  it("is never in the way of a tap", () => {
    for (const place of Object.keys(world.rooms).flatMap(spotsIn)) {
      const state = tidy({ ann: place })
      const { tap, hold } = interactionsOf(
        ...([world, state, state.players[0], CONFIG] as const),
      )
      if (tap) expect(hold?.type, tap.kind).not.toBe("board")
    }
  })

  it("is so in a save, and so is one that is being repaired", () => {
    const from = tidy({ ann: BY_BOARD })
    for (const steps of [5, workSteps]) {
      const state = workAt(from, ["ann"], steps)
      const read = readSave(writeSave(state))
      expect(read.ok && read.state.boards).toEqual(state.boards)
    }
  })

  it("can only be a broken one of the inn, repaired no more than there is to do", () => {
    const after = workAt(tidy({ ann: BY_BOARD }), ["ann"], workSteps)
    const read = (boards: unknown) => stateOf({ ...after, boards }, world)
    expect(read(after.boards)).toEqual(after)
    const old = all.find(({ kind }) => kind === "mended")!
    for (const boards of [
      { "board-nowhere-0": "mended" },
      { [old.id]: "mended" },
      { [board.id]: { work: 0 } },
      { [board.id]: { work: workSteps } },
      { [board.id]: "loose" },
      [],
    ])
      expect(read(boards), JSON.stringify(boards)).toBeNull()
  })
})
