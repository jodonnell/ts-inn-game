import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { cutPower } from "@/src/sim/power"
import { type GameState, type Guest } from "@/src/sim/state"
import { SURPRISED, surpriseOf } from "@/src/sim/surprise"
import { tick } from "@/src/sim/tick"
import { quietInn as inn } from "../quietInn"
import { at, HOUR, NOBODY_COMES } from "./saturday"
import { awakeSince, outOfBed } from "./tired"
import { busyMorning } from "./busyMorning"

const [ROOM, OTHER] = Object.keys(inn.guestRooms)
const HALLWAY = inn.guestRooms[ROOM].hallwayEntrance
const SECOND = CONFIG.stepsPerSecond

const game = busyMorning(inn, { seed: 1, players: ["ann"] })
const { doing: _, ...up } = outOfBed(game.guests[0])
void _
const guest = (id: string, change: Partial<Guest>): Guest => ({
  ...{ ...up, id, wasHere: true, room: ROOM, waited: 0, wet: false },
  ...awakeSince(CONFIG.startMinute),
  ...{ checksOut: 1, plan: "wait", place: inn.desk },
  ...change,
})
const waits = guest("waits", { room: null })
const upstairs = guest("upstairs", { room: OTHER, place: HALLWAY })

const innWith = (
  guests: readonly Guest[],
  change: Partial<GameState> = {},
): GameState =>
  at(
    {
      ...{ ...game, guests, mud: [], ...NOBODY_COMES },
      phone: { ...game.phone, day: 0 },
      players: [{ id: "ann", place: HALLWAY }],
      ...change,
    },
    15 * HOUR,
  )

/** The power has just come back. */
const litAgain = (guests: readonly Guest[]) => {
  const out = cutPower(innWith(guests))
  return { ...out, power: { back: out.step } } satisfies GameState
}
const play = (start: GameState, steps: number) => {
  const states = [start]
  for (let i = 0; i < steps; i += 1) states.push(tick(inn, states.at(-1)!, {}))
  return states
}
/** What everybody says in some states, each once and in order. */
const linesIn = (states: readonly GameState[]) => [
  ...new Set(
    states.flatMap(({ guests }) =>
      guests.flatMap(({ says }) => says?.line ?? []),
    ),
  ),
]
const surprises = (state: GameState, who: Guest) =>
  surpriseOf(inn, state, who, CONFIG)

describe("a surprise", () => {
  it("lasts for a moment", () => {
    const state = litAgain([waits])
    expect(surprises(state, waits)).toMatchObject({ kind: "light" })
    const later = { ...state, step: state.step + SURPRISED * SECOND }
    expect(surprises(later, waits)).toBeNull()
  })

  it("isn't noticed by who is asleep, out in the street or upset already", () => {
    const state = litAgain([])
    const street = inn.wayOut!
    expect(surprises(state, { ...waits, place: street })).toBeNull()
    expect(surprises(state, { ...waits, doing: "sleeping" })).toBeNull()
    expect(surprises(state, { ...waits, doing: "panics" })).toBeNull()
  })

  it("cuts short whatever else they are saying, but for a scream", () => {
    const start = litAgain([])
    const saying = (line: "callsOut" | "sawMouse") => {
      const says = { line, since: start.step }
      const guests = [{ ...waits, says }]
      const states = play({ ...start, guests }, SECOND)
      return linesIn(states)
    }
    expect(saying("callsOut")).toContain("lightAgain")
    expect(saying("sawMouse")).not.toContain("lightAgain")
  })

  it("stops being said once it has been", () => {
    const states = play(litAgain([waits]), 20 * SECOND)
    expect(linesIn(states)).toContain("lightAgain")
    expect(linesIn(states.slice(-SECOND))).not.toContain("lightAgain")
  })

  it("is somebody who bursts out screaming, to who is near", () => {
    const says = { line: "mouse", since: innWith([]).step } as const
    const screams = guest("screams", { place: HALLWAY, doing: "panics", says })
    const state = innWith([screams, upstairs, waits])
    expect(surprises(state, upstairs)).toMatchObject({
      ...{ kind: "scream", at: HALLWAY },
    })
    expect(surprises(state, waits)).toBeNull()
    expect(surprises(state, screams)).toBeNull()
  })

  it("is light again all over the inn, once the power is back", () => {
    const state = litAgain([waits, upstairs])
    const out = cutPower(innWith([waits, upstairs]))
    expect(surprises(state, waits)?.kind).toBe("light")
    expect(surprises(state, upstairs)?.kind).toBe("light")
    expect(surprises(out, waits)).toBeNull()
    expect(linesIn(play(state, SECOND))).toContain("lightAgain")
  })

  it("isn't shouted about by who is being talked to", () => {
    const state = litAgain([waits])
    const talk = { guest: "waits", line: "needsRoom", since: state.step }
    const players = [{ id: "ann", place: inn.desk, talk }] as never
    const lines = linesIn(play({ ...state, players }, SECOND))
    expect(lines).not.toContain("lightAgain")
  })
})
