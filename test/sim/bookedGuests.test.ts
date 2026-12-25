import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stepArrivals } from "@/src/sim/arrivals"
import { withoutRoom } from "@/src/sim/booked"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import {
  isFull,
  keptRoomsOf,
  otherRoomFor,
  roomToOffer,
} from "@/src/sim/freeRooms"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { payBill } from "@/src/sim/checkingOut"
import { isReserved } from "@/src/sim/reserved"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { keepPromises, toldTo } from "@/src/sim/talking"
import { stepStormDamage } from "@/src/sim/stormDamage"
import { roomAt } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import {
  answered,
  BY_PHONE,
  evening,
  lodger,
  ROOMS,
  run,
  when,
} from "./bookingCalls"
import { at, DAY, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"

/** The evening after somebody was told yes, and the room that is kept for them. */
const promised = answered(evening(), "keepRoom")
const { at: COMES } = promised.bookings.kept!
const KEPT = promised.bookings.kept!.room!
/** The next day, a moment before they come, with these there besides. */
const nextDay = (
  guests: readonly Guest[] = [],
  change: Partial<GameState> = {},
): GameState => {
  const { keys } = evening({ guests })
  // Across the desk from where they are to wait
  const players = [{ id: "ann", place: { x: world.desk.x, y: BY_PHONE.y } }]
  return at({ ...promised, guests, keys, players, ...change }, COMES - 1)
}
const theirs = ({ guests }: GameState): Guest | undefined =>
  guests.find(({ booked }) => booked)
const planIs = (plan: Guest["plan"]) => (state: GameState) =>
  theirs(state)?.plan === plan
const waiting = when(nextDay(), planIs("wait"))
const isTold = (state: GameState) =>
  (toldTo(world, state, "ann")?.choices.length ?? 0) > 0
/** What Ann does: she gives an answer once there is one to give. */
const picks =
  (choice: ChoiceId) =>
  (state: GameState): Inputs =>
    toldTo(world, state, "ann")?.choices.includes(choice)
      ? { ann: { ...NO_INPUT, choice } }
      : {}
/** The state with Ann in front of the desk, and this key in her hand. */
const withKey = (state: GameState, room: string): GameState => ({
  ...state,
  keys: { ...state.keys, [room]: { kind: "player", id: "ann" } },
})

/** Somebody else who waits at the desk. */
const { booked: _, ...anybody } = theirs(waiting)!
void _
const other: Guest = { ...anybody, id: "other" }

describe("a room that is kept for somebody", () => {
  it("is offered to nobody else, on that evening and on the next day", () => {
    for (const state of [promised, nextDay()]) {
      expect(isReserved(world, state, KEPT)).toBe(true)
      expect(keptRoomsOf(world, state)).toContain(KEPT)
      const taken = ROOMS.filter((room) => room !== KEPT)
      const guests = taken.map((room) => lodger(room, 1, 3))
      const full = { ...state, guests }
      expect(roomToOffer(world, full)).toBeNull()
      expect(otherRoomFor(world, full)).toBeNull()
      expect(isFull(world, guests, full)).toBe(true)
    }
  })

  it("isn't offered either if it is Room 5, nor in its place no other", () => {
    const room = "room-5"
    const kept = { ...promised.bookings.kept!, room }
    const bookings = { ...promised.bookings, kept }
    const state = { ...promised, bookings }
    expect(roomToOffer(world, state)).not.toBeNull()
    expect(roomToOffer(world, state)).not.toBe(room)
    const talk = { guest: "other", line: "needsRoomAgain", since: 0 } as const
    const [ann] = state.players
    const asked = {
      ...{ ...state, guests: [other] },
      players: [{ ...ann, talk }],
    }
    const { choices } = toldTo(world, asked, "ann")!
    expect(choices).toContain("offerRoom")
    expect(choices).not.toContain("offerRoom5")
  })

  it("has its key stay on its hook until they are there", () => {
    const { x, y, width, height } = world.guestRooms[KEPT].keySlot
    const place = { x: x + width / 2, y: y + height + CONFIG.playerHalfSize }
    const tapIn = (state: GameState) =>
      interactionsOf(world, state, { id: "ann", place }, CONFIG).tap
    const theirKey = { kind: "takeKey", room: KEPT }
    expect(tapIn(promised)).not.toEqual(theirKey)
    expect(tapIn({ ...waiting, players: [] })).toEqual(theirKey)
  })

  it("has the key of who leaves it go on its hook", () => {
    const leaves = { ...lodger(KEPT, 1, 1), plan: "checkOut" } as const
    const state = nextDay([leaves])
    const kept = keptRoomsOf(world, state)
    const paid = payBill(state, leaves.id, "ann", state.step, CONFIG, kept)
    expect(paid.keys[KEPT]).toBe("rack")
  })

  it("isn't held up by it as the storm gets into it", () => {
    const [room] = Object.entries(innWorld.guestRooms).find(
      ([, { closesOn }]) => closesOn !== undefined,
    )!
    const kept = { ...promised.bookings.kept!, room }
    const place = world.rooms.street.markers["front-door"]
    const state = {
      ...{ ...promised, stormHit: {}, players: [{ id: "ann", place }] },
      bookings: { ...promised.bookings, kept },
    }
    const after = stepStormDamage(innWorld, state, CONFIG)
    expect(after.closedRooms).toContain(room)
    expect(after.bookings.kept).toBeDefined()
    expect(after.bookings.kept!.room).toBeUndefined()
  })

  it("makes for one less of those who come that day", () => {
    const morning = (state: GameState) => ({
      ...at(state, 2 * DAY + 6 * HOUR),
      arrivals: { day: 1, came: 3, due: [] },
    })
    const { kept: _, ...free } = promised.bookings
    void _
    const [with_, without] = [promised, { ...promised, bookings: free }].map(
      (state) => stepArrivals(world, morning(state), CONFIG).arrivals.due,
    )
    expect(with_).toHaveLength(without.length - 1)
  })
})

describe("who has booked a room", () => {
  it("comes with luggage, as anybody does who comes for a room", () => {
    const came = when(nextDay(), planIs("comeIn"))
    const { id } = theirs(came)!
    const theirLuggage = Object.values(came.luggage).filter(
      (at) => at.kind === "carried" && at.by === id,
    )
    expect(theirLuggage.length).toBeGreaterThan(0)
  })

  it("comes on the next day, by the front door, and says so at the desk", () => {
    const came = when(nextDay(), planIs("comeIn"))
    expect(minutesOf(came)).toBeCloseTo(COMES, 0)
    expect(roomAt(world, theirs(came)!.place)).toBe(
      roomAt(world, world.wayOut!),
    )
    expect(came.bookings.kept).toMatchObject({ guest: theirs(came)!.id })
    const { nights } = CONFIG.bookings.callers.planner
    const { cameOn, checksOut } = theirs(came)!
    expect([cameOn, checksOut]).toEqual([2, 2 + nights])
    const told = when(waiting, isTold)
    expect(toldTo(world, told, "ann")).toEqual({
      line: "hasBooked",
      choices: ["giveBooked", "noRoomTonight"],
    })
  })

  it("waits for the key once told, gets it, and the room is kept no more", () => {
    const told = when(waiting, (state) => !!theirs(state)?.answer, {
      inputs: picks("giveBooked"),
    })
    expect(told.players[0].said).toMatchObject({ room: KEPT })
    const quiet = when(told, ({ players: [{ talk }] }) => !talk)
    expect(theirs(quiet)).toMatchObject({ plan: "wait", answer: "given" })
    const given = when(withKey(quiet, KEPT), planIs("walk"), {
      inputs: () => ({ ann: PRESS }),
    })
    expect(theirs(given)!.room).toBe(KEPT)
    expect(given.bookings.kept).toBeUndefined()
    const settled = when(given, planIs("stay"))
    expect(stateOf(settled, world)).toBe(settled)
  })

  it("pays what they said", () => {
    const guest = {
      ...{ ...theirs(waiting)!, plan: "checkOut", room: KEPT, waited: 0 },
      ...{ cameOn: 2, checksOut: 3 },
    } as const satisfies Guest
    const state = { ...waiting, guests: [guest] }
    const { payments } = payBill(state, guest.id, null, state.step, CONFIG)
    const { pays } = CONFIG.bookings.callers.planner
    expect(payments.at(-1)).toMatchObject({
      fullPrice: (CONFIG.roomPrices[KEPT] * pays) / 100,
    })
  })

  it("is the only one to be given its key", () => {
    const held = withKey({ ...waiting, guests: [other] }, KEPT)
    const state = when(
      { ...held, bookings: promised.bookings },
      ({ players: [{ talk }] }) => !!talk,
      { inputs: () => ({ ann: PRESS }) },
    )
    expect(state.guests[0].room).toBeNull()
  })

  it("can be given another room, which frees the one that was kept", () => {
    const another = ROOMS.find((room) => room !== KEPT)!
    const given = when(withKey(waiting, another), planIs("walk"), {
      inputs: () => ({ ann: PRESS }),
    })
    expect(theirs(given)!.room).toBe(another)
    expect(given.bookings.kept).toBeUndefined()
  })

  it("complains of a room that isn't ready, as anybody", () => {
    const bed = world.rooms[KEPT].fixtures[0].id
    const fixtures = { ...waiting.fixtures, [bed]: { done: false, work: 0 } }
    const back = when(
      withKey({ ...waiting, fixtures }, KEPT),
      planIs("complain"),
      {
        inputs: (state): Inputs => (theirs(state)?.room ? {} : { ann: PRESS }),
      },
    )
    expect(theirs(back)!.room).toBe(KEPT)
  })

  it("waits as others do while somebody is still in the room, and can have another", () => {
    const late = lodger(KEPT, 1, 3)
    const told = when({ ...waiting, guests: [...waiting.guests, late] }, isTold)
    const { choices } = toldTo(world, told, "ann")!
    expect(choices).not.toContain("giveBooked")
    expect(choices).toContain("noRoomTonight")
    expect(choices.some((id) => /^offer/.test(id))).toBe(true)
  })

  it("waits as others do if it has closed meanwhile", () => {
    const { bookings } = promised
    const closed = {
      ...nextDay([], { bookings: withoutRoom(bookings, KEPT) }),
      closedRooms: [KEPT],
    }
    const came = when(closed, planIs("wait"))
    expect(stateOf(came, world)).toBe(came)
    const told = when(came, isTold)
    expect(toldTo(world, told, "ann")!.choices).not.toContain("giveBooked")
  })

  it("isn't let down while the room is there, though the inn is full for others", () => {
    const others = ROOMS.filter((room) => room !== KEPT)
    const answer = "given" as const
    const guests = [
      ...[theirs(waiting)!, other].map((each) => ({ ...each, answer })),
      ...others.map((room) => lodger(room, 1, 3)),
    ]
    const state = { ...waiting, guests }
    const after = keepPromises(world, state, state)
    expect(after.guests.slice(0, 2).map(({ answer }) => answer)).toEqual([
      "given",
      "letDown",
    ])
  })

  it("isn't waited for once they have had enough, or been turned away", () => {
    const nobody = [{ id: "ann", place: world.rooms[KEPT].markers.entrance }]
    const gone = when({ ...waiting, players: nobody }, planIs("leave"))
    expect(gone.bookings.kept).toBeUndefined()
    const sending = run(waiting, planIs("leave"), {
      inputs: picks("noRoomTonight"),
    })!
    const linesSaid = sending.map(({ players: [{ talk }] }) => talk?.line)
    const sent = sending.at(-1)!
    expect(sent.bookings.kept).toBeUndefined()
    expect(sent.players[0].talk?.line).toBeUndefined()
    expect(linesSaid).toContain("turnedAwayBooked")
    expect(sent.payments).toEqual(waiting.payments)
  })

  it("is waited for until the end of their day at most", () => {
    const late = at(promised, 3 * DAY + CONFIG.newDay - 1)
    const kept = { ...promised.bookings.kept!, guest: "guest-1" }
    const stuck = { ...theirs(waiting)!, id: "guest-1" }
    const state = {
      ...{ ...late, guests: [stuck], arrivals: waiting.arrivals },
      bookings: { ...promised.bookings, kept },
    }
    const next = run(state, ({ bookings }) => !bookings.kept, { within: 10 })
    expect(next).toBeDefined()
  })

  it("can be saved and sent, whether they are there or not", () => {
    for (const state of [nextDay(), waiting]) {
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state), { world })).toMatchObject({
        ok: true,
        state: { bookings: state.bookings, guests: state.guests },
      })
    }
    const kept = { ...waiting.bookings.kept!, guest: "nobody" }
    const wrong = { ...waiting, bookings: { ...waiting.bookings, kept } }
    expect(stateOf(wrong, world)).toBeNull()
  })
})
