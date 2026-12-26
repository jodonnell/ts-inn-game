import { describe, expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { patienceOf } from "@/src/sim/personalities"
import { stepPhone } from "@/src/sim/phone"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Player } from "@/src/sim/state"
import { anyGuestOf, gameWith, IN_ROOM_1 } from "../ui/inn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const ANN: Player = { id: "ann", place: IN_ROOM_1 }
const BOB: Player = { id: "bob", place: IN_ROOM_1 }
const BOB_AWAY: Player = { ...BOB, away: true }
const { phone, forTwo } = CONFIG
/** On the first day on which it is harder. */
const NOON = forTwo.fromDay * DAY + 12 * HOUR

describe("how patient guests are with two players there", () => {
  const opening = anyGuestOf(gameWith({}))
  const patience = patienceOf(opening, CONFIG)
  const waiting = (players: readonly Player[], minutes = NOON): GameState =>
    at({ ...gameWith({}, { guests: [opening] }), players }, minutes)
  /** The state after so many steps in which nobody sees to the guest. */
  const after = (steps: number, start: GameState) => {
    let state = start
    for (let i = 0; i < steps; i += 1)
      state = frozenTick(world, state, {
        ...(start.players[1]?.away && {
          bob: {
            ...{ moveX: 0, moveY: 0, interactPressed: false },
            ...{ interactHeld: false, choice: null, away: "briefly" },
          },
        }),
      })
    return state
  }
  const goneIn = (start: GameState, steps: number) =>
    after(steps, start).guests[0].unanswered

  it("wears thin sooner than with one, but not at once", () => {
    const steps = Math.floor(patience / 2)
    expect(goneIn(waiting([ANN]), steps)).toBe(steps)
    const both = goneIn(waiting([ANN, BOB]), steps)
    expect(both / steps).toBeCloseTo((100 + forTwo.waitsFaster) / 100, 1)
    expect(forTwo.waitsFaster).toBeGreaterThan(0)
  })

  it("is as with one while the other's window is gone", () => {
    expect(goneIn(waiting([ANN, BOB_AWAY]), 50)).toBe(50)
  })

  it("is as with one on the first day, on which enough goes wrong", () => {
    const first = waiting([ANN, BOB], NOON - DAY)
    expect(goneIn(first, 50)).toBe(50)
  })

  it("only wears at another pace from when a friend comes or goes", () => {
    const alone = after(60, waiting([ANN]))
    const joined = after(1, { ...alone, players: [ANN, BOB] })
    expect(joined.guests[0].unanswered - 60).toBeLessThanOrEqual(2)
  })

  it("never has them wait longer than a long wait, which is counted once", () => {
    const start = waiting([ANN, BOB])
    const [guest] = start.guests
    const almost = {
      ...start,
      guests: [
        { ...guest, answer: "told", waited: CONFIG.longWaitSteps - 1 } as const,
      ],
    }
    expect(after(3, almost).guests[0].waited).toBe(CONFIG.longWaitSteps)
  })

  it("is made longer by the sofa all the same", () => {
    const steps = Math.floor(patience / 2)
    const sofa = { ...waiting([ANN, BOB]), innOwns: ["lobbySofa"] as const }
    expect(goneIn(sofa, steps)).toBeLessThan(goneIn(waiting([ANN, BOB]), steps))
  })
})

describe("how often guests call with two players there", () => {
  /** How many calls there are to be on a Saturday on which nobody can make any. */
  const callsWith = (players: readonly Player[]) => {
    const night = { ...fridayNight(world), players, guests: [] }
    let state = at(night, DAY + phone.comes.from - 1)
    const until = at(night, DAY + phone.comes.to).step
    while (state.step < until) {
      const next = { ...state, step: state.step + 1 }
      state = { ...next, ...stepPhone(world, state.phone, next, CONFIG) }
    }
    return state.phone
  }

  it("is so much more often that one alone gets about two thirds as many", () => {
    const [one, two] = [callsWith([ANN]), callsWith([ANN, BOB])]
    const more = two.calls.length - one.calls.length
    const { from, to } = phone.callsPerDay
    const usual = (from + to - 1) / 2
    expect(usual / (usual + more)).toBeCloseTo(2 / 3, 1)
    expect(two.random).toBe(one.random)
    expect(callsWith([ANN, BOB_AWAY]).calls).toEqual(one.calls)
  })

  it("doesn't wait until all others have called", () => {
    const times = callsWith([ANN, BOB]).calls.map(({ at }) => at)
    expect(times).toEqual([...times].sort((one, other) => one - other))
  })

  it("isn't all at once", () => {
    const { from, to } = phone.comes
    const { calls } = callsWith([ANN, BOB])
    const own = callsWith([ANN]).calls
    const times = calls
      .map(({ at }) => at)
      .filter((at) => !own.some((each) => each.at === at))
      .sort((one, other) => one - other)
    expect(times.length).toBeGreaterThan(1)
    for (const [i, time] of times.entries()) {
      expect(time).toBeGreaterThanOrEqual(DAY + from)
      expect(time).toBeLessThanOrEqual(DAY + to)
      if (i > 0) expect(time - times[i - 1]).toBeGreaterThan(2 * HOUR)
    }
    expect(stepsIn(forTwo.callsEvery, CONFIG)).toBeGreaterThan(0)
  })
})
