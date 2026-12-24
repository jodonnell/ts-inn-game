import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { sendGoose } from "@/src/sim/goose"
import { cutPower } from "@/src/sim/power"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { SURPRISED, surpriseOf } from "@/src/sim/surprise"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { distance } from "@/src/sim/scurrying"
import type { Place } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { at, HOUR, NOBODY_COMES } from "./saturday"
import { awakeSince, outOfBed } from "./tired"

const INSIDE = insideFrontDoor(inn)!
const FRONT_DOOR = frontDoorOf(inn)!.id
const [ROOM, OTHER] = Object.keys(inn.guestRooms)
const HALLWAY = inn.guestRooms[ROOM].hallwayEntrance
const SECOND = CONFIG.stepsPerSecond

const game = createGame(inn, { seed: 1, players: ["ann"] })
const { doing: _, ...up } = outOfBed(game.guests[0])
void _
const guest = (id: string, change: Partial<Guest>): Guest => ({
  ...{ ...up, id, wasHere: true, room: ROOM, waited: 0, wet: false },
  ...awakeSince(CONFIG.startMinute),
  ...{ checksOut: 1, plan: "wait", place: inn.desk },
  ...change,
})
const waits = guest("waits", { room: null })
/** On the way from the front door up to their room. */
const comes = guest("comes", { plan: "comeBack", place: inn.desk })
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

/** The states from the one in which the wind throws the front door open. */
const blownOpen = (guests: readonly Guest[], again = false) => {
  const calm = innWith(guests)
  const blows = again ? calm.step - 1000 : calm.step
  return {
    ...{ ...calm, doors: { ...calm.doors, [FRONT_DOOR]: true } },
    wind: { blows, ...(again && { again: calm.step }) },
  } satisfies GameState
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
  it("is seen by who is in the lobby as the door flies open, for a moment", () => {
    const state = blownOpen([waits, upstairs])
    expect(surprises(state, waits)).toMatchObject({ kind: "door", at: INSIDE })
    expect(surprises(state, upstairs)).toBeNull()
    const later = { ...state, step: state.step + SURPRISED * SECOND }
    expect(surprises(later, waits)).toBeNull()
  })

  it("isn't noticed by who is asleep, out in the street or upset already", () => {
    const state = blownOpen([])
    const street = inn.wayOut!
    expect(surprises(state, { ...waits, place: street })).toBeNull()
    expect(surprises(state, { ...waits, doing: "sleeping" })).toBeNull()
    expect(surprises(state, { ...waits, doing: "panics" })).toBeNull()
  })

  it("has who walks through the lobby stop, and then go on", () => {
    const states = play(blownOpen([comes]), (SURPRISED + 1) * SECOND)
    const places = states.map(({ guests }) => guests[0].place)
    const far = (place: Place) => distance(place, comes.place)
    expect(far(places[SECOND])).toBe(0)
    expect(far(places.at(-1)!)).toBeGreaterThan(0)
  })

  it("has guests shout about the door, one after the other", () => {
    const states = play(blownOpen([waits, comes]), 6 * SECOND)
    expect(linesIn(states).slice(0, 2)).toEqual([
      "whatWasThat",
      "leafInMyMouth",
    ])
    const [first, second] = ["whatWasThat", "leafInMyMouth"].map((line) =>
      states
        .flatMap(({ guests }) => guests)
        .find(({ says }) => says?.line === line),
    )
    expect(first!.id).not.toBe(second!.id)
  })

  it("cuts short whatever else they are saying, but for a scream", () => {
    const start = blownOpen([])
    const saying = (line: "callsOut" | "gooseBitMe") => {
      const says = { line, since: start.step + 5 }
      const guests = [{ ...waits, says, gooseBit: "first" as const }]
      const states = play({ ...start, step: start.step + 5, guests }, SECOND)
      return linesIn(states)
    }
    expect(saying("callsOut")).toContain("whatWasThat")
    expect(saying("gooseBitMe")).not.toContain("whatWasThat")
  })

  it("has them shout something else as it flies open again", () => {
    const lines = linesIn(play(blownOpen([waits], true), 3 * SECOND))
    expect(lines).toContain("doorAgain")
    expect(lines).not.toContain("whatWasThat")
  })

  it("stops being said once it has been", () => {
    const states = play(blownOpen([waits]), 20 * SECOND)
    expect(linesIn(states)).toContain("leafInMyMouth")
    expect(linesIn(states.slice(-SECOND))).not.toContain("leafInMyMouth")
  })

  it("is the goose, as it storms in", () => {
    const start = sendGoose(inn, innWith([waits]))
    expect(surprises(start, waits)?.kind).toBe("goose")
    expect(linesIn(play(start, SECOND))).toContain("isThatAGoose")
  })

  it("is its bite, to all who see it but the one it has bitten", () => {
    const calm = innWith([waits, comes])
    const state: GameState = {
      ...calm,
      goose: {
        ...{ place: inn.desk, does: "gloats", since: calm.step },
        ...{ last: { kind: "guest", id: "comes" }, way: [INSIDE] },
      },
    }
    expect(surprises(state, waits)?.kind).toBe("bite")
    expect(surprises(state, comes)).toBeNull()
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
    const out = cutPower(innWith([waits, upstairs]))
    const state: GameState = { ...out, power: { back: out.step } }
    expect(surprises(state, waits)?.kind).toBe("light")
    expect(surprises(state, upstairs)?.kind).toBe("light")
    expect(surprises(out, waits)).toBeNull()
    expect(linesIn(play(state, SECOND))).toContain("lightAgain")
  })

  it("isn't shouted about by who is being talked to", () => {
    const state = blownOpen([waits])
    const talk = { guest: "waits", line: "needsRoom", since: state.step }
    const players = [{ id: "ann", place: inn.desk, talk }] as never
    const lines = linesIn(play({ ...state, players }, SECOND))
    expect(lines).not.toContain("whatWasThat")
  })
})
