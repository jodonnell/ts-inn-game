import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import { quietInn as innWorld } from "../quietInn"
import type { GameState, Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { BY_GUEST, gameWith } from "../ui/inn"
import { frozenTick } from "./frozen"
import { askedAt, heardOut } from "./heard"
import { lyingOnly } from "./lying"
import { asleepSince } from "./tired"
import { TAP } from "./states"

const [opening] = gameWith({}).guests
/** Back at the desk from room 1, as nobody had made it up. */
const guest: Guest = {
  ...{ ...opening, plan: "complain", room: "room-1", wrong: "both" },
  waited: 0,
}
const KEYS: GameState["keys"] = {
  ...gameWith({}).keys,
  "room-1": { kind: "guest", id: guest.id },
}

/** Ann hears the guest say this, and they have just asked, if they ask. */
const hearing = (line: LineId, change: Partial<GameState> = {}) =>
  gameWith(
    { ann: { place: BY_GUEST, talk: { guest: guest.id, line, since: 0 } } },
    {
      step: DIALOGUE[line].choices.length > 0 ? askedAt(line, 0) : 0,
      guests: [guest],
      keys: KEYS,
      ...change,
    },
  )

/** The game after Ann gives an answer. */
const answering = (state: GameState, choice: string) =>
  frozenTick(innWorld, state, { ann: { ...NO_INPUT, choice } })

/** Someone else in a room. */
const staying = (room: string): Guest => ({
  ...{ ...opening, id: "pat", plan: "stay", room },
})
/** The guest rooms but theirs */
const OTHERS = Object.keys(innWorld.guestRooms).filter(
  (room) => room !== guest.room,
)
/** Somebody staying in every other room */
const inAllOthers = OTHERS.map((room) => ({
  ...staying(room),
  id: `pat-${room}`,
}))

describe("the answers to a complaint", () => {
  const answersIn = (state: GameState) => toldTo(innWorld, state, "ann")

  it("has one to get the room ready, while it isn't", () => {
    const guests = [guest, ...inAllOthers]
    expect(answersIn(hearing("complaint", { guests }))).toEqual({
      line: "complaint",
      choices: ["getItReady"],
    })
  })

  it("has one to give them another room, if one is ready that nobody has", () => {
    const inHand = { kind: "player", id: "bob" } as const
    for (const key of ["rack", inHand] as const) {
      const keys = { ...KEYS, "room-3": key }
      expect(answersIn(hearing("complaint", { keys }))?.choices).toEqual([
        ...["getItReady", "offerOther"],
      ])
    }
    const { fixtures } = hearing("complaint")
    const beds = OTHERS.flatMap((room) => innWorld.rooms[room].fixtures)
    const unmade = {
      ...fixtures,
      ...Object.fromEntries(
        beds.map(({ id }) => [id, { done: false, work: 0 }]),
      ),
    }
    const state = hearing("complaint", { fixtures: unmade })
    expect(answersIn(state)?.choices).toEqual(["getItReady"])
  })

  it("starts with one that the room is ready, as soon as it is", () => {
    const { fixtures, litter } = hearing("complaint")
    const made = { ...fixtures, "bed-1": { done: true, work: 0 } }
    const clear = lyingOnly(litter)
    const halves = [{ fixtures: made }, { litter: clear }]
    for (const half of halves)
      expect(answersIn(hearing("complaint", half))?.choices).toEqual([
        ...["getItReady", "offerOther"],
      ])
    const ready = { fixtures: made, litter: clear }
    expect(answersIn(hearing("complaint", ready))?.choices).toEqual([
      ...["roomIsReady", "offerOther"],
    ])
    const full = { ...ready, guests: [guest, ...inAllOthers] }
    expect(answersIn(hearing("complaint", full))?.choices).toEqual([
      "roomIsReady",
    ])
  })

  it("only work while they are there", () => {
    const guests = [guest, ...inAllOthers]
    const full = hearing("complaint", { guests })
    expect(answering(full, "offerOther").players).toBe(full.players)
    const next = answering(hearing("complaint"), "offerOther")
    expect(next.players[0].talk?.line).toBe("willWait")
    // They keep waiting, with the key they have, until they are given another,
    // and have nothing more to ask meanwhile.
    expect([next.guests, next.keys]).toEqual([
      [{ ...guest, answer: "given", promisedKey: next.step }],
      KEYS,
    ])
  })
})

/** Nothing is wrong in any room. */
const { fixtures, litter } = gameWith({})
const READY = {
  fixtures: { ...fixtures, "bed-1": { done: true, work: 0 } },
  litter: lyingOnly(litter),
}
describe("a guest who is told that their room is ready", () => {
  it("goes back to it once they have said so, with the key they have", () => {
    const told = answering(hearing("complaint", READY), "roomIsReady")
    expect(told.players[0].talk?.line).toBe("willLookAgain")
    expect(told.guests).toEqual([{ ...guest, answer: "given" }])
    const next = heardOut(innWorld, told, "ann")
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests[0]).toMatchObject({
      ...{ plan: "walk", room: "room-1", moved: false },
      // Item 5 and the report still know that they had to complain.
      wrong: "both",
    })
    expect([next.keys, next.payments]).toEqual([told.keys, told.payments])
  })

  it("goes alone, if another complains too", () => {
    const pat: Guest = { ...guest, id: "pat", room: "room-3" }
    const state = hearing("willLookAgain", { guests: [pat, guest] })
    const next = heardOut(innWorld, state, "ann")
    expect(next.guests.map(({ id, plan }) => [id, plan])).toEqual([
      ["pat", "complain"],
      [guest.id, "walk"],
    ])
  })

  it.each<[Partial<Guest>, Partial<Guest>]>([
    [{ plan: "stay", ...asleepSince(CONFIG.startMinute) }, {}],
    // Talked to, they start to count how long they wait: from the step the
    // talk ends, when nobody talks to them any more. Answered, they have
    // nothing more to ask.
    [
      { plan: "wait", room: null, wrong: null, waited: null, answer: "given" },
      { waited: 1, kept: 1 },
    ],
  ])("only goes if they were complaining: %#", (change, after) => {
    const guests = [{ ...guest, ...change }]
    const state = hearing("willLookAgain", { guests })
    const next = heardOut(innWorld, state, "ann")
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests).toEqual([{ ...guest, ...change, ...after }])
  })
})

describe("a guest who was told their room will be made ready", () => {
  const given: Guest = { ...guest, answer: "given" }
  const askedBy = (more: Partial<GameState>) => {
    const guests = [given]
    const state = gameWith({ ann: { place: BY_GUEST } }, { guests, ...more })
    let next = frozenTick(innWorld, state, { ann: TAP })
    const talk = next.players[0].talk
    if (!talk) throw new Error("ann isn't talking")
    while (next.step < askedAt(talk.line, talk.since))
      next = frozenTick(innWorld, next, {})
    return toldTo(innWorld, next, "ann")
  }

  it("asks only whether it is ready yet, when talked to again", () => {
    const answers = ["getItReady", "offerOther"]
    expect(askedBy({ keys: KEYS })).toEqual({
      line: "asksIfReady",
      choices: answers,
    })
    expect(askedBy({ keys: KEYS, ...READY })?.choices).toEqual([
      ...["roomIsReady", "offerOther"],
    ])
  })
})

describe("what a guest with something to complain of says first", () => {
  const said = (change: Partial<Guest>, more: Partial<GameState> = {}) => {
    const guests = [{ ...guest, ...change }]
    const state = gameWith({ ann: { place: BY_GUEST } }, { guests, ...more })
    return toldTo(innWorld, frozenTick(innWorld, state, { ann: TAP }), "ann")
  }

  it("is the same on the way to the desk, where they wait for an answer", () => {
    expect(said({})?.line).toBe("complaint")
    for (const more of [{}, READY])
      expect(said({ plan: "return" }, more)).toEqual({
        ...{ line: "complaint", choices: [] },
      })
  })

  it("is that they will look again, as they go back", () => {
    expect(said({ plan: "walk" })?.line).toBe("willLookAgain")
    // Those in another room go on about that one.
    const moved = { room: "room-3", moved: true }
    expect(said({ plan: "walk", ...moved })?.line).toBe("reassigned")
  })

  it("is that it is better now, once they stay", () => {
    expect(said({ plan: "stay" }, READY)?.line).toBe("isBetter")
  })
})
