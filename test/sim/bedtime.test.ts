import { describe, expect, it } from "vitest"
import { freeBedIn, isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { dayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import type { GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const { from, wakeAt, nightSteps } = CONFIG.bedtime
const ROOM = "manager-room"
const { markers } = inn.rooms[ROOM]
const BY_BED: Place = markers["by-bed"]
const BY_DAYBED: Place = markers["by-daybed"]
const E = { ...NO_INPUT, interactPressed: true, interactHeld: true }

/** The first night, at so many minutes since the first midnight, with players there. */
const evening = (
  places: Readonly<Record<string, Place>> = { ann: BY_BED },
  minutes = DAY + 10,
): GameState => {
  const night = fridayNight(inn, { players: Object.keys(places) })
  const players = Object.entries(places).map(([id, place]) => ({ id, place }))
  return at({ ...night, players }, minutes)
}
const tapOf = (state: GameState, index = 0) =>
  interactionsOf(inn, state, state.players[index], CONFIG).tap
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(inn, state, inputs)
const inBedOf = ({ players }: GameState) => players.map(({ inBed }) => inBed)

/** The states from one on, until nobody is in bed. */
const untilUp = (start: GameState, inputs: Inputs = {}) => {
  const states = [start]
  for (let state = start; inBedOf(state).some((day) => day !== undefined);) {
    if (states.length > CONFIG.stepsPerDay) throw new Error("They never got up")
    states.push((state = step(state, inputs)))
  }
  return states
}

describe("going to bed", () => {
  it("is what E does at the manager's bed from the evening until the new day", () => {
    expect(tapOf(evening({ ann: BY_BED }, from))).toEqual({ kind: "goToBed" })
    expect(tapOf(evening({ ann: BY_BED }, from - 1))).toBeNull()
    const lastMinute = DAY + CONFIG.newDay - 1
    expect(tapOf(evening({ ann: BY_BED }, lastMinute))).not.toBeNull()
    expect(tapOf(evening({ ann: BY_BED }, lastMinute + 1))).toBeNull()
  })

  it("can't be done from across the room", () => {
    expect(tapOf(evening({ ann: markers["by-desk"] }))).toBeNull()
  })

  it("leaves the daybed to the second, and nothing to a third", () => {
    const start = evening({ ann: BY_BED, bob: BY_DAYBED, cat: BY_DAYBED })
    const free = (state: GameState) => freeBedIn(inn, state, ROOM)?.kind
    expect(free(start)).toBe("bed")
    const one = step(start, { ann: E })
    expect(free(one)).toBe("daybed")
    const two = step(one, { bob: E })
    expect(inBedOf(two)).toEqual([0, 0, undefined])
    expect(free(two)).toBeUndefined()
    expect(tapOf(two, 2)).toBeNull()
  })

  it("has whoever is in bed do nothing else", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const bed = step(start, { ann: E })
    const walked = step(bed, { ann: { ...NO_INPUT, moveX: 1, runs: true } })
    expect(walked.players[0]).toEqual(bed.players[0])
    expect(tapOf(walked)).toBeNull()
  })
})

describe("the night", () => {
  it("is soon over once everybody is in bed, and they get up at 6 AM", () => {
    const states = untilUp(step(evening(), { ann: E }))
    const last = states.at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
    expect(minutesOf(last)).toBeGreaterThanOrEqual(DAY + wakeAt)
    expect(states.length).toBeLessThan(5 * CONFIG.stepsPerSecond)
    expect(last.players[0]).toStrictEqual({ id: "ann", place: BY_BED })
  })

  it("ends on the same morning for who goes to bed after midnight", () => {
    const late = evening({ ann: BY_BED }, DAY + 2 * HOUR)
    const last = untilUp(step(late, { ann: E })).at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
  })

  it("is for guests the same as one that somebody stays up for", () => {
    const start = step(evening(), { ann: E })
    const slept = untilUp(start).at(-1)!
    let state: GameState = {
      ...start,
      players: [{ id: "ann", place: BY_BED }],
    }
    while (state.step < slept.step) state = step(state)
    expect(slept).toEqual(state)
  })

  it("only makes states that a save can have", () => {
    for (const state of untilUp(step(evening(), { ann: E })))
      expect(stateOf(state, inn)).toEqual(state)
  })

  it("goes at its usual pace while somebody is still up", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const one = step(start, { ann: E })
    expect(isNight(one)).toBe(false)
    expect(step(one).step).toBe(one.step + 1)
    const both = step(
      { ...one, players: [one.players[0], { id: "bob", place: BY_DAYBED }] },
      { bob: E },
    )
    expect(isNight(both)).toBe(true)
    expect(step(both).step).toBe(both.step + nightSteps)
  })

  it("lets who waits for another get up again with E, and not once it is on", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const bed = step(start, { ann: E })
    expect(inBedOf(step(bed, { ann: E }))).toEqual([undefined, undefined])
    const alone = step(evening(), { ann: E })
    expect(inBedOf(step(alone, { ann: E }))).toEqual([0])
  })

  it("doesn't wait for a player whose window is gone", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const gone = { bob: { ...NO_INPUT, away: "briefly" as const } }
    const bed = step(start, { ann: E, ...gone })
    expect(isNight(bed)).toBe(true)
    const last = untilUp(bed, gone).at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
    expect(last.players[1].away).toBe(true)
  })

  it("wakes who is in bed at 6 AM too if another stayed up all night", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const bed = step(start, { ann: E })
    const almost = at(bed, DAY + wakeAt - 1)
    expect(inBedOf(almost)).toEqual([0, undefined])
    const last = untilUp(almost).at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
    expect(dayOf(minutesOf(last), CONFIG)).toBe(1)
  })
})
