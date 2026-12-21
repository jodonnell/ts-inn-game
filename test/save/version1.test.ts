import { describe, expect, it } from "vitest"
import { readSaveCode } from "@/src/save/code"
import { readSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { frozenTick } from "../sim/frozen"
import { inOneInn } from "./inOneInn"
import { saidAnew } from "./saidAnew"
import saves from "./version1.json"

/*
 * Games saved by version 1, which was the first one out, just as it wrote them.
 * They can't be made again, so never change them: people still have such ones.
 */

/** A save code of version 1, of a game with a friend. */
const CODE =
  "INN1-eJx1kV1rwjAUhv_Le32EpHY6czc2ZB84tjHmmHgRbZTStClNqhbJfx9prciGd-czz3veHLFTlU1NAcEJ1kmnII6wTpUQfBwTSi2baWVyCEaoZJGEkHd1VVmIxRFpAoGSo62u2xdyWUJAm9WqAeEAMRkxRmgg-CRizBOc1FmY3NbKOghYIzOVDLqUoNNCQWCfaj2XqYP31IOi_6DKmHwQdaQ4YifUMGYtam-q7KmAYH5J2KQHV1fKhuWVSgY8BIkJNFfVqpsOs9S2o-ttrWR2ub6R2p4HOPeekKmmBbX6eBAq1xmo13vKPSGvE4jFkjo7Lmz9Y8t1g_moPzsa30RBX6llESwM9nVIiKLWmpCbnUrOgrUxWUgZYa9cf6dNi7WaBVmtbaVsclW0ypaesJV5-J73l-HX-Octmn3Hn5OP-f3o8fn24XV6B_8L8h65ZQ"

const BEDS = {
  "bed-1": { done: true, work: 0 },
  "bed-2": { done: true, work: 0 },
}
const open = (save: object) => {
  const read = readSave(JSON.stringify(save))
  if (!read.ok) throw new Error(`It doesn't open: ${read.problem}`)
  return read.state
}
const goOn = (state: GameState, inputs: Inputs = {}, steps = 1) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = frozenTick(innWorld, now, inputs)
  return now
}
const MINUTE = 60 * CONFIG.stepsPerSecond

const all = Object.entries(saves)
const inScene = all.filter(([, { state }]) => state.playFrom === null)
const inPlay = all.filter(([, { state }]) => state.playFrom !== null)

describe.each(inPlay)("a game of version 1, %s", (_, save) => {
  const read = readSave(JSON.stringify(save))
  const state = read.ok ? read.state : null

  it("still opens, with nothing lost but the leak, and nothing on the floors", () => {
    const { guests, players } = save.state
    const isBack = ({ plan }: (typeof guests)[number]) =>
      plan === "return" || plan === "complain"
    expect(read).toEqual({
      ok: true,
      // All are put in the one inn, as for a save of version 2.
      state: saidAnew(
        inOneInn({
          ...save.state,
          fixtures: BEDS,
          // Whoever came back from the leak goes there again, and nobody hears more.
          guests: guests.map((guest) => ({
            // Of the leak, which is no more, so it doesn't count against anyone.
            ...{ ...guest, asked: false, wrong: null },
            // Nor does any wait before this. Who has no room is yet to be greeted.
            waited: guest.room === null ? null : 0,
            ...(isBack(guest) && { plan: "walk" }),
          })),
          players: players.map((player) =>
            "talk" in player && player.talk?.line === "complaint"
              ? { ...player, talk: undefined }
              : player,
          ),
          litter: {
            ...{ "towels-1": false, "pillow-1": false },
            ...{ "bottle-1": false, "tray-1": false },
          },
          // It tells nothing of a guest who settled in, or left, by the old rules.
          report: guests.every(({ plan }) => plan === "stay") ? null : 0,
        }),
      ),
      ...("game" in save && { game: save.game }),
    })
  })

  it("goes on for a minute", () => {
    let now: GameState = state!
    for (let i = 0; i < MINUTE; i += 1) {
      now = frozenTick(innWorld, now)
      expect(stateOf(now, innWorld)).toBe(now)
    }
  })
})

describe.each(inScene)("a game of version 1, %s", (_, save) => {
  const state = open(save)

  it("has Room 2 to make up, as in a new game and as the texts say", () => {
    const { fixtures, litter } = createGame(innWorld, {
      ...{ seed: 1, players: ["p1"] },
    })
    expect(state).toEqual(
      inOneInn({
        ...save.state,
        ...{ fixtures, litter, report: 0 },
        guests: save.state.guests.map((guest) => ({
          ...{ ...guest, asked: false, wrong: null, waited: null },
        })),
      }),
    )
    expect(fixtures["bed-2"]).toEqual({ done: false, work: 0 })
    expect(Object.values(litter)).toEqual([true, true, true, true])
  })

  it("goes on for a minute, into play", () => {
    const later = goOn(state, {}, MINUTE)
    expect(later.playFrom).not.toBeNull()
    expect(stateOf(later, innWorld)).toBe(later)
  })
})

it("has saves of version 1 from the opening scene, alone and together", () => {
  expect(inScene).toHaveLength(2)
})

describe("a guest who was given room 2 while it leaked", () => {
  it.each([
    "alone, as the guest walks to room 2",
    "alone, as the guest looks at the leak",
    "alone, as the guest goes back",
    "alone, as the guest complains",
    "alone, with the other key for who complains",
    "together, as the guest complains",
  ] as const)("finds it fine and stays, %s", (name) => {
    const state = open(saves[name])
    const { guests, players, keys } = goOn(state, {}, MINUTE)
    expect(guests).toMatchObject([
      { plan: "stay", room: "room-2", moved: false, looked: 0 },
    ])
    // Nobody still hears about the leak, and all have what they had.
    expect(players.filter(({ talk }) => talk)).toEqual([])
    expect(keys).toEqual(saves[name].state.keys)
  })

  it("finds it fine even if the leak was contained, or half so", () => {
    const save = saves["alone, as the guest complains"]
    for (const leak of [
      { done: true, work: 0 },
      { done: false, work: 159 },
    ]) {
      const fixtures = { ...save.state.fixtures, "leak-1": leak }
      const state = open({ ...save, state: { ...save.state, fixtures } })
      expect(state.fixtures).toEqual(BEDS)
      expect(goOn(state, {}, MINUTE).guests).toMatchObject([{ plan: "stay" }])
    }
  })

  it("is left as they are in room 1", () => {
    const { guests } = open(saves["alone, with the guest in room 1"])
    expect(guests).toMatchObject([{ plan: "stay", room: "room-1" }])
  })
})

it("has whoever was busy with the leak free to walk and do other things", () => {
  const state = open(saves["together, as one talks and one works on the leak"])
  const p2 = { ...NO_INPUT, interactHeld: true }
  const holding = goOn(state, { p2 }, 100)
  expect(holding.players[1].place).toEqual(state.players[1].place)
  expect(holding.fixtures).toEqual(BEDS)
  const released = goOn(holding, { p2: { ...NO_INPUT, moveX: -1 } }, 5)
  expect(released.players[1]).not.toHaveProperty("workIn")
  expect(released.players[1].place.x).toBeLessThan(state.players[1].place.x)
})

it("still reads a code of version 1", async () => {
  const save = saves["together, as the guest will wait"]
  expect(await readSaveCode(CODE)).toEqual({
    ...readSave(JSON.stringify(save)),
    ok: true,
  })
})

describe("the report, which version 1 didn't have", () => {
  /** The same game a while later, once somebody has cleaned all the floors. */
  const cleaned = (name: keyof typeof saves) =>
    goOn({ ...goOn(open(saves[name]), {}, MINUTE), mud: [] }, {}, MINUTE)

  it.each([
    "alone, with the guest in room 1",
    "alone, while cleaning up",
    "alone, after the guest has gone",
    "together, at the end",
  ] as const)("never comes if the guest was seen to already: %s", (name) => {
    const { report, players } = cleaned(name)
    expect(report).toBeNull()
    for (const player of players) expect(player).not.toHaveProperty("reads")
  })

  it("comes in a game that is still going", () => {
    const { report, players } = cleaned("alone, as the guest walks to room 2")
    expect(report).toEqual({
      ...{ earned: 50, undone: [] },
      stay: { stars: 4, reasons: [] },
    })
    expect(players[0].reads).toBe(0)
  })
})
