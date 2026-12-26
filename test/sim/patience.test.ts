import { describe, expect, it } from "vitest"
import { minutesAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { moodOf, patienceOf, snubOf } from "@/src/sim/personalities"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { BY_GUEST, IN_ROOM_1, anyGuestOf, at, gameWith } from "../ui/inn"
import { frozenTick } from "./frozen"
import { withLowFire } from "./states"

const opening = anyGuestOf(gameWith({}))
const patience = patienceOf(opening, CONFIG)

/** Ann is far from the guest, unless she is put somewhere else, and the fire is low. */
const gameOf = (change: Partial<Guest> = {}, place = IN_ROOM_1): GameState =>
  withLowFire(
    gameWith({ ann: { place } }, { guests: [{ ...opening, ...change }] }),
  )
const step = (state: GameState, inputs: Inputs = {}, world = innWorld) =>
  frozenTick(world, state, inputs)
const after = (steps: number, start: GameState, world = innWorld) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = step(state, {}, world)
  return state
}
/** Every state until no guest is left, or for a minute. */
const untilGone = (start: GameState) => {
  const states = [start]
  while (states.at(-1)!.guests.length > 0) {
    if (states.length > 60 * CONFIG.stepsPerSecond) throw new Error("Stuck")
    states.push(step(states.at(-1)!))
  }
  return states
}

describe("the patience of a guest who wants a room", () => {
  it("lasts half an hour of the inn's clock for an ordinary guest", () => {
    const minutes = minutesAt(patience, CONFIG) - minutesAt(0, CONFIG)
    expect(minutes).toBeCloseTo(30)
  })

  it("isn't the same for every personality", () => {
    const { easygoing, ordinary, hurried } = CONFIG.personalities
    expect(easygoing.patience).toBeGreaterThan(ordinary.patience)
    expect(ordinary.patience).toBeGreaterThan(hurried.patience)
    const last = { unanswered: patience - 1 }
    expect(step(gameOf(last)).guests[0].plan).toBe("leave")
    const calm = step(gameOf({ ...last, personality: "easygoing" }))
    expect(calm.guests[0].plan).toBe("wait")
  })

  it("runs out if nobody ever comes, and not before", () => {
    const waiting = after(patience - 1, gameOf())
    expect(waiting.guests[0].plan).toBe("wait")
    expect(step(waiting).guests[0].plan).toBe("leave")
  })

  it("doesn't run during the opening scene", () => {
    const start = { ...gameOf(), playFrom: null }
    const [guest] = step(start).guests
    expect(guest.unanswered).toBe(0)
  })

  it("holds while somebody is talking to them", () => {
    const start = after(1, gameOf({ unanswered: 7 }, BY_GUEST))
    expect(start.players[0].talk).toBeDefined()
    expect(after(50, start).guests[0].unanswered).toBe(7)
  })

  it.each(["given", "told"] as const)(
    "holds once they have been answered: %s",
    (answer) => {
      const start = gameOf({ answer, waited: 0, unanswered: patience - 1 })
      expect(after(50, start).guests[0]).toMatchObject({
        ...{ plan: "wait", unanswered: patience - 1 },
      })
    },
  )

  it("isn't what one who complains goes by", () => {
    const back = { room: "room-1", wrong: "both", waited: 7 } as const
    const start = gameOf({ ...back, plan: "complain" })
    expect(after(50, start).guests[0]).toMatchObject({
      ...{ plan: "complain", unanswered: 0 },
    })
  })

  it("is shorter for every time somebody walks off without an answer", () => {
    const talk = { guest: opening.id, line: "needsRoom", since: 0 } as const
    const start = gameWith(
      { ann: { place: IN_ROOM_1, talk } },
      { guests: [{ ...opening, waited: 0 }] },
    )
    const [guest] = step(start).guests
    expect(guest).toMatchObject({ answer: "none", ignored: true })
    expect(guest.unanswered).toBeGreaterThanOrEqual(snubOf(opening, CONFIG))
    expect(snubOf(opening, CONFIG)).toBeGreaterThan(1)
  })
})

/** Each way to wait at the desk after somebody has seen to a guest there, or not. */
const COMPLAINS = { plan: "complain", room: "room-1", wrong: "both" } as const
const KEPT = [
  ["were offered a room", { answer: "given" }],
  ["were told somebody will be right with them", { answer: "told" }],
  ["were told their room will be ready", { ...COMPLAINS, answer: "given" }],
  ["complain, and were told to wait", { ...COMPLAINS, answer: "told" }],
  ["complain, with no answer", { ...COMPLAINS, answer: "none" }],
] as const

describe("a guest who is kept waiting at the desk", () => {
  const longest = stepsIn(CONFIG.keptWaitingMinutes, CONFIG)
  const kept = (change: Partial<Guest>, place = IN_ROOM_1): GameState => {
    const start = gameOf({ waited: 0, ...change }, place)
    const { id } = opening
    return change.room
      ? { ...start, keys: { ...start.keys, "room-1": { kind: "guest", id } } }
      : start
  }

  it("has longer than a long wait is", () => {
    expect(longest).toBeGreaterThan(CONFIG.longWaitSteps)
  })

  it.each(KEPT)("leaves in the end, if they %s", (_, change) => {
    const waiting = after(longest - 1, kept(change))
    expect(waiting.guests[0].plan).toBe(
      waiting.guests[0].room ? "complain" : "wait",
    )
    const next = step(waiting)
    const says = { line: "givesUp", since: next.step }
    expect(next.guests[0]).toMatchObject({ plan: "leave", room: null, says })
    expect(next.keys["room-1"]).toBe("rack")
    expect(next.payments).toEqual([])
    expect(untilGone(next).at(-1)!.guests).toEqual([])
  })

  it("doesn't leave while somebody is talking to them", () => {
    const change = { ...COMPLAINS, answer: "none" } as const
    const start = kept({ ...change, kept: longest - 1 }, BY_GUEST)
    const talk = { guest: opening.id, line: "complaint", since: 0 } as const
    const players = [{ ...start.players[0], talk }]
    const next = after(50, { ...start, players })
    expect(next.guests[0]).toMatchObject({
      ...{ plan: "complain", kept: longest - 1 },
    })
  })

  it("has all that time again once they come back from a room", () => {
    const start = kept({ answer: "given", kept: longest - 1 }, BY_GUEST)
    const holder = { kind: "player", id: "ann" } as const
    const press = { ann: { ...NO_INPUT, interactPressed: true } }
    const keys = { ...start.keys, "room-3": holder }
    const next = step({ ...start, keys }, press)
    expect(next.guests[0]).toMatchObject({ plan: "walk", room: "room-3" })
    expect(next.guests[0].kept).toBeUndefined()
  })
})

describe("a guest whose patience has run out", () => {
  const start = gameOf({ unanswered: patience - 1 })

  it("walks out of the front door to the street, and is gone", () => {
    const states = untilGone(start)
    const rooms = states.flatMap(({ guests }) =>
      guests.map(({ place }) => roomAt(innWorld, place)),
    )
    expect([...new Set(rooms)]).toEqual(["lobby", "street"])
    // They shut the door behind them.
    expect(states.at(-1)!.doors).toEqual(start.doors)
  })

  it("leaves no more mud on the way out", () => {
    expect(untilGone(start).at(-1)!.mud).toEqual(start.mud)
  })

  it("can't be talked to or given a key any more", () => {
    const leaving = {
      ...gameOf({ plan: "leave" }, BY_GUEST),
      keys: {
        ...start.keys,
        "room-3": { kind: "player", id: "ann" } as const,
      },
    }
    const press = { ann: { ...NO_INPUT, interactPressed: true } }
    const next = step(leaving, press)
    expect(next.players[0].talk).toBeUndefined()
    expect(next.keys["room-3"]).toEqual(leaving.keys["room-3"])
  })

  it("is gone at once from an inn with no way out", () => {
    const { wayOut: _, ...shut } = innWorld
    void _
    expect(after(2, start, shut).guests).toEqual([])
  })
})

describe("with a sofa in the lobby", () => {
  const { percentLonger } = CONFIG.innShop.lobbySofa
  const seated = (state: GameState): GameState => ({
    ...state,
    innOwns: ["lobbySofa"],
  })
  const longer = (steps: number) => (steps * (100 + percentLonger)) / 100
  /** How many steps it is until this is so, or that many if it never is. */
  const stepsUntil = (
    start: GameState,
    isSo: (guest: Guest) => boolean,
    most = 10_000,
  ) => {
    let state = start
    for (let i = 0; i < most; i += 1) {
      if (isSo(state.guests[0])) return i
      state = step(state)
    }
    return most
  }

  it("a guest who wants a room is cross that much later, and leaves that much later", () => {
    expect(percentLonger).toBeGreaterThan(0)
    const isIn = (mood: string) => (guest: Guest) =>
      moodOf(guest, CONFIG) === mood
    for (const isSo of [
      isIn("impatient"),
      isIn("angry"),
      ({ plan }: Guest) => plan === "leave",
    ]) {
      const usual = stepsUntil(gameOf(), isSo)
      const steps = stepsUntil(seated(gameOf()), isSo)
      // To the step in which it is counted
      expect(Math.abs(steps - longer(usual))).toBeLessThanOrEqual(2)
    }
  })

  it("a guest who was answered waits that much longer before it is long to them", () => {
    const start = gameOf({ answer: "given", waited: 0 })
    const steps = 300
    const [usual] = after(steps, start).guests
    expect(usual).toMatchObject({ waited: steps, kept: steps })
    const [guest] = after(longer(steps), seated(start)).guests
    expect(Math.abs(guest.waited! - steps)).toBeLessThanOrEqual(1)
    expect(Math.abs(guest.kept! - steps)).toBeLessThanOrEqual(1)
  })
})

describe("with a good fire in the lobby", () => {
  const { percentLonger } = CONFIG.fire
  const goodFire = (state: GameState): GameState => ({
    ...state,
    fire: { fed: minutesAt(state.step, CONFIG), work: 0 },
  })
  const blocked = (state: GameState): GameState => ({
    ...goodFire(state),
    smoke: { since: state.step, thick: 0, work: 0 },
  })
  const steps = 300
  const worn = (state: GameState) => after(steps, state).guests[0].unanswered

  it("a guest at the desk loses patience that much more slowly", () => {
    expect(percentLonger).toBeGreaterThan(0)
    expect(worn(gameOf())).toBe(steps)
    const felt = (steps * 100) / (100 + percentLonger)
    expect(Math.abs(worn(goodFire(gameOf())) - felt)).toBeLessThanOrEqual(1)
  })

  it("they don't while its chimney is blocked and it only smokes", () => {
    expect(worn(blocked(gameOf()))).toBe(steps)
  })

  it("a sofa helps besides", () => {
    const seated = { ...gameOf(), innOwns: ["lobbySofa"] } as const
    expect(worn(goodFire(seated))).toBeLessThan(worn(goodFire(gameOf())))
    expect(worn(goodFire(seated))).toBeLessThan(worn(seated))
  })
})

/** The first moment of a mood, for that guest. */
const since = (mood: "impatient" | "angry") => {
  for (let unanswered = 0; unanswered < patience; unanswered += 1)
    if (moodOf({ ...opening, unanswered }, CONFIG) === mood) return unanswered
  throw new Error(`They are never ${mood}`)
}

describe("the mood of a guest", () => {
  it("gets worse the longer nobody answers", () => {
    expect(moodOf(opening, CONFIG)).toBe("calm")
    expect(since("impatient")).toBeGreaterThan(0)
    expect(since("angry")).toBeGreaterThan(since("impatient"))
  })

  it("is calm again once they have been answered", () => {
    for (const answer of ["given", "told"] as const) {
      const guest = { ...opening, unanswered: since("angry"), answer }
      expect(moodOf(guest, CONFIG)).toBe("calm")
    }
  })

  it.each([
    ["calm", 0, undefined, "needsRoom"],
    ["calm", 0, "none", "needsRoomAgain"],
    // Nobody has heard their story yet.
    ["impatient", since("impatient"), undefined, "needsRoom"],
    ["impatient", since("impatient"), "none", "needsRoomImpatient"],
    ["angry", since("angry"), undefined, "needsRoomAngry"],
    ["angry", since("angry"), "none", "needsRoomAngry"],
  ] as const)("shows in how they ask: %s, at %i, %s", (...given) => {
    const [, unanswered, answer, line] = given
    const start = gameOf({ unanswered, ...(answer && { answer }) }, BY_GUEST)
    expect(step(start).players[0].talk?.line).toBe(line)
  })
})

describe("a guest who calls out", () => {
  /** In the lobby, too far for them to start talking to. */
  const PASSING = at("lobby", 10, 9)
  const impatient = { unanswered: since("impatient") }

  it("does so to who passes by, once they are impatient", () => {
    expect(step(gameOf({}, PASSING)).guests[0].says).toBeUndefined()
    const next = step(gameOf(impatient, PASSING))
    expect(next.players[0].talk).toBeUndefined()
    const says = { line: "callsOut", since: next.step }
    expect(next.guests[0].says).toEqual(says)
    const angry = step(gameOf({ unanswered: since("angry") }, PASSING))
    expect(angry.guests[0].says?.line).toBe("callsOutAngry")
  })

  it("doesn't to nobody, or to somebody whose window is gone", () => {
    expect(step(gameOf(impatient)).guests[0].says).toBeUndefined()
    const gone = { ann: { ...NO_INPUT, away: "briefly" } } as const
    const next = step(gameOf(impatient, PASSING), gone)
    expect(next.guests[0].says).toBeUndefined()
  })

  it("does so again after a while, and not all the time", () => {
    const first = step(gameOf(impatient, PASSING))
    const says = first.guests[0].says!
    const before = after(CONFIG.callEvery - 1, first)
    expect(before.guests[0].says).toEqual(says)
    const again = step(before).guests[0].says!
    expect(again.since).toBe(says.since + CONFIG.callEvery)
  })

  it("stops as soon as somebody talks to them", () => {
    const calling = step(gameOf(impatient, PASSING))
    const players = [{ id: "ann", place: BY_GUEST }]
    const next = step({ ...calling, players })
    expect(next.players[0].talk).toBeDefined()
    expect(next.guests[0].says).toBeUndefined()
  })

  it("says that they have had enough as they leave", () => {
    const next = step(gameOf({ unanswered: patience - 1 }))
    const says = { line: "givesUp", since: next.step }
    expect(next.guests[0]).toMatchObject({ plan: "leave", says })
    expect(after(10, next).guests[0].says).toEqual(says)
  })
})
