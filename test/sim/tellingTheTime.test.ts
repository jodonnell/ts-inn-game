import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CLAIMS } from "@/src/sim/clocksBack"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { withoutHourOff } from "./clocksBackMorning"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { wanting } from "./coffeeTime"
import { guestIn, NEVER, untilSo } from "./downstairs"
import { at, DAY, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"

/*
 * Guests who are an hour early, as the clocks went back, and players who tell them so:
 * see clocksBack.ts.
 */

// A Monday
const day = 3
const { clocks } = CONFIG.troubles
const { replySteps } = CONFIG
/** When they would come for a coffee, by their watch and by the clock. */
const OPENS = day * DAY + CONFIG.coffee.from
const LOBBY = roomAt(world, world.desk)

/** Somebody up in their room, an hour before there would be coffee, who wants one. */
const early = (isThere = false, change: Partial<Guest> = {}): GameState => {
  const minutes = OPENS - clocks.minutes + 5
  const state = wanting(isThere, {
    ...{ minutes, players: { ann: world.playerStarts[0] } },
    change: { hourOff: "unseen", decided: day, ...change },
  })
  return {
    ...state,
    troubles: { random: 1, day, due: [], seen: [] },
    // The ending of the first day is long over
    visit: { served: 1 },
  }
}
const withPlayersAt = (state: GameState, ...places: Place[]): GameState => ({
  ...state,
  players: places.map((place, i) => ({ id: ["ann", "bob"][i], place })),
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
/** And done with the door, which they would wait to shut for who stands in it. */
const isInLobby = (state: GameState) =>
  roomAt(world, guestIn(state).place) === LOBBY &&
  guestIn(state).through === undefined
const run = (start: GameState, steps: number): GameState[] => {
  const states = [start]
  for (let i = 0; i < steps; i += 1)
    states.push(tick(world, states.at(-1)!, {}, NEVER))
  return states
}
const besideThem = (state: GameState, count = 1) => {
  const { x, y } = guestIn(state).place
  const place = { x, y: y + CONFIG.playerHalfSize }
  return withPlayersAt(state, ...Array.from({ length: count }, () => place))
}

const upToLobby = untilSo(early(), isInLobby, NEVER)
const there = besideThem(upToLobby.at(-1)!)
const told = tick(world, there, { ann: PRESS }, NEVER)

describe("a guest who is an hour early", () => {
  it("keeps it to themselves until they are out of their room", () => {
    const was = upToLobby.map((state) => guestIn(state))
    const first = was.findIndex(({ hourOff }) => hourOff === "about")
    expect(first).toBeGreaterThan(0)
    was.forEach(({ hourOff, plan }, i) => {
      expect(hourOff).toBe(i < first ? "unseen" : "about")
      expect(plan === "stay").toBe(i < first)
    })
    expect(stateOf(upToLobby.at(-1)!, world)).toBe(upToLobby.at(-1))
  })

  it("says now and then what is wrong, to who is near enough", () => {
    const said = (states: readonly GameState[]) =>
      states
        .flatMap((state) => guestIn(state).says ?? [])
        .filter(({ line }) => CLAIMS.some((claim) => claim === line))
        .filter((says, i, all) => says.since !== all[i - 1]?.since)
    const steps = 3 * clocks.claimsEvery
    const lines = said(run(there, steps))
    expect(lines.length).toBeGreaterThan(1)
    lines
      .slice(1)
      .forEach(({ since }, i) =>
        expect(since - lines[i].since).toBeGreaterThanOrEqual(
          clocks.claimsEvery,
        ),
      )
    const alone = withPlayersAt(there, world.playerStarts[0])
    expect(said(run(alone, steps))).toEqual([])
  })
})

describe("telling them the time", () => {
  it("is what E does beside one, and to nobody who knows it", () => {
    const { id } = guestIn(there)
    expect(tapOf(there)).toEqual({ kind: "tellTime", guest: id })
    expect(told.players[0].said).toEqual({
      ...{ choice: "clocksWentBack", since: told.step },
    })
    expect(tapOf(told)?.kind).not.toBe("tellTime")
    expect(tapOf(withoutHourOff(there))?.kind).not.toBe("tellTime")
    expect(stateOf(told, world)).toBe(told)
  })

  it("has them say what they think of it, and know the time from then on", () => {
    const after = run(told, replySteps)
    expect(guestIn(after.at(-2)!).says).toBeUndefined()
    const guest = guestIn(after.at(-1)!)
    expect(guest.hourOff).toBeUndefined()
    expect(guest.says?.since).toBe(told.step + replySteps)
  })

  it("sends them back up without a coffee, which costs them nothing", () => {
    const back = untilSo(told, (s) => guestIn(s).plan === "stay", NEVER)
    const guest = guestIn(back.at(-1)!)
    expect(guest.noCoffee).toBeUndefined()
    expect(reasonsOf(guest, CONFIG)).toEqual([])
    for (const state of back.filter((_, i) => i % 20 === 0))
      expect(stateOf(state, world)).toBe(state)
    // They come again at the right time
    const again = untilSo(
      back.at(-1)!,
      (s) => guestIn(s).plan === "getCoffee",
      NEVER,
    )
    expect(minutesOf(again.at(-1)!)).toBeGreaterThanOrEqual(OPENS)
  })

  it("does one thing for two who say so in the same step", () => {
    const both = besideThem(there, 2)
    const next = tick(world, both, { ann: PRESS, bob: PRESS }, NEVER)
    expect(guestIn(next)).toEqual(guestIn(told))
    for (const { said } of next.players)
      expect(said?.choice).toBe("clocksWentBack")
  })
})

describe("a guest whom nobody tells", () => {
  it("finds no coffee, and minds that", () => {
    const states = untilSo(there, (s) => guestIn(s).noCoffee === true, NEVER)
    expect(minutesOf(states.at(-1)!)).toBeLessThan(OPENS)
  })

  it("gets one if a player was up in time", () => {
    const states = untilSo(
      early(true),
      (s) => guestIn(s).cup !== undefined,
      NEVER,
    )
    expect(minutesOf(states.at(-1)!)).toBeLessThan(OPENS)
    expect(guestIn(states.at(-1)!).noCoffee).toBeUndefined()
  })

  const before = (hourOff: Guest["hourOff"]): GameState => {
    const state = early(true, { hourOff, craving: undefined })
    return at(state, day * DAY + clocks.foundOutAt - 1)
  }
  const later = stepsIn(2, CONFIG)

  it("finds out by themselves, and minds it for good", () => {
    const states = run(before("about"), later)
    const guest = guestIn(states.at(-1)!)
    expect(guest).toMatchObject({ hourOff: "foundOut" })
    expect(guest.says?.line).toBe("foundOutTheTime")
    expect(reasonsOf(guest, CONFIG)).toEqual(["hourEarly"])
    expect(happinessOf(guest)).toBe(CONFIG.stars.ready + CONFIG.stars.hourEarly)
    expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
  })

  it("doesn't mind it if they never left their room", () => {
    const guest = guestIn(run(before("unseen"), later).at(-1)!)
    expect(guest.hourOff).toBeUndefined()
    expect(reasonsOf(guest, CONFIG)).toEqual([])
  })

  it("would say so as they pay before that", () => {
    const { id } = guestIn(there)
    const paying = there.guests.find((guest) => guest.id === id)!
    expect(reasonsOf(paying, CONFIG)).toContain("hourEarly")
    expect(reasonsOf(guestIn(told), CONFIG)).not.toContain("hourEarly")
  })
})

it("leaves nothing of what they said once it is said and they are back up", () => {
  const isBack = (s: GameState) => guestIn(s).plan === "stay"
  for (const start of [there, told]) {
    const back = untilSo(start, isBack, NEVER).at(-1)!
    const later = run(back, clocks.claimsEvery).at(-1)!
    expect(guestIn(later).says).toBeUndefined()
  }
})

it("is over by noon in an inn that nobody sees to", () => {
  const [first] = [at(early(), day * DAY + 12 * HOUR)]
  const { hourOff } = guestIn(run(first, 1).at(-1)!)
  expect(hourOff).toBeUndefined()
})
