import { describe, expect, it } from "vitest"
import { roomsFreeOn } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { STORY_BEATS } from "@/src/sim/stories/list"
import { startTalk } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { DAY, HOUR, minutesOf } from "../saturday"
import { standingAt } from "./playing"

/*
 * The day of each beat of a story, until the evening, with a player who gives rooms and leaves
 * undone whatever else is wanted. Whatever comes of that, each state has to be one that can be
 * saved, and sent to a friend.
 */

/** The state before a step, with the player beside whoever waits for a room. */
const served = (state: GameState): GameState => {
  const [{ id, talk, away, inBed }] = state.players
  if (talk || away || inBed !== undefined) return state
  const waiting = state.guests.find(
    ({ plan, answer, early, plumber }) =>
      plan === "wait" && answer !== "told" && !early && !plumber,
  )
  if (!waiting) return state
  const [room] = roomsFreeOn(world, state, todayOf(state, CONFIG), CONFIG)
  if (!room) return state
  const keys = { ...state.keys, [room]: { kind: "player", id } as const }
  const beside = standingAt({ ...state, keys }, waiting.place)
  return startTalk(beside, id, waiting.id, state.step, CONFIG)
}

const isAtEase = ({ plan, doing, room, wants, asks }: Guest) =>
  plan === "stay" &&
  (doing === undefined || doing === "reading") &&
  room !== null &&
  !wants &&
  !asks

/** The same with a wish of everybody who is in their room and has none, as if they had called. */
const wanting = (state: GameState): GameState => {
  if (!state.guests.some(isAtEase)) return state
  const calledAt = Math.floor(minutesOf(state))
  const wants = { what: "towel", since: state.step } as const
  const guests = state.guests.map((guest) =>
    isAtEase(guest) ? { ...guest, wants, calledAt } : guest,
  )
  return { ...state, guests }
}

/** What there is of it at the first step whose state can't be saved, or nothing. */
const firstRefused = (start: GameState): string | undefined => {
  const evening = Math.floor(minutesOf(start) / DAY) * DAY + 20 * HOUR
  let state = start
  while (minutesOf(state) < evening) {
    state = tick(world, served(wanting(state)), {})
    if (stateOf(state, world) !== state) {
      const minute = Math.floor(minutesOf(state) % DAY)
      return `at ${Math.floor(minute / HOUR)}:${minute % HOUR}`
    }
  }
}

describe("the day of a story with all that is asked left undone", () => {
  const beats = STORY_BEATS.map(({ id }) => id)
  it.each(beats)("can be saved all the time: %s", (event) => {
    const start = laterDay(world, { seed: 5, players: ["ann"], event })
    expect(stateOf(start, world)).toBe(start)
    expect(firstRefused(start)).toBeUndefined()
  })
})
