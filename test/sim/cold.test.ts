import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { COZY, FREEZING, isCold } from "@/src/sim/cold"
import { isFireLow, stoveIn } from "@/src/sim/fire"
import type { Inputs } from "@/src/sim/input"
import { COLD_ASKS, takeCall } from "@/src/sim/phone"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { snowIn } from "@/src/sim/weather"
import { outdoorsAt } from "@/src/session/outdoors"
import type { Seat } from "@/src/sim/seats"
import { distance, middleOf, type Place } from "@/src/sim/world"
import { morning } from "./downstairs"
import { at, DAY, HOUR, minutesOf } from "./saturday"
import { HOLD, PRESS } from "./states"
import { atEase, awakeSince } from "./tired"

const { cold: rules, fromDay } = CONFIG.troubles
const FROM = fromDay * DAY + 15 * HOUR
const COLD = { from: FROM, until: FROM + rules.lasts }
const stove = stoveIn(world.rooms.lobby)!
const BY_STOVE: Place = {
  x: stove.x + stove.width / 2 + 1,
  y: stove.y + stove.height + CONFIG.playerHalfSize + 1,
}
const ROOMS = ["room-3", "room-4"]

/** An inn on a cold day, so long after it began, with its fire fed so long ago. */
const freezing = (since: number, fedAgo: number): GameState => {
  const now = FROM + since
  const start = morning({
    rooms: ROOMS,
    minutes: now,
    players: { ann: BY_STOVE },
    change: {
      ...{ decided: fromDay, ...awakeSince(now - HOUR) },
      restless: { ...atEase.restless, at: now },
    },
  })
  return {
    ...start,
    troubles: { random: 1, day: fromDay, cold: COLD },
    fire: { fed: now - fedAgo, work: 0 },
    phone: { ...start.phone, day: fromDay },
    maid: { ...start.maid, day: fromDay },
    arrivals: { day: fromDay, came: 0, due: [] },
  }
}
/** Every state for so many minutes, with whoever is by the stove holding E or not. */
const played = (start: GameState, minutes: number, feeds = false) => {
  const states = [start]
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1) {
    const last = states.at(-1)!
    const isLow = isFireLow(last, CONFIG)
    const wasLow = i > 0 && isFireLow(states.at(-2)!, CONFIG)
    const input: Inputs = isLow && feeds ? { ann: wasLow ? HOLD : PRESS } : {}
    states.push(tick(world, last, input))
  }
  return states
}

describe("a freezing evening", () => {
  it("comes on some later days, with nothing else that goes wrong", () => {
    const seeds = [1, 2, 3, 4, 5, 6]
    const days = Array.from({ length: 60 }, (_, i) => fromDay + i)
    const drawn = seeds.flatMap((seed) => {
      let state = createGame(world, { seed, players: ["ann"] })
      return days.map((day) => {
        const start = at(state, day * DAY + CONFIG.newDay + 1)
        state = { ...start, ...stepTroubles(world, start, CONFIG) }
        return state.troubles
      })
    })
    const all = drawn.filter(({ cold }) => cold)
    const share = (100 * all.length) / drawn.length
    expect(share).toBeGreaterThan(rules.percent * 0.6)
    expect(share).toBeLessThan(rules.percent * 1.4)
    for (const { day, cold, rain, mouseAt } of all) {
      expect(rain ?? mouseAt).toBeUndefined()
      const begins = cold!.from - day * DAY
      expect(begins).toBeGreaterThanOrEqual(rules.begins.from)
      expect(begins).toBeLessThan(rules.begins.to)
      expect(cold!.until - cold!.from).toBe(rules.lasts)
    }
  })

  it("must be on the day it is drawn for, and never with rain or a mouse", () => {
    const state = freezing(0, 0)
    expect(stateOf(state, world)).toBe(state)
    for (const wrong of [
      { cold: { from: FROM + DAY, until: COLD.until + DAY } },
      { cold: { from: COLD.until, until: FROM } },
      { rain: COLD },
      { mouseAt: FROM },
    ]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })

  it("begins and ends by itself", () => {
    expect(isCold(freezing(-1, 0), CONFIG)).toBe(false)
    expect(isCold(freezing(0, 0), CONFIG)).toBe(true)
    expect(isCold(freezing(rules.lasts, 0), CONFIG)).toBe(false)
  })

  it("has the fire burn down soon after it begins, and faster from then on", () => {
    const states = played(freezing(-1, 0), rules.firstLow + 3)
    const low = states.find((state) => isFireLow(state, CONFIG))!
    expect(minutesOf(low) - FROM).toBeGreaterThan(rules.firstLow - 2)

    const fed = played(low, rules.fireLasts + 10, true)
    const burns = fed.findIndex((state) => !isFireLow(state, CONFIG))
    const again = fed.findIndex(
      (state, i) => i > burns && isFireLow(state, CONFIG),
    )
    const lasted = minutesOf(fed[again]) - minutesOf(fed[burns])
    expect(Math.abs(lasted - rules.fireLasts)).toBeLessThanOrEqual(1)
    expect(stateOf(fed[again], world)).toBe(fed[again])
  })
})

describe("the snow of a freezing evening", () => {
  it("comes and goes with it, and hushes the crickets", () => {
    const state = freezing(0, 0)
    const snowAfter = (minutes: number) =>
      snowIn(state, CONFIG)(playStepAt(at(state, FROM + minutes)))
    expect(snowAfter(0)).toBe(0)
    expect(snowAfter(rules.lasts / 2)).toBe(1)
    expect(snowAfter(rules.lasts)).toBe(0)

    const late = playStepAt(at(state, FROM + rules.lasts / 2 + 3 * HOUR))
    const until = COLD.until + 6 * HOUR
    const snowy = { troubles: { ...state.troubles, cold: { ...COLD, until } } }
    const dry = { troubles: { random: 1, day: fromDay } }
    expect(outdoorsAt(dry, late).crickets).toBeGreaterThan(0)
    expect(outdoorsAt(snowy, late).crickets).toBe(0)
  })
})

describe("guests on a freezing evening", () => {
  const rings = ({ phone }: GameState) => phone.rings !== undefined
  const sits = ({ guests }: GameState) =>
    guests.filter(({ plan }) => plan === "sit").length
  /** With calls about something else due, as on any day. */
  const withCalls = (state: GameState): GameState => ({
    ...state,
    phone: { ...state.phone, calls: [{ at: FROM }, { at: FROM + 60 }] },
  })

  it("come down to a good fire, and nobody rings", () => {
    const states = played(withCalls(freezing(0, 0)), 3 * HOUR, true)
    expect(states.some(rings)).toBe(false)
    expect(sits(states.at(-1)!)).toBe(ROOMS.length)
    expect(states.at(-1)!.guests.some(({ wasCold }) => wasCold)).toBe(false)
  })

  it("take the free seats nearest to it", () => {
    const { guests } = played(freezing(0, 0), 2 * HOUR, true).at(-1)!
    const far = ({ down }: Seat) => distance(down, middleOf(stove))
    const nearest = world.seats.toSorted((one, other) => far(one) - far(other))
    expect(guests.map(({ seat }) => seat).toSorted()).toEqual(
      nearest
        .slice(0, ROOMS.length)
        .map(({ id }) => id)
        .toSorted(),
    )
  })

  it("ring for towels with a low one, stay up there, and mind it once", () => {
    const states = played(freezing(0, CONFIG.fire.lasts), 3 * HOUR)
    const calls = states.filter(
      (state, i) => i > 0 && rings(state) && !rings(states[i - 1]),
    )
    expect(calls.length).toBeGreaterThan(2)
    for (const { phone } of calls)
      expect(phone.calls.find(({ by }) => by === phone.rings!.by)?.what).toBe(
        "towel",
      )
    expect(Math.max(...states.map(sits))).toBe(0)
    const end = states.at(-1)!
    expect(stateOf(end, world)).toBe(end)
    for (const guest of end.guests) {
      expect(guest.wasCold).toBe(true)
      expect(
        stayOf(guest)!.reasons.filter((each) => each === "wasCold"),
      ).toEqual(["wasCold"])
    }
  })

  it("say on the phone that they freeze", () => {
    const ringing = played(freezing(0, CONFIG.fire.lasts), HOUR).find(rings)!
    const { talk } = takeCall(ringing, "ann", ringing.step, true).players[0]
    expect(COLD_ASKS).toContain(talk!.line)
  })

  it("shout for a fire while it is low, and ask to keep it up while it burns", () => {
    const heard = (states: readonly GameState[]) =>
      new Set(
        states.flatMap(({ guests }) =>
          guests.flatMap(({ says }) => says?.line ?? []),
        ),
      )
    const low = heard(played(freezing(0, CONFIG.fire.lasts), 2 * HOUR))
    expect(FREEZING.filter((line) => low.has(line)).length).toBeGreaterThan(1)
    const good = heard(played(freezing(0, 0), 3 * HOUR, true))
    expect(COZY.some((line) => good.has(line))).toBe(true)
    // One may be said before the first wood is on it.
    expect(FREEZING.filter((line) => good.has(line)).length).toBeLessThan(2)
  })

  it("leave the lobby once the fire is left to burn down", () => {
    const warm = played(freezing(0, 0), 2 * HOUR, true).at(-1)!
    expect(sits(warm)).toBeGreaterThan(0)
    const left = played(warm, rules.fireLasts + rules.leaveAfter + 30)
    expect(sits(left.at(-1)!)).toBe(0)
  })

  it("go on with their evening once it is over", () => {
    const start = freezing(rules.lasts - 10, 0)
    const states = played(start, 2 * HOUR, true)
    const over = states.filter((state) => !isCold(state, CONFIG))
    expect(sits(over.at(-1)!)).toBe(0)
    expect(over.at(-1)!.guests.some(({ wasCold }) => wasCold)).toBe(false)
  })
})
