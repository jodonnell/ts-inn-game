import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { middleOf } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { asleepSince } from "./tired"
import { minutesOf } from "./saturday"
import { guestOf, withGuest } from "./states"
import {
  afternoon,
  HOLDALL,
  lyingAt,
  OTHER_ROOM,
  OWNER,
  ROOM,
  staying,
  SUITCASE,
  withPlayerAt,
} from "./withLuggage"

const { soonWithin, asksEvery, lateAfter } = CONFIG.luggage
const PILE = middleOf(world.luggage!.area)
const IN_ROOM = world.guestRooms[ROOM].guestDestination
const IN_LOBBY = {
  [SUITCASE]: lyingAt(SUITCASE, PILE),
  [HOLDALL]: lyingAt(HOLDALL, PILE),
}
const BROUGHT = {
  [SUITCASE]: lyingAt(SUITCASE, IN_ROOM),
  [HOLDALL]: lyingAt(HOLDALL, IN_ROOM),
}
const owner = (state: GameState) => guestOf(state, OWNER)

/** The game so many minutes later, as if nothing else had happened. */
const after = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG),
})
/** Somebody has just settled in, with their luggage still in the lobby. */
const settled = (change: Partial<Guest> = {}, luggage = IN_LOBBY) =>
  frozenTick(
    world,
    afternoon(luggage, { guests: [{ ...staying(), ...change }] }),
  )
const brought = (state: GameState, luggage: GameState["luggage"] = BROUGHT) =>
  frozenTick(world, { ...state, luggage })

describe("a guest who has settled in", () => {
  it("waits for their luggage from then on", () => {
    const state = settled()
    expect(owner(state).awaitsLuggage).toBe(state.step)
    expect(stateOf(state, world)).toBe(state)
    expect(owner(frozenTick(world, state)).awaitsLuggage).toBe(state.step)
  })

  it("waits for none if they have none", () => {
    expect(owner(settled({}, {} as typeof IN_LOBBY))).not.toHaveProperty(
      "awaitsLuggage",
    )
  })

  it("is pleased if all of it is there soon, and thanks for it", () => {
    const start = settled()
    const soon = brought(after(start, soonWithin - 1))
    expect(owner(soon)).toMatchObject({
      ...{ luggageCame: "soon", says: { line: "getsLuggageSoon" } },
    })
    expect(owner(soon)).not.toHaveProperty("awaitsLuggage")
    expect(reasonsOf(owner(soon), CONFIG)).toContain("luggageSoon")
    expect(happinessOf(owner(soon)) - happinessOf(owner(start))).toBe(
      CONFIG.stars.luggageSoon,
    )
    expect(CONFIG.stars.luggageSoon).toBeGreaterThan(0)
    expect(stateOf(soon, world)).toBe(soon)
  })

  it("still waits while a piece is missing", () => {
    const { [SUITCASE]: big } = BROUGHT
    const state = brought(settled(), { ...IN_LOBBY, [SUITCASE]: big })
    expect(owner(state)).toHaveProperty("awaitsLuggage")
    expect(owner(state)).not.toHaveProperty("luggageCame")
  })

  it("thinks no better or worse of the inn if it takes a little longer", () => {
    const start = settled()
    const inTime = brought(after(start, soonWithin + 1))
    expect(owner(inTime)).toMatchObject({
      ...{ luggageCame: "inTime", says: { line: "getsLuggage" } },
    })
    expect(happinessOf(owner(inTime))).toBe(happinessOf(owner(start)))
  })

  it("minds it once if it takes very long, and still thanks, but coolly", () => {
    const start = settled()
    const late = frozenTick(world, after(start, lateAfter))
    expect(owner(late).luggageCame).toBe("late")
    expect(owner(late)).toHaveProperty("awaitsLuggage")
    expect(stateOf(late, world)).toBe(late)
    const cost = CONFIG.stars.luggageLate
    expect(cost).toBeLessThan(0)
    expect(happinessOf(owner(late)) - happinessOf(owner(start))).toBe(cost)
    expect(reasonsOf(owner(late), CONFIG)).toContain("luggageLate")
    const { says: _, ...quiet } = owner(late)
    void _
    const there = brought(after({ ...late, guests: [quiet] }, 2 * lateAfter))
    expect(owner(there)).toMatchObject({
      ...{ luggageCame: "late", says: { line: "getsLuggageLate" } },
    })
    expect(owner(there)).not.toHaveProperty("awaitsLuggage")
  })

  it("thinks of it as late if they go to check out without it", () => {
    const state = settled()
    const { doing: _, ...guest } = owner(state)
    void _
    const going = frozenTick(world, {
      ...state,
      guests: [{ ...guest, plan: "bringKey" }],
    })
    expect(owner(going).luggageCame).toBe("late")
    expect(owner(going)).not.toHaveProperty("awaitsLuggage")
  })

  it("has their mind made up: it can't come soon a second time", () => {
    const soon = brought(settled())
    const later = frozenTick(world, after(soon, 3 * lateAfter))
    expect(owner(later).luggageCame).toBe("soon")
  })
})

describe("somebody whose luggage doesn't come", () => {
  const OF_IT = ["wantsLuggage", "wantsLuggageStill", "wantsLuggageNow"]
  /** All that they say of it, with when, in minutes since they settled in. */
  const said = (guest: Partial<Guest>) => {
    let state = settled(guest)
    const from = minutesOf(state)
    const lines: (readonly [LineId, number])[] = []
    let last: number | undefined
    while (minutesOf(state) < from + soonWithin + 3 * asksEvery + 5) {
      state = tick(world, state, {})
      const { says } = owner(state)
      if (says && says.since !== last && OF_IT.includes(says.line))
        lines.push([says.line, Math.round(minutesOf(state) - from)])
      last = says?.since
    }
    return lines
  }

  it("asks for it, again and again, and less and less nicely", () => {
    const due = [0, 1, 2, 3].map((times) => soonWithin + times * asksEvery)
    const lines = ["wantsLuggage", "wantsLuggageStill", "wantsLuggageNow"]
    expect(said({})).toEqual([
      ...lines.map((line, i) => [line, due[i]]),
      ["wantsLuggageNow", due[3]],
    ])
  })

  it("says nothing while they sleep", () => {
    const minutes = minutesOf(settled())
    expect(said(asleepSince(minutes))).toEqual([])
  })
})

describe("who brings luggage", () => {
  it("doesn't disturb its guest, who expects them", () => {
    const door = world.guestRooms[ROOM].hallwayEntrance
    const { interiorEntrance } = world.guestRooms[ROOM]
    const comesIn = (guest: Partial<Guest>) => {
      let state = withPlayerAt(settled(guest), door)
      state = { ...state, doors: { ...state.doors, [`hallway/${ROOM}`]: true } }
      const moveY = Math.sign(interiorEntrance.y - door.y) as -1 | 1
      const inputs: Inputs = { ann: { ...NO_INPUT, moveY } }
      for (let i = 0; i < 40; i += 1) state = tick(world, state, inputs)
      return owner(state)
    }
    expect(comesIn({})).not.toHaveProperty("disturbed")
    // Who has all of theirs does mind.
    const state = withPlayerAt(brought(settled()), door)
    expect(owner(state)).not.toHaveProperty("awaitsLuggage")
  })
})

describe("luggage of others in a guest's room", () => {
  const inOther = world.guestRooms[OTHER_ROOM].guestDestination
  const stranger = staying("guest-2", OTHER_ROOM)
  const minded = (id: string, steps = CONFIG.minds.steps + 2) => {
    let state = afternoon(
      { [id]: lyingAt(id, inOther) },
      { guests: [staying(), stranger] },
    )
    for (let i = 0; i < steps; i += 1) state = tick(world, state, {})
    return guestOf(state, stranger.id)
  }

  it("bothers them as anything does that lies there, and they say why", () => {
    expect(minded(SUITCASE)).toMatchObject({
      ...{ sawLitter: true, says: { line: "notMyLuggage" } },
    })
    expect(minded(SUITCASE, 3).sawLitter).toBeUndefined()
  })

  it("doesn't if it is their own, or anywhere else", () => {
    expect(minded(`suitcase-1-${stranger.id}`).sawLitter).toBeUndefined()
    let state = withGuest(settled(), OWNER, { place: PILE })
    state = withGuest(state, OWNER, { plan: "goUp", doing: "toBed" })
    for (let i = 0; i < CONFIG.minds.steps + 2; i += 1)
      state = tick(world, state, {})
    expect(owner(state).sawLitter).toBeUndefined()
  })
})
