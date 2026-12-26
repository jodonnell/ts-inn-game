import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { isInSuite } from "@/src/sim/intruding"
import { jobsIn, toiletOf } from "@/src/sim/jobs"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Rider } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isInStreet, roomAt } from "@/src/sim/world"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf, until } from "./saturday"
import { HOLD, PRESS } from "./states"

const { bus: rules } = CONFIG.troubles
const LOBBY = roomAt(world, world.desk)
const day = CONFIG.troubles.fromDay
const busAt = day * DAY + 12 * HOUR
const latest = (day + 1) * DAY

/** A moment before a bus stops at an inn without guests. */
const before = (): GameState => ({
  ...emptyInn(day, 12 * HOUR - 1),
  troubles: {
    ...{ random: 1, day, seen: ["tour-bus"] },
    due: [{ id: "tour-bus", at: busAt }],
  },
})
const play = (start: GameState, isSo: (state: GameState) => boolean) =>
  until(world, start, isSo, { latest })
const last = (states: readonly GameState[]) => states.at(-1)!
const ridersOf = ({ bus }: GameState): readonly Rider[] => bus?.riders ?? []
const areDoing = (state: GameState, does: Rider["does"]) =>
  ridersOf(state).filter((rider) => rider.does === does)
/** All of them are in the lobby, and nobody has shown them a bathroom. */
const inLine = last(
  play(
    before(),
    (state) =>
      ridersOf(state).length === rules.riders &&
      ridersOf(state).every(({ place }) => roomAt(world, place) === LOBBY),
  ),
)
const open = (state: GameState, room: string): GameState => ({
  ...state,
  doors: { ...state.doors, [doorOf(world, room)!.id]: true },
})
const isGone = ({ bus }: GameState) => bus === null
const [ROOM, OTHER] = Object.keys(world.guestRooms)

describe("a bus that stops", () => {
  it("brings people who line up in the lobby, once its time has come", () => {
    const states = play(before(), (state) => ridersOf(state).length > 0)
    expect(minutesOf(last(states))).toBeGreaterThanOrEqual(busAt)
    expect(minutesOf(last(states))).toBeLessThan(busAt + 1)
    expect(areDoing(inLine, "waits")).toHaveLength(rules.riders)
    expect(stateOf(inLine, world)).toBe(inLine)
  })

  it("has the first in line go to a bathroom whose room stands open, one at a time", () => {
    const [first] = ridersOf(inLine)
    const sent = tick(world, open(inLine, ROOM), {})
    expect(areDoing(sent, "goes")).toMatchObject([{ id: first.id, room: ROOM }])
    const inside = last(
      play(sent, (state) => areDoing(state, "inside").length > 0),
    )
    const [there] = areDoing(inside, "inside")
    expect(roomAt(world, there.place)).toBe(world.guestRooms[ROOM].bathroom)
    expect(areDoing(inside, "goes")).toHaveLength(0)
    expect(stateOf(inside, world)).toBe(inside)
    expect(readSave(writeSave(inside), { world })).toMatchObject({
      ok: true,
      state: { bus: inside.bus },
    })
  })

  it("has them shut the door of the room as they leave, and get on the bus", () => {
    const sent = tick(world, open(inLine, ROOM), {})
    const [{ id }] = areDoing(sent, "goes")
    const isBack = (state: GameState) =>
      !ridersOf(state).some((rider) => rider.id === id)
    const back = last(play(sent, isBack))
    expect(back.doors[doorOf(world, ROOM)!.id]).toBe(false)
    expect(ridersOf(back)).toHaveLength(rules.riders - 1)
  })

  it("has nobody go where a guest is, or where the toilet is blocked", () => {
    const { guestDestination: place } = world.guestRooms[ROOM]
    const [guest] = until(
      world,
      { ...before(), arrivals: { day, came: 0, due: [busAt] } },
      ({ guests }) => guests.length > 0,
      { latest },
    ).at(-1)!.guests
    const taken = open({ ...inLine, guests: [{ ...guest, place }] }, ROOM)
    expect(areDoing(tick(world, taken, {}), "goes")).toHaveLength(0)
    const bus = { ...inLine.bus!, blocked: { [ROOM]: 0 } }
    const blocked = open({ ...inLine, bus }, ROOM)
    expect(areDoing(tick(world, blocked, {}), "goes")).toHaveLength(0)
    const both = tick(world, open(blocked, OTHER), {})
    expect(areDoing(both, "goes")).toMatchObject([{ room: OTHER }])
  })

  it("has nobody go where the plumber left the toilet clogged, or it erupts", () => {
    const { troubles } = inLine
    const clogged = { ...troubles, clogged: { [ROOM]: 0 } }
    const gurgles = {
      ...{ since: inLine.step, spreadsFrom: inLine.step, toilets: {} },
      next: { room: ROOM, at: inLine.step + 1000, work: 0 },
    }
    for (const change of [
      { troubles: clogged },
      { geyser: gurgles },
    ] as readonly Partial<GameState>[]) {
      const both = open(open({ ...inLine, ...change }, ROOM), OTHER)
      const gone = tick(world, both, {})
      expect(areDoing(gone, "goes")).toMatchObject([{ room: OTHER }])
    }
  })

  it("leaves some toilets blocked, which somebody has to plunge", () => {
    const bus = { ...inLine.bus!, blocked: { [ROOM]: 0 } }
    const bathroom = world.guestRooms[ROOM].bathroom!
    const { x, y, width, height } = toiletOf(world, ROOM)!
    const place = {
      x: x + width / 2,
      y: y + height + CONFIG.playerHalfSize + 1,
    }
    const [ann] = inLine.players
    let now: GameState = { ...inLine, bus, players: [{ ...ann, place }] }
    expect(
      jobsIn(world, now, bathroom, CONFIG).filter(
        ({ type }) => type === "toilet",
      ),
    ).toHaveLength(1)
    now = tick(world, now, { ann: PRESS })
    for (let i = 0; i < CONFIG.toilet.workSteps; i += 1)
      now = tick(world, now, { ann: HOLD })
    expect(now.bus!.blocked).toEqual({})
  })

  it("has them wander into the rooms of others if they wait for too long", () => {
    const stray = last(
      play(inLine, (state) =>
        areDoing(state, "strays").some(({ place, room }) =>
          isInSuite(world, room!, place),
        ),
      ),
    )
    expect(stateOf(stray, world)).toBe(stray)
  })

  it("disturbs a guest who is in the room that one of them strays into", () => {
    const { guestDestination: place } = world.guestRooms[ROOM]
    const came = play(
      { ...before(), arrivals: { day, came: 0, due: [busAt] } },
      ({ guests }) => guests.length > 0,
    )
    const [newcomer] = last(came).guests
    const guest = {
      ...{ ...newcomer, place, room: ROOM, plan: "stay" as const },
      ...{ doing: "reading" as const, busyUntil: latest },
    }
    const [rider, ...others] = ridersOf(inLine)
    const strays = { ...rider, place, does: "strays" as const, room: ROOM }
    const bus = { ...inLine.bus!, riders: [strays, ...others] }
    const next = tick(world, { ...inLine, bus, guests: [guest] }, {})
    expect(next.guests[0].disturbed).toBe(true)
  })

  it("takes everybody along when it leaves, seen to or not", () => {
    const states = play(inLine, isGone)
    const end = last(states)
    expect(minutesOf(end)).toBeGreaterThanOrEqual(busAt + rules.stops)
    expect(minutesOf(end)).toBeLessThan(busAt + rules.stops + rules.boards + 2)
    // They walk out rather than vanish.
    for (const rider of ridersOf(states.at(-2)!))
      expect(isInStreet(world, rider.place)).toBe(true)
    expect(stateOf(end, world)).toBe(end)
  })

  it("is over sooner once all have been", () => {
    let state = inLine
    while (!isGone(state)) {
      const rooms = Object.keys(world.guestRooms)
      state = tick(world, rooms.reduce(open, { ...state }), {})
      if (state.bus) state = { ...state, bus: { ...state.bus, blocked: {} } }
      if (minutesOf(state) > busAt + rules.stops) break
    }
    expect(isGone(state)).toBe(true)
  })

  it("stops soon in a game made to try it out, with guests in the inn", () => {
    const start = laterDay(world, {
      ...{ seed: 1, players: ["ann"], event: "tour-bus" },
    })
    expect(start.bus).toBeNull()
    const states = play(start, ({ bus }) => bus !== null)
    expect(states.length).toBeLessThan(30 * CONFIG.stepsPerSecond)
    expect(stateOf(last(states), world)).toBe(last(states))
  })
})
