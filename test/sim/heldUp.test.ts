import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { minutesAt, MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { stepHeldUp } from "@/src/sim/stepEnding"
import { tick } from "@/src/sim/tick"
import { partyNight, singerOf } from "./party"
import { fitting } from "./tired"

const { phone, singing, answerSteps } = CONFIG
const SINCE = 20
const lastsUntil = (steps: number) => SINCE + steps - 5
const start = createGame(innWorld, { seed: 1, players: ["ann"] })
const caller = start.guests.find(({ wasHere }) => wasHere)!
const withGuest = (state: GameState, changed: Guest): GameState => ({
  ...state,
  guests: state.guests.map((each) => (each.id === changed.id ? changed : each)),
})
const awake = fitting({ ...caller, doing: "reading" } as const)

/** The phone, about to stop ringing */
const ringing = (): GameState => ({
  ...withGuest(start, awake),
  step: lastsUntil(stepsIn(phone.ringMinutes, CONFIG)),
  phone: {
    ...start.phone,
    day: Math.floor(minutesAt(0, CONFIG) / MINUTES_PER_DAY),
    calls: [{ at: 600, by: caller.id, what: "towel" }],
    rings: { by: caller.id, since: SINCE },
  },
})
/** Somebody whose towel is about to be late */
const waiting = (): GameState => ({
  ...withGuest(start, {
    ...{ ...awake, calledAt: 0 },
    wants: { what: "towel", since: SINCE },
  }),
  step: lastsUntil(stepsIn(phone.lateAfter, CONFIG)),
})
/** A player who has just greeted somebody */
const greeting = (): GameState => ({
  ...{ ...start, step: lastsUntil(answerSteps) },
  players: start.players.map((player) => ({
    ...player,
    said: { choice: "goodMorning", since: SINCE },
  })),
})
/** Somebody drunk who is about to sing again */
const singingAgain = (): GameState => {
  let home = partyNight(innWorld, { players: ["ann"] })
  // On their way along the hallway
  for (let i = 0; i < 350; i += 1) home = tick(innWorld, home, {})
  const { from: again } = singing.again.after
  const { says: _, ...singer } = singerOf(home)
  void _
  const hushed = home.step - again + 5
  return withGuest(home, { ...singer, tipsy: { hushed, again } })
}

it.each([
  ["the phone rings", ringing],
  ["a guest waits for a towel", waiting],
  ["a player greets somebody", greeting],
  ["a guest is quiet for a while", singingAgain],
])("is a state that can be all the while, also as %s", (_, begin) => {
  let state = begin()
  expect(stateOf(state, innWorld)).not.toBeNull()
  for (let i = 0; i < CONFIG.ending.steps.children; i += 1) {
    state = stepHeldUp(state, {}, CONFIG)
    expect(stateOf(state, innWorld), `after ${i} steps`).not.toBeNull()
  }
})
