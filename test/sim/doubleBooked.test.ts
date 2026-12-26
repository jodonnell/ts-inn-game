import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { stepClaimants } from "@/src/sim/doubleBooked"
import { pieceOf } from "@/src/sim/luggage"
import { stepsIn } from "@/src/sim/clock"
import { claimantsOf, isTrueProof, PROOF_LINES } from "@/src/sim/claims"
import { isReadyToGive, isTaken } from "@/src/sim/freeRooms"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { laterDay } from "@/src/sim/laterDay"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { CHANTS } from "@/src/sim/sitIn"
import { reasonsOf } from "@/src/sim/stays"
import { keyToGive, startTalk, toldTo, withoutTalk } from "@/src/sim/talking"
import type { ChoiceId, LineId } from "@/src/sim/dialogue"
import { BEHIND_DESK, IN_ROOM_1 } from "../ui/inn"
import { PRESS } from "./states"
import { at, DAY, fridayNight, HOUR, minutesOf, until } from "./saturday"

const { doubleBooked: rules } = CONFIG.troubles
const day = 2
const bookedAt = day * DAY + 11 * HOUR

const DUE: GameState["troubles"] = {
  ...{ random: 1, day, seen: ["double-booked"] },
  due: [{ id: "double-booked", at: bookedAt }],
}

/** An inn with nobody in it but Ann, a moment before the two come. */
const before = (random = 1): GameState => {
  const night = at(fridayNight(world), bookedAt - 1)
  return {
    ...night,
    guests: [],
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    random,
    troubles: DUE,
  }
}
const latest = (day + 1) * DAY
const ROOMS = Object.keys(world.guestRooms)
const bothWait = ({ guests }: GameState) =>
  guests.length === 2 && guests.every(({ plan }) => plan === "wait")
const atDesk = (random = 1) =>
  until(world, before(random), bothWait, { latest }).at(-1)!

describe("two guests who have booked the same room", () => {
  it("come in once, claim one free room, and only one of them is right", () => {
    for (const random of [1, 2, 3, 4, 5]) {
      const state = atDesk(random)
      const [one, other] = claimantsOf(state.guests)
      expect(one.claims.room).toBe(other.claims.room)
      expect(
        [one, other].filter(({ claims }) => isTrueProof(claims.proof)),
      ).toHaveLength(1)
      expect(state.keys[one.claims.room]).toBe("rack")
      expect(state.troubles.bookedAt).toBeUndefined()
    }
  })

  it("bring luggage, as all who come by then", () => {
    const { guests, luggage } = atDesk()
    expect(
      new Set(Object.keys(luggage).map((id) => pieceOf(id)?.owner)),
    ).toEqual(new Set(guests.map(({ id }) => id)))
  })

  it("come one behind the other", () => {
    const came = until(world, before(), ({ guests }) => guests.length > 0, {
      latest,
    })
    const [one, other] = came.at(-1)!.guests
    expect(one.place).not.toEqual(other.place)
  })

  it("can be saved in the very step in which they come, whatever the time", () => {
    const steps = stepsIn(1, CONFIG) + 1
    for (let i = 0; i < steps; i += 1) {
      const now = { ...before(), step: before().step + i }
      const { due: _, ...troubles } = now.troubles
      void _
      const state = {
        ...now,
        troubles: { ...troubles, due: DUE.due, bookedAt: 0 },
      }
      const come = stepClaimants(world, state, CONFIG)
      expect(come.guests).toHaveLength(2)
      expect(stateOf(come, world)).toBe(come)
    }
  })

  it("aren't always told apart by who comes first, or by the same proof", () => {
    const all = Array.from({ length: 12 }, (_, i) =>
      claimantsOf(
        until(world, before(i * 7919), ({ guests }) => guests.length > 0, {
          latest,
        }).at(-1)!.guests,
      ),
    )
    const firsts = all.map(([{ claims }]) => isTrueProof(claims.proof))
    expect(new Set(firsts).size).toBe(2)
    const proofs = all.flat().map(({ claims }) => claims.proof)
    expect(new Set(proofs).size).toBeGreaterThan(3)
  })

  it("keep that room from everybody else meanwhile", () => {
    const { guests, ...state } = atDesk()
    const { room } = claimantsOf(guests)[0].claims
    expect(isTaken(guests, room)).toBe(true)
    expect(isReadyToGive(world, { ...state, guests }, room)).toBe(false)
  })

  it("wait for a room to be free, and don't come at all if none is in time", () => {
    const full = { ...fridayNight(world), arrivals: before().arrivals }
    const start = {
      ...at(full, bookedAt - 1),
      // They stay on, whatever day it is.
      guests: full.guests.map((guest) => ({ ...guest, checksOut: 9 })),
      troubles: before().troubles,
    }
    const evening = day * DAY + rules.latest + 1
    const states = until(world, start, (now) => minutesOf(now) >= evening, {
      latest,
    })
    expect(states.some(({ troubles }) => troubles.bookedAt)).toBe(true)
    const last = states.at(-1)!
    expect(claimantsOf(last.guests)).toEqual([])
    expect(last.troubles.bookedAt).toBeUndefined()
    expect(stateOf(last, world)).toBe(last)
  })

  it("are kept by a save, and must be as such guests are", () => {
    const state = atDesk()
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read).toMatchObject({
      ok: true,
      state: { guests: state.guests.map(({ claims }) => ({ claims })) },
    })
    const [one, other] = state.guests
    for (const wrong of [
      { ...one, claims: { ...one.claims, room: "lobby" } },
      { ...one, claims: { ...one.claims, proof: "sworn" } },
      { ...one, plan: "leave" },
    ])
      expect(stateOf({ ...state, guests: [wrong, other] }, world)).toBeNull()
    const start = before()
    expect(stateOf(start, world)).toBe(start)
    const troubles = { ...start.troubles, bookedAt: bookedAt + DAY }
    expect(stateOf({ ...start, troubles }, world)).toBeNull()
  })
})

it("has a time by day at which they come, early enough to sit until evening", () => {
  const { comes } = LATER_EVENTS.find(({ id }) => id === "double-booked")!
  if (!("to" in comes)) throw new Error("They come by themselves")
  expect(comes.to).toBeLessThan(rules.latest)
  expect(rules.latest).toBeLessThan(rules.sitsUntil)
  expect(rules.sitsUntil).toBeLessThan(CONFIG.bedtime.from)
  expect(rules.decideMinutes).toBeLessThan(CONFIG.keptWaitingMinutes)
})

/** What Ann answers to who has this proof, by the line and what she is asked. */
type Answers = (
  line: LineId,
  isRight: boolean,
  state: GameState,
) => ChoiceId | undefined

/** What Ann does in a step: she talks to whoever she isn't done with. */
const answering =
  (answers: Answers) =>
  (state: GameState): Inputs => {
    const told = toldTo(world, state, "ann")
    const { talk } = state.players[0]
    const claims = state.guests.find(({ id }) => id === talk?.guest)?.claims
    if (!told || !claims) return {}
    const choice = answers(told.line, isTrueProof(claims.proof), state)
    return choice && told.choices.includes(choice)
      ? { ann: { ...NO_INPUT, choice } }
      : {}
  }

const withAnnAt = (state: GameState, place: typeof IN_ROOM_1): GameState => ({
  ...state,
  players: state.players.map((ann) => ({ ...ann, place })),
})
const [right, wrong] = [true, false].map(
  (is) =>
    ({ guests }: Pick<GameState, "guests">) =>
      guests.find(({ claims }) => claims && isTrueProof(claims.proof) === is),
)
/** Asks each for their proof, and says who has the room by whether that holds. */
const ruling =
  (gives: boolean): Answers =>
  (line, isRight) => {
    if (line === "bookedRoom") return "showProof"
    return isRight === gives ? "roomIsYours" : "notYourRoom"
  }

/** The state once the wrong one was told that the room is theirs. */
const refusedIn = (start: GameState) =>
  until(
    world,
    start,
    ({ guests }) => guests.some(({ answer }) => answer === "given"),
    { inputs: answering(ruling(false)), latest },
  ).at(-1)!

describe("who gets the room", () => {
  const start = withAnnAt(atDesk(), BEHIND_DESK)
  const { room } = right(start)!.claims!
  const [rightId, wrongId] = [right(start)!.id, wrong(start)!.id]

  it("shows what they have for it to a player who asks", () => {
    const states = until(
      world,
      start,
      ({ players }) => players[0].talk?.line.startsWith("proof") === true,
      { inputs: answering(ruling(true)), latest },
    )
    const { players, guests } = states.at(-1)!
    const shows = guests.find(({ id }) => id === players[0].talk!.guest)!
    expect(players[0].talk!.line).toBe(PROOF_LINES[shows.claims!.proof])
  })

  it("is told so, waits for its key, and the wrong one leaves", () => {
    const states = until(world, start, ({ guests }) => guests.length === 1, {
      inputs: answering(ruling(true)),
      latest,
    })
    const last = states.at(-1)!
    expect(last.guests[0]).toMatchObject({ id: rightId, answer: "given" })
    expect(isTaken(last.guests, room)).toBe(true)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    const keys = {
      ...last.keys,
      [room]: { kind: "player", id: "ann" },
    } as const
    const given = tick(world, { ...last, keys }, { ann: PRESS })
    const after = until(world, given, ({ guests }) => guests[0].room === room, {
      latest,
    }).at(-1)!
    expect(after.guests[0].claims).toBeUndefined()
    expect(stateOf(after, world)).toBe(after)
  })

  it("can be the wrong one, whom the other doesn't make way for", () => {
    const last = refusedIn(start)
    expect(wrong(last)).toMatchObject({ id: wrongId, answer: "given" })
    expect(right(last)).toMatchObject({
      ...{ id: rightId, plan: "wait", satIn: true },
      claims: { room, sitsIn: true },
    })
  })

  it("can be settled with the key alone, but not with that of another room", () => {
    const other = Object.keys(start.keys).find((each) => each !== room)!
    const from = right(start)!.id
    const held = (each: string): GameState => ({
      ...start,
      keys: { ...start.keys, [each]: { kind: "player", id: "ann" } },
    })
    expect(keyToGive(held(room), "ann", from)).toBe(room)
    expect(keyToGive(held(other), "ann", from)).toBeNull()
    const given = startTalk(held(room), "ann", from, start.step + 1, CONFIG)
    expect(given.guests.find(({ id }) => id === from)).toMatchObject({ room })
    expect(given.guests.find(({ id }) => id === wrongId)).toMatchObject({
      plan: "leave",
      says: { line: "concedes" },
    })
  })
})

describe("a sit-in at the desk", () => {
  const start = withAnnAt(atDesk(), BEHIND_DESK)
  const sits = refusedIn(start)
  const { id, claims } = right(sits)!
  const evening = day * DAY + rules.sitsUntil
  const isGone = ({ guests }: GameState) =>
    guests.every(({ plan }) => plan === "leave")

  it("is by both if nobody decides, and ends by itself in the evening", () => {
    const states = until(world, atDesk(), isGone, { latest })
    const both = states.filter(({ guests }) =>
      guests.every(({ claims }) => claims?.sitsIn),
    )
    const minutes = minutesOf(both[0]) - minutesOf(states[0])
    expect(minutes).toBeLessThan(rules.decideMinutes + 1)
    expect(minutesOf(states.at(-1)!)).toBeGreaterThanOrEqual(evening)
    expect(minutesOf(states.at(-1)!)).toBeLessThan(evening + 1)
    expect(states.at(-1)!.guests.map(({ says }) => says?.line)).toEqual([
      ...["endsSitIn", "endsSitIn"],
    ])
    for (const state of states.filter((_, i) => i % 50 === 0))
      expect(stateOf(state, world)).toBe(state)
    // The quarrel that they were in is over by then.
    const said = both
      .slice(stepsIn(30, CONFIG))
      .flatMap(({ guests }) => guests.flatMap(({ says }) => says?.line ?? []))
    expect(new Set(said)).toEqual(new Set(CHANTS))
    for (const { guests } of both.slice(1)) {
      const [one, other] = guests.map(({ says }) => says?.line)
      if (one) expect(one).not.toBe(other)
    }
  })

  it("is over as they get another room, and they think less of the stay", () => {
    const other = ROOMS.find((each) => !isTaken(sits.guests, each))!
    const held: GameState = {
      ...sits,
      players: sits.players.map(withoutTalk),
      keys: { ...sits.keys, [other]: { kind: "player", id: "ann" } },
    }
    expect(keyToGive(held, "ann", id)).toBe(other)
    const given = startTalk(held, "ann", id, held.step + 1, CONFIG)
    const guest = given.guests.find((each) => each.id === id)!
    expect(guest).toMatchObject({ room: other, plan: "walk" })
    expect(guest.claims).toBeUndefined()
    expect(reasonsOf(guest, CONFIG)).toEqual(["satIn"])
    // Who has the room that they wanted keeps it.
    expect(wrong(given)).toMatchObject({ answer: "given" })
  })

  it("can be put right while the wrong one still waits for the key", () => {
    const free = { ...sits, players: sits.players.map(withoutTalk) }
    const talking = startTalk(free, "ann", id, sits.step + 1, CONFIG)
    expect(talking.players[0].talk?.line).toBe("sitsIn")
    const states = until(world, talking, ({ guests }) => guests.length === 1, {
      inputs: answering((line) =>
        line === "sitsIn" ? "showProof" : "roomIsYours",
      ),
      latest,
    })
    const [left] = states.at(-1)!.guests
    expect(left).toMatchObject({ id, answer: "given" })
    expect(left.claims).toEqual({ room: claims!.room, proof: claims!.proof })
  })

  it("can be promised another room, whose key they wait for", () => {
    const free = { ...sits, players: sits.players.map(withoutTalk) }
    const talking = startTalk(free, "ann", id, sits.step + 1, CONFIG)
    const last = until(
      world,
      talking,
      (state) => state.players[0].talk?.line === "willWait",
      {
        inputs: (state): Inputs => {
          const told = toldTo(world, state, "ann")
          const choice = "weHaveRoom"
          return told?.choices.includes(choice)
            ? { ann: { ...NO_INPUT, choice } }
            : {}
        },
        latest,
      },
    ).at(-1)!
    expect(right(last)).toMatchObject({ answer: "given", plan: "wait" })
  })

  it("has others who wait there lose patience twice as fast", () => {
    const { claims: _, satIn: __, ...other } = right(start)!
    void [_, __]
    const newcomer = { ...other, id: "guest-9" }
    const lost = (state: GameState) => {
      const [ann] = state.players
      const next = tick(
        world,
        {
          ...{ ...state, guests: [...state.guests, newcomer] },
          players: [{ ...withoutTalk(ann), place: IN_ROOM_1 }],
        },
        {},
      )
      return (
        next.guests.find(({ id }) => id === "guest-9")!.unanswered -
        newcomer.unanswered
      )
    }
    expect(lost(sits)).toBe(2 * lost(start))
  })

  it("ends in the evening also with a player who listens and never answers", () => {
    const states = until(world, start, isGone, { latest })
    expect(states.at(-2)!.players[0].talk).toBeDefined()
    expect(minutesOf(states.at(-1)!)).toBeLessThan(evening + 1)
  })

  it("isn't stuck if a player drops out in the middle of deciding", () => {
    const asks = until(
      world,
      start,
      ({ players }) => players[0].talk?.line.startsWith("proof") === true,
      { inputs: answering(ruling(true)), latest },
    ).at(-1)!
    const gone = tick(world, asks, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(gone.players[0].talk).toBeUndefined()
    const last = until(world, gone, isGone, {
      ...{ latest, inputs: () => ({ ann: { ...NO_INPUT, away: "briefly" } }) },
    })
    expect(last.at(-1)!.guests.every(({ claims }) => !claims)).toBe(true)
  })
})

it("can be tried out from shortly before they come", () => {
  const players = ["ann", "bob"]
  const start = laterDay(world, { seed: 1, players, event: "double-booked" })
  expect(claimantsOf(start.guests)).toEqual([])
  let state = start
  for (let i = 0; i < stepsIn(60, CONFIG); i += 1)
    state = tick(world, state, {})
  expect(claimantsOf(state.guests)).toHaveLength(2)
})
