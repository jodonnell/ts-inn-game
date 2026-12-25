import { describe, expect, it } from "vitest"
import { isBellRung } from "@/src/session/bell"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { PROTESTS } from "@/src/sim/fedUp"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { isBehindCounter } from "@/src/sim/standing"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isWithin } from "@/src/sim/reach"
import { middleOf } from "@/src/sim/world"
import { guestIn, ROOM } from "./downstairs"
import { at, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"
import { NINE, STORM, stormyMorning, untilStormy } from "./stormyDay"

const { fedUp: rules } = CONFIG.stormIn
const FULL = stepsIn(rules.after, CONFIG)

const isProtesting = ({ plan }: Guest) => plan === "protest"
const start = stormyMorning({ due: [NINE + 1, NINE + 21, NINE + 41] })
/** Until the last of all who are fed up is at the desk. */
const all = untilStormy(
  start,
  ({ guests }) =>
    guests.some(isProtesting) &&
    !guests.some(({ plan }) => plan === "toProtest"),
)
const protest = all.at(-1)!
/** With a guest sitting comfortably, long before that. */
const sits = all.find(
  (state) => guestIn(state).plan === "sit" && (guestIn(state).fedUp ?? 0) > 9,
)!

const by = (state: GameState, { place }: Guest, playerId = "ann") => ({
  ...state,
  players: state.players.map((player) =>
    player.id === playerId
      ? { ...player, place: { x: place.x, y: place.y + 1 } }
      : player,
  ),
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
const withCup = (state: GameState, playerId = "ann"): GameState => ({
  ...state,
  cups: { "cup-1": { kind: "carried", by: playerId } },
})
/** Presses E and lets go, as there may be something to hold it for too. */
const tapped = (state: GameState) =>
  tick(world, tick(world, state, { ann: PRESS }), {})
const changed = (state: GameState, id: string, change: Partial<Guest>) => ({
  ...state,
  guests: state.guests.map((each) =>
    each.id === id ? { ...each, ...change } : each,
  ),
})

describe("guests who are kept indoors by a storm", () => {
  it("are fed up after a while in the lobby, and sooner if they stand", () => {
    const { id, fedUp = 0 } = guestIn(sits)
    const next = tick(world, sits, {})
    const sitting = guestIn(next).fedUp! - fedUp
    const stands = changed(sits, id, {
      ...{ plan: "stand", doing: undefined, seat: "spot-1" },
      place: world.spots![0].down,
    })
    // Nobody takes a seat while there is none.
    const few = { ...world, seats: [] }
    expect(guestIn(tick(few, stands, {})).fedUp! - fedUp).toBeGreaterThan(
      sitting,
    )
  })

  it("say so, before it gets worse", () => {
    const lines = all.flatMap(({ guests }) =>
      guests.flatMap(({ says }) => says?.line ?? []),
    )
    expect(lines).toContain("readFireNotice")
    expect(lines).toContain("coffeeWouldHelp")
  })

  it("aren't on any other day", () => {
    const { stormIn: _, ...rainy } = sits.troubles
    void _
    const other = tick(world, { ...sits, troubles: rainy }, {})
    expect(guestIn(other).fedUp).toBeUndefined()
  })
})

describe("a coffee brought to one of them", () => {
  const near = withCup(by(sits, guestIn(sits)))

  it("is taken by anybody who sits there, and cheers them up while it lasts", () => {
    const { id } = guestIn(near)
    expect(tapOf(near)).toEqual({ kind: "giveCoffee", guest: id })
    const given = tapped(near)
    expect(given.cups).toEqual({})
    expect(guestIn(given).cup).toBeGreaterThan(minutesOf(given))
    expect(guestIn(given).fedUp).toBeUndefined()
    expect(guestIn(given).says?.line).toBe("getsCoffee")
    expect(stateOf(given, world)).toBe(given)
    const later = untilStormy(given, (state) => !guestIn(state).cup)
    expect(later.slice(0, -1).every((state) => !guestIn(state).fedUp)).toBe(
      true,
    )
    // They have one already.
    expect(tapOf(withCup(by(given, guestIn(given))))).not.toMatchObject({
      ...{ kind: "giveCoffee", guest: id },
    })
  })

  it("is also drunk by one who never does otherwise", () => {
    const { id } = guestIn(near)
    const given = tapped(changed(near, id, { craving: undefined }))
    expect(guestIn(given).cup).toBeDefined()
    expect(stateOf(given, world)).toBe(given)
  })

  it("ends a complaint", () => {
    const { id } = guestIn(protest)
    const given = tapped(withCup(by(protest, guestIn(protest))))
    const guest = given.guests.find((each) => each.id === id)!
    expect(guest.plan).toBe("goSit")
    expect(guest.fedUp).toBeUndefined()
    expect(stateOf(given, world)).toBe(given)
  })
})

describe("the complaint at the desk", () => {
  it("is made by all who are fed up, together, out loud, with a ring of the bell", () => {
    const crowd = protest.guests.filter(isProtesting)
    expect(crowd.length).toBeGreaterThan(1)
    expect(new Set(crowd.map(({ place }) => place.x)).size).toBe(crowd.length)
    for (const { place } of crowd)
      expect(isWithin(place, world.counter!.front)).toBe(true)
    const rings = all.filter(
      (state, i) => i && isBellRung(all[i - 1], state, CONFIG),
    )
    expect(rings.length).toBeGreaterThan(0)
    const said = untilStormy(
      protest,
      (state) => minutesOf(state) > minutesOf(protest) + 30,
    ).flatMap(({ guests }) => guests.map(({ says }) => says?.line))
    const shouts = PROTESTS.filter((line) => said.includes(line))
    expect(shouts.length).toBeGreaterThan(2)
  })

  it("makes states that can be saved and sent", () => {
    for (const state of all.filter((_, i) => i % 20 === 0))
      expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(protest), { world })).toMatchObject({ ok: true })
  })

  it("is talked down one at a time, from beside them or behind the desk, but not for long", () => {
    const { behind } = world.counter!
    const place = middleOf(behind)
    expect(isBehindCounter(world, place)).toBe(true)
    let state: GameState = {
      ...protest,
      players: protest.players.map((player) => ({ ...player, place })),
    }
    let count = protest.guests.filter(isProtesting).length
    while (count > 0) {
      expect(tapOf(state)?.kind).toBe("soothe")
      state = tick(world, state, { ann: PRESS })
      const left = state.guests.filter(isProtesting).length
      expect(left).toBe(count - 1)
      count = left
      state = tick(world, state, {})
    }
    expect(state.players[0].said?.choice).toBe("willTellTheWeather")
    expect(stateOf(state, world)).toBe(state)
    for (const { fedUp = 0 } of state.guests)
      expect(fedUp).toBeLessThan(FULL / 2)
    expect(guestIn(state).plan).toBe("goSit")
    expect(guestIn(state).coopedUp).toBeUndefined()
    // Without a coffee they are back, sooner than the first time.
    const again = untilStormy(state, ({ guests }) => guests.some(isProtesting))
    expect(again.length).toBeLessThan(all.length)
  })

  it("ends by itself if nobody sees to it, and costs those who stay a star", () => {
    const before = guestIn(protest)
    const over = untilStormy(
      protest,
      ({ guests }) => !guests.some(isProtesting),
      rules.lasts + 1,
    )
    const last = over.at(-1)!
    const { coopedUp, plan } = guestIn(last)
    expect([coopedUp, plan]).toEqual([true, "goUp"])
    expect(happinessOf(guestIn(last)) - happinessOf(before)).toBe(
      CONFIG.stars.coopedUp,
    )
    expect(reasonsOf(guestIn(last), CONFIG)).toContain("coopedUp")
    expect(stateOf(last, world)).toBe(last)
    // Who came in for shelter would rather be wet.
    const strangers = last.guests.filter(({ shelters }) => shelters)
    expect(strangers.every(({ plan }) => plan === "leave")).toBe(true)
  })

  it("is over with the storm, and costs nothing then", () => {
    const { busyUntil } = guestIn(protest)
    const moved = at(protest, STORM.until - 1)
    const start = {
      ...moved,
      guests: moved.guests.map((guest) => ({
        ...guest,
        busyUntil: busyUntil && STORM.until + HOUR,
      })),
    }
    const over = untilStormy(
      start,
      (state) => minutesOf(state) > STORM.until + 1,
    )
    expect(over.at(-1)!.guests.some(isProtesting)).toBe(false)
    expect(guestIn(over.at(-1)!, ROOM).coopedUp).toBeUndefined()
  })
})
