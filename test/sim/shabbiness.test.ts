import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { minutesAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { stepShabbiness } from "@/src/sim/shabbiness"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { dusted } from "../dusted"
import { innWorld as world } from "@/src/sim/rooms"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR } from "./saturday"
import { asleepSince, awakeSince, outOfBed } from "./tired"

const { every, looks } = CONFIG.shabby
const ROOM = "room-3"
const ID = "sleeper-room-3-1"
const HERE = world.guestRooms[ROOM].guestDestination
const game = createGame(world, { seed: 1, players: ["ann"] })
const sleeper = game.guests.find(({ id }) => id === ID)!
/** One who reads in bed all day. */
const reads: Guest = {
  ...{ ...outOfBed(sleeper), doing: "reading", busyUntil: 2 * DAY },
  ...{ ...awakeSince(CONFIG.startMinute), place: HERE },
}
const good = dusted(world)
const inn = (guest: Guest, change: Partial<GameState> = {}): GameState =>
  at(
    {
      ...{ ...game, mud: [], guests: [guest] },
      keys: Object.fromEntries(
        Object.keys(game.keys).map((room) => [
          room,
          room === ROOM ? { kind: "guest", id: ID } : "rack",
        ]),
      ),
      ...change,
    },
    10 * HOUR,
  )

/** The guest after so many looks around, with nothing else going on. */
const after = (count: number, start: GameState, begin = 0): Guest => {
  let state = start
  for (let i = begin; i < begin + count; i += 1) {
    const guests = stepShabbiness(
      world,
      { ...state, step: (i + 1) * every },
      CONFIG,
    )
    state = { ...state, guests }
  }
  return state.guests[0]
}

describe("a guest around cobwebs and broken floorboards", () => {
  it("is less happy for the two together, once, after long enough", () => {
    const { sawCobwebs, sawBrokenFloor } = CONFIG.stars
    expect(Math.max(sawCobwebs, sawBrokenFloor)).toBeLessThan(0)
    const before = after(looks - 1, inn(reads))
    expect(happinessOf(before)).toBe(happinessOf(reads))
    for (const count of [looks, 3 * looks]) {
      const guest = after(count, inn(reads))
      expect(happinessOf(guest)).toBe(
        happinessOf(reads) + Math.min(sawCobwebs, sawBrokenFloor),
      )
      expect(stayOf(guest)?.reasons).toEqual(["sawCobwebs", "sawBrokenFloor"])
    }
  })

  it("minds only what there is", () => {
    const { webs, boards } = good
    expect(stayOf(after(looks, inn(reads, { webs })))?.reasons).toEqual([
      "sawBrokenFloor",
    ])
    expect(stayOf(after(looks, inn(reads, { boards })))?.reasons).toEqual([
      "sawCobwebs",
    ])
    expect(after(3 * looks, inn(reads, good))).toEqual(reads)
  })

  it("needn't be around them all at once", () => {
    const half = Math.ceil(looks / 2)
    const some = after(half, inn(reads))
    const rested = after(looks, inn(some, good))
    expect(rested).toEqual(some)
    expect(stayOf(after(looks - half, inn(rested)))?.reasons).toHaveLength(2)
  })

  it("minds what is near in their room, and not what is over a wall", () => {
    const elsewhere = (all: Record<string, unknown>, own: string) =>
      Object.fromEntries(Object.entries(all).filter(([id]) => id.includes(own)))
    const near = {
      webs: elsewhere(good.webs, `web-${ROOM}-`) as GameState["webs"],
      boards: elsewhere(good.boards, `board-${ROOM}-`) as GameState["boards"],
    }
    expect(after(looks, inn(reads, near))).toEqual(reads)
  })

  it("minds nothing asleep, out, or drunk", () => {
    const others: readonly Guest[] = [
      { ...reads, ...asleepSince(CONFIG.startMinute) },
      { ...reads, plan: "out" },
      { ...reads, tipsy: {} },
    ]
    for (const guest of others) expect(after(looks, inn(guest))).toEqual(guest)
  })

  it("minds nothing during the opening scene", () => {
    const start = inn(reads, { playFrom: null })
    expect(after(3 * looks, start)).toEqual(reads)
  })

  it("takes hours, so that there is time to see to it", () => {
    const takes = minutesAt(looks * every, CONFIG) - minutesAt(0, CONFIG)
    expect(takes).toBeGreaterThanOrEqual(3 * HOUR)
    expect(takes).toBeLessThanOrEqual(8 * HOUR)
  })

  it("is so as the game goes on, and in a save", () => {
    let state = inn(reads)
    for (let i = 0; i < 2 * every; i += 1) state = frozenTick(world, state)
    const [guest] = state.guests
    expect(guest).toMatchObject({ nearWebs: 2, nearBoards: 2 })
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.guests).toEqual(state.guests)
    const isTaken = (change: object) =>
      stateOf({ ...state, guests: [{ ...guest, ...change }] }, world) !== null
    expect(isTaken({ nearWebs: undefined, sawCobwebs: true })).toBe(true)
    for (const wrong of [
      { sawCobwebs: true },
      { sawBrokenFloor: true },
      { nearWebs: 0 },
      { nearBoards: looks },
      { nearWebs: undefined, sawCobwebs: false },
    ])
      expect(isTaken(wrong), JSON.stringify(wrong)).toBe(false)
  })
})
