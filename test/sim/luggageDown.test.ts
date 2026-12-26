import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { isExpecting } from "@/src/sim/intruding"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { whereItGoes } from "@/src/sim/whereTo"
import { middleOf, roomAt } from "@/src/sim/world"
import { DAY, HOUR, minutesOf, at, NO_TROUBLE } from "./saturday"
import { playerOf, TAP } from "./states"
import {
  afternoon,
  HOLDALL,
  lyingAt,
  OWNER,
  ROOM,
  staying,
  SUITCASE,
  withPlayerAt,
} from "./withLuggage"

/** With small things counted one by one, as these guests have others to tell of. */
const EACH = { ...CONFIG, smallThings: { perStar: 1 } }

const { asksBefore, waitsFor } = CONFIG.luggage
const LOBBY = roomAt(world, world.desk)
const IN_ROOM = world.guestRooms[ROOM].guestDestination
const PILE = middleOf(world.luggage!.area)
const LAST = staying().checksOut
/** When they mean to go down on their last day. */
const GOES = LAST * DAY + 9 * HOUR
const UPSTAIRS = {
  [SUITCASE]: lyingAt(SUITCASE, IN_ROOM),
  [HOLDALL]: lyingAt(HOLDALL, IN_ROOM),
}
const DOWN = {
  [SUITCASE]: lyingAt(SUITCASE, PILE),
  [HOLDALL]: lyingAt(HOLDALL, PILE),
}

/** Their last morning, some minutes before or after they mean to go down. */
const morning = (
  minutes: number,
  luggage: GameState["luggage"] = UPSTAIRS,
  change: Partial<Guest> = {},
): GameState => {
  const { alarm: _, ...guest } = staying()
  void _
  const leaves: Guest = {
    ...{ ...guest, checkOutAt: GOES, luggageCame: "inTime", decided: LAST },
    ...{ busyUntil: GOES + 5 * HOUR, ...change },
  }
  const state = afternoon(luggage, { guests: [leaves] })
  return {
    ...at(state, GOES + minutes),
    arrivals: { ...state.arrivals, day: LAST },
    phone: { ...state.phone, day: LAST },
    maid: { ...state.maid, day: LAST },
    // For saves, as if only that day had been drawn
    troubles: { ...NO_TROUBLE.troubles, day: LAST },
  }
}
const owner = ({ guests }: GameState) => guests.find(({ id }) => id === OWNER)!
const play = (start: GameState, steps: number) => {
  const states = [start]
  for (let i = 0; i < steps; i += 1) states.push(tick(world, states[i], {}))
  return states
}
/** Every state until something is so. */
const playUntil = (start: GameState, isSo: (state: GameState) => boolean) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > 8000) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}
const asked = () => play(morning(-asksBefore), 2).at(-1)!
const isOff = (state: GameState) => owner(state).plan === "bringKey"

describe("a guest on their last morning", () => {
  it("asks for their luggage to be brought down, a while before they go", () => {
    const early = play(morning(-asksBefore - 5), 2).at(-1)!
    expect(owner(early)).not.toHaveProperty("asksDown")
    const state = asked()
    expect(owner(state)).toMatchObject({ says: { line: "asksLuggageDown" } })
    expect(owner(state).asksDown).toBeLessThanOrEqual(state.step)
    expect(stateOf(state, world)).toBe(state)
    expect(isExpecting(state, owner(state))).toBe(true)
  })

  it("asks for nothing without any, or with all of it down there already", () => {
    for (const luggage of [{}, DOWN]) {
      const states = playUntil(morning(-asksBefore, luggage), isOff)
      expect(owner(states.at(-1)!)).not.toHaveProperty("asksDown")
      expect(minutesOf(states.at(-1)!)).toBeLessThan(GOES + 5)
    }
  })

  it("doesn't wait for what was never brought up any more, but minds that", () => {
    const state = play(
      morning(
        -asksBefore,
        { ...UPSTAIRS, [HOLDALL]: DOWN[HOLDALL] },
        {
          luggageCame: undefined,
          awaitsLuggage: 1000,
        },
      ),
      2,
    ).at(-1)!
    expect(owner(state)).toMatchObject({ luggageCame: "late" })
    expect(owner(state)).toHaveProperty("asksDown")
    expect(owner(state)).not.toHaveProperty("awaitsLuggage")
  })
})

describe("a guest who phones the desk for their luggage to go down", () => {
  const { ringMinutes } = CONFIG.phone
  const FIRST = -asksBefore - ringMinutes
  const DESK = world.counter!.behind
  const BY_PHONE = {
    x: middleOf(world.phone!).x,
    y: DESK.y + DESK.height - CONFIG.playerHalfSize - 1,
  }
  const ringsFor = ({ phone }: GameState) => phone.rings?.by
  const ringing = (change: Partial<Guest> = {}) =>
    playUntil(
      withPlayerAt(
        morning(FIRST - 2, UPSTAIRS, {
          ...{ doing: "reading", busyUntil: GOES + 5 * HOUR },
          ...change,
        }),
        BY_PHONE,
      ),
      (state) => ringsFor(state) === OWNER,
    ).at(-1)!

  it("rings before they would call out, and asks for it once that is answered", () => {
    const state = ringing()
    expect(stateOf(state, world)).toBe(state)
    expect(owner(state)).not.toHaveProperty("asksDown")
    const taken = tick(world, state, { ann: TAP })
    expect(playerOf(taken).talk).toMatchObject({
      ...{ guest: OWNER, line: "phonesLuggageDown" },
    })
    const heard = playUntil(taken, (each) => "asksDown" in owner(each))
    for (const each of heard) {
      expect(owner(each).says?.line).not.toBe("asksLuggageDown")
      expect(stateOf(each, world)).toBe(each)
    }
    const later = play(heard.at(-1)!, 100)
    expect(later.map(ringsFor)).not.toContain(OWNER)
  })

  it("calls out for it as ever if nobody answers", () => {
    const states = playUntil(ringing(), (each) => "asksDown" in owner(each))
    const last = states.at(-1)!
    expect(ringsFor(last)).toBeUndefined()
    expect(owner(last)).toMatchObject({ says: { line: "asksLuggageDown" } })
    const minutes = minutesOf(last) - GOES
    expect(minutes).toBeLessThan(-asksBefore + ringMinutes)
  })

  it("doesn't ring with all of it down there", () => {
    const from = morning(FIRST - 2, DOWN, { doing: "reading" })
    const states = play(from, stepsIn(ringMinutes, CONFIG))
    expect(states.map(ringsFor)).not.toContain(OWNER)
  })

  it("never rings in their sleep", () => {
    const from = morning(FIRST - 2, UPSTAIRS, { doing: "sleeping" })
    const calls = play(from, stepsIn(ringMinutes, CONFIG)).filter(
      (each) => ringsFor(each) === OWNER,
    )
    for (const each of calls) expect(owner(each).doing).not.toBe("sleeping")
  })

  it("hangs up once all of it is down there", () => {
    const state = { ...ringing(), luggage: DOWN }
    expect(ringsFor(play(state, 2).at(-1)!)).toBeUndefined()
  })
})

describe("luggage that is to go down", () => {
  it("can be picked up in the room, and is shown to go to the lobby", () => {
    const state = withPlayerAt(asked(), IN_ROOM)
    const { tap } = interactionsOf(world, state, playerOf(state), CONFIG)
    expect(tap).toMatchObject({ kind: "pickUp" })
    const held = tick(world, tick(world, state, { ann: TAP }), {})
    const { door } = whereItGoes(world, held, playerOf(held), CONFIG)
    expect(door).toBe(`hallway/${ROOM}`)
  })

  it("is there to stay once it is put down anywhere in the lobby", () => {
    const base = asked()
    const place = { x: PILE.x, y: PILE.y }
    const luggage = {
      ...base.luggage,
      [SUITCASE]: { kind: "carried", by: "ann" },
    } as const
    const state = withPlayerAt({ ...base, luggage }, place)
    const down = tick(world, tick(world, state, { ann: TAP }), {})
    expect(down.luggage[SUITCASE]).toEqual(lyingAt(SUITCASE, place))
    const { tap } = interactionsOf(world, down, playerOf(down), CONFIG)
    expect(tap).not.toMatchObject({ kind: "pickUp" })
  })

  it("comes off the cart there", () => {
    const base = withPlayerAt(asked(), PILE)
    const state: GameState = {
      ...base,
      luggage: { ...base.luggage, [SUITCASE]: { kind: "onCart" } },
      cart: { kind: "carried", by: "ann", ahead: { x: 0, y: 0 } },
    }
    const { tap } = interactionsOf(world, state, playerOf(state), CONFIG)
    expect(tap).toEqual({ kind: "unload", id: SUITCASE })
  })
})

describe("who has it brought down", () => {
  const brought = () => tick(world, { ...asked(), luggage: DOWN }, {})

  it("thanks for it, goes when they meant to, and thinks no worse of the inn", () => {
    const state = brought()
    expect(owner(state)).toMatchObject({
      ...{ luggageDown: "brought", says: { line: "getsLuggageDown" } },
    })
    expect(stateOf(state, world)).toBe(state)
    const states = playUntil(state, isOff)
    const goes = states.at(-1)!
    expect(minutesOf(goes)).toBeGreaterThanOrEqual(GOES)
    expect(minutesOf(goes)).toBeLessThan(GOES + 5)
    expect(happinessOf(owner(goes))).toBe(happinessOf(owner(asked())))
    // It stays there until they leave the inn, and goes along.
    expect(goes.luggage).toEqual(DOWN)
    const gone = playUntil(goes, ({ guests }) => guests.length === 0)
    for (const [i, each] of gone.entries())
      if (i % 25 === 0) expect(stateOf(each, world)).toBe(each)
    const isLeaving = gone.find((each) => owner(each)?.plan === "leave")!
    expect(Object.values(isLeaving.luggage)).toEqual([
      { kind: "carried", by: OWNER },
      { kind: "carried", by: OWNER },
    ])
    expect(gone.at(-1)!.luggage).toEqual({})
    expect(gone.at(-1)!.payments).toHaveLength(1)
  })
})

describe("who doesn't", () => {
  const states = playUntil(asked(), isOff)
  const goes = states.at(-1)!

  it("waits for a while longer, and asks again", () => {
    expect(minutesOf(goes)).toBeGreaterThanOrEqual(GOES + waitsFor)
    expect(minutesOf(goes)).toBeLessThan(GOES + waitsFor + 5)
    const lines = states.flatMap((state) => owner(state).says?.line ?? [])
    expect(new Set<LineId>(lines)).toEqual(
      new Set(["asksLuggageDown", "asksLuggageDownAgain"]),
    )
  })

  it("carries it themselves in the end, and minds that", () => {
    const after = tick(world, goes, {})
    expect(owner(after).luggageDown).toBe("carried")
    expect(reasonsOf(owner(after), CONFIG)).toContain("carriedLuggage")
    const { luggageDown: _, ...without } = owner(after)
    void _
    expect(happinessOf(owner(after), EACH) - happinessOf(without, EACH)).toBe(
      CONFIG.stars.carriedLuggage,
    )
    expect(CONFIG.stars.carriedLuggage).toBeLessThan(0)
    for (const id of [SUITCASE, HOLDALL])
      expect(after.luggage[id]).toEqual({ kind: "carried", by: OWNER })
    expect(stateOf(after, world)).toBe(after)
    const gone = playUntil(after, ({ guests }) => guests.length === 0)
    for (const [i, each] of gone.entries())
      if (i % 25 === 0) expect(stateOf(each, world)).toBe(each)
    expect(gone.at(-1)!.luggage).toEqual({})
  })

  it("never waits past the time by which all have gone down", () => {
    const last = LAST * DAY + CONFIG.checkOut.to
    const late = play(
      morning(last - GOES - 3, UPSTAIRS, { checkOutAt: last - 3 }),
      stepsIn(10, CONFIG),
    )
    const off = late.find(isOff)!
    expect(minutesOf(off)).toBeLessThan(last + 5)
  })

  it("leaves what is on its way down to players, and takes it at the door", () => {
    const base = asked()
    const started: GameState = {
      ...withPlayerAt(base, middleOf(world.rooms.hallway.floors[0])),
      luggage: { [SUITCASE]: { kind: "carried", by: "ann" } },
    }
    const off = playUntil(started, isOff)
    const next = tick(world, off.at(-1)!, {})
    expect(owner(next)).not.toHaveProperty("luggageDown")
    expect(next.luggage[SUITCASE]).toEqual({ kind: "carried", by: "ann" })
    const gone = playUntil(next, ({ guests }) => guests.length === 0)
    expect(gone.at(-1)!.luggage).toEqual({})
    expect(LOBBY).toBe(roomAt(world, PILE))
  })
})
