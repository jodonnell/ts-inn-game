import { expect, it } from "vitest"
import { readSaveCode, writeSaveCode } from "@/src/save/code"
import { todayOf } from "@/src/sim/clock"
import { bedIdOf } from "@/src/sim/betterBeds"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { innItemsIn } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { neglectedGame } from "./neglected"
import { wellPlayedGame } from "./wellPlayed"

/** The days on which codes are made, counted from 0 as `todayOf` does. */
const DAYS = [0, 1, 2, 4, 5, 6, 9]

/** Some states of each of those days. */
function* momentsOf(game: Generator<GameState>): Generator<GameState> {
  let next = 0
  for (const state of game) {
    const day = todayOf(state, CONFIG)
    if (day > Math.max(...DAYS)) return
    if (state.step < next || !DAYS.includes(day)) continue
    next = state.step + 30 * CONFIG.stepsPerSecond
    yield state
  }
}

const codeOf = async (state: GameState) => (await writeSaveCode(state))!

/** The state a few seconds later, in which nobody plays. */
const later = (state: GameState) => {
  let now = state
  for (let i = 0; i < 5 * CONFIG.stepsPerSecond; i += 1)
    now = tick(innWorld, now, {})
  return now
}

/** It looks at them all, and gives how much there was at the most. */
const lookAt = async (game: Generator<GameState>) => {
  const most = { guests: 0, mud: 0, takenBefore: 0 }
  const days = new Set<number>()
  for (const state of momentsOf(game)) {
    const code = await codeOf(state)
    const read = await readSaveCode(code)
    expect(read).toStrictEqual({ ok: true, state })
    const day = todayOf(state, CONFIG)
    if (read.ok && !days.has(day))
      expect(later(read.state)).toStrictEqual(later(state))
    days.add(day)
    most.guests = Math.max(most.guests, state.guests.length)
    most.mud = Math.max(most.mud, state.mud.length)
    most.takenBefore = state.takenBefore
  }
  expect([...days]).toEqual(DAYS)
  return most
}

/** Each step of ten days is played, which takes long. */
const TIMEOUT = 300_000

it(
  "gives back each game of ten days in which players see to everything",
  async () => {
    const most = await lookAt(wellPlayedGame(3))
    // As much as is paid for some nights in every room that there is at first
    const { roomPrices } = CONFIG
    const night = Object.keys(innWorld.guestRooms).reduce(
      (sum, room) => sum + roomPrices[room],
      0,
    )
    expect(most.takenBefore).toBeGreaterThan(2 * night)
  },
  TIMEOUT,
)

it(
  "gives back one of ten days of a full inn too, with mud that nobody mops up",
  async () => {
    // Of 7 such games, the one with the most to save
    const most = await lookAt(neglectedGame(13))
    expect(most.guests).toBeGreaterThan(Object.keys(innWorld.guestRooms).length)
    // More than two guests leave, though none lies over another
    expect(most.mud).toBeGreaterThan(2 * CONFIG.mudPatches)
  },
  TIMEOUT,
)

/** All that an inn can buy. */
const ALL_BOUGHT: Partial<GameState> = {
  innOwns: [
    ...innItemsIn(CONFIG),
    ...Object.keys(innWorld.guestRooms).map(bedIdOf),
  ],
  ...{ kitchen: { opensOn: 0 }, bar: { opensOn: 0 } },
}

it(
  "gives back one of ten days of an inn that has bought all there is, too",
  async () => {
    // Of 6 such games, the one with the most to save. In one other a storm brings more
    // people to the desk than there is floor for in their line.
    await lookAt(neglectedGame(3, ALL_BOUGHT))
  },
  TIMEOUT,
)
