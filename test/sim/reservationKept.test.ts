import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { billOf } from "@/src/sim/checkingOut"
import { CONFIG } from "@/src/sim/config"
import { pieceOf } from "@/src/sim/luggage"
import { MASTER_BEDROOM, ROOM_5 } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { isKept } from "@/src/sim/reserved"
import type { GameState, Guest } from "@/src/sim/state"
import { reasonsOf, starsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { quietInn as world } from "../quietInn"
import { DAY, minutesOf } from "./saturday"
import { PRESS } from "./states"
import {
  answered,
  asked,
  bidderIn,
  BY_DESK,
  choicesIn,
  DAY_OF_IT,
  holderIn,
  RESERVED,
  reservedDay,
  ROOMS,
  when,
} from "./reservedDay"

const { reservation: rules } = CONFIG.troubles
const OTHERS = ROOMS.filter((room) => room !== RESERVED)
const evening = rules.comesAt - 1

/** With the key of a room in Ann's hand. */
const withKey = (state: GameState, room: string): GameState => ({
  ...state,
  keys: { ...state.keys, [room]: { kind: "player", id: "ann" } },
})
/** Once somebody without a room has been given that key, with Ann across the desk. */
const given = (state: GameState, room: string, whom: typeof bidderIn) => {
  const { x } = whom(state)!.place
  const [ann, ...others] = withKey(state, room).players
  const start = {
    ...withKey(state, room),
    players: [{ ...ann, place: { ...BY_DESK, x } }, ...others],
  }
  return when(
    start,
    (now) => whom(now)?.room === room,
    () => ({ ann: PRESS }),
  )
}
const reservationIn = ({ troubles }: GameState) => troubles.reservation

/** Whoever offers more has asked for the room, or whoever has reserved it. */
const bids = asked(reservedDay())
const comes = asked(reservedDay({ minute: evening }))

describe("somebody who offers more for a reserved room", () => {
  it("comes in the afternoon, asks for that one, and stays a night", () => {
    const guest = bidderIn(bids)!
    expect(guest).toMatchObject({ bids: RESERVED, plan: "wait", room: null })
    expect(guest.checksOut).toBe(DAY_OF_IT + 1)
    const { from, to } = CONFIG.wakeToCheckOut
    const rings = guest.alarm! - guest.checksOut * DAY
    expect(rings).toBeGreaterThanOrEqual(from)
    expect(rings).toBeLessThan(to)
    expect(minutesOf(bids)).toBeGreaterThan(DAY_OF_IT * DAY + rules.bidsAt)
    expect(minutesOf(bids)).toBeLessThan(DAY_OF_IT * DAY + rules.bidsAt + 30)
    expect(bids.players[0].talk!.line).toBe("bidsForRoom")
    expect(choicesIn(bids)).toEqual(["sellRoom", "keepReserved"])
    expect(stateOf(bids, world)).toBe(bids)
  })

  it("brings luggage, as all who come by then", () => {
    const owners = Object.keys(bids.luggage).map((id) => pieceOf(id)?.owner)
    expect(owners).toContain(bidderIn(bids)!.id)
  })

  it("goes if the room is kept", () => {
    const after = answered(reservedDay(), "keepReserved")
    expect(bidderIn(after)!.plan).toBe("leave")
    expect(isKept(after, RESERVED)).toBe(true)
  })

  it("waits for its key if it is sold to them, and pays double for it", () => {
    const after = answered(reservedDay(), "sellRoom")
    expect(reservationIn(after)).toEqual({ room: RESERVED, sold: true })
    expect(bidderIn(after)).toMatchObject({ plan: "wait", answer: "given" })
    expect(stateOf(after, world)).toBe(after)
    const has = given(after, RESERVED, bidderIn)
    const price = CONFIG.roomPrices[RESERVED]
    expect(billOf(bidderIn(has)!)).toBe(2 * price)
    // Any other is worth no more to them.
    const other: Guest = { ...bidderIn(has)!, room: ROOM_5 }
    expect(billOf(other)).toBe(CONFIG.roomPrices[ROOM_5])
  })

  it("leaves the room reserved again if they go before they have it", () => {
    const sold = answered(reservedDay(), "sellRoom")
    const guests = sold.guests.filter(({ bids }) => bids === undefined)
    const next = tick(world, { ...sold, guests }, {})
    expect(reservationIn(next)).toEqual({ room: RESERVED })
  })

  it("asks again in short once a player has walked off", () => {
    const [ann] = bids.players
    const { x, y } = world.rooms["manager-room"].markers.entrance
    const off = { ...bids, players: [{ ...ann, place: { x, y } }] }
    const left = when(off, ({ players: [{ talk }] }) => !talk)
    const back = { ...left, players: [{ ...left.players[0], place: BY_DESK }] }
    expect(asked(back).players[0].talk!.line).toBe("bidsAgain")
  })
})

describe("whoever has reserved a room", () => {
  it("comes for it in the evening, and stays some nights", () => {
    const guest = holderIn(comes)!
    expect(guest).toMatchObject({ reserves: RESERVED, plan: "wait" })
    expect(guest.checksOut).toBe(DAY_OF_IT + rules.nights)
    expect(comes.players[0].talk!.line).toBe("asksForReserved")
    expect(choicesIn(comes)).toEqual(["rightAway"])
    expect(stateOf(comes, world)).toBe(comes)
  })

  it("gets its key, which is on its hook for them alone", () => {
    const { x, y, width, height } = world.guestRooms[RESERVED].keySlot
    const below = {
      x: x + width / 2,
      y: y + height + CONFIG.playerHalfSize + 1,
    }
    const after = answered(reservedDay({ minute: evening }), "rightAway")
    const ann = { ...after.players[0], place: below }
    const { tap } = interactionsOf(
      world,
      { ...after, players: [ann] },
      ann,
      CONFIG,
    )
    expect(tap).toEqual({ kind: "takeKey", room: RESERVED })
    const has = given(after, RESERVED, holderIn)
    expect(reservationIn(when(has, (now) => !reservationIn(now)))).toBe(
      undefined,
    )
    expect(reasonsOf(holderIn(has)!, CONFIG)).toEqual([])
  })

  it("still waits for it once all other rooms are taken", () => {
    const start = reservedDay({ minute: evening, taken: OTHERS })
    const after = answered(start, "rightAway")
    const later = tick(world, tick(world, after, {}), {})
    expect(holderIn(later)!.answer).toBe("given")
  })

  it("nobody else can be given its key", () => {
    const start = asked(withKey(reservedDay(), RESERVED))
    const pressed = tick(world, start, { ann: PRESS })
    expect(bidderIn(pressed)!.room).toBeNull()
  })

  const sold = reservedDay({ minute: evening })
  /** With the room sold to somebody who lives there now. */
  const soldTo = (taken: readonly string[] = []): GameState => {
    const start = reservedDay({
      minute: evening,
      taken: [RESERVED, ...taken],
      sold: true,
    })
    return { ...sold, ...start }
  }

  it("goes in anger if it is sold, and there is no other", () => {
    const start = soldTo(OTHERS)
    expect(choicesIn(asked(start))).toEqual(["admitSold"])
    const after = answered(start, "admitSold")
    expect(holderIn(after)!.plan).toBe("leave")
    expect(reservationIn(tick(world, after, {}))).toBeUndefined()
  })

  it("takes another that is free if they must, and minds it", () => {
    const start = soldTo()
    expect(choicesIn(asked(start))).toEqual(["offerInstead", "admitSold"])
    const after = answered(start, "offerInstead")
    expect(holderIn(after)).toMatchObject({ plan: "wait", answer: "given" })
    const has = holderIn(given(after, ROOM_5, holderIn))!
    expect(reasonsOf(has, CONFIG)).toEqual(["notReserved"])
    expect(starsOf(has, CONFIG)).toBe(
      CONFIG.stars.ready + CONFIG.stars.notReserved,
    )
  })

  it("is out of it for good once they give up", () => {
    const { guests } = comes
    const leaving = guests.map((guest) => ({
      ...guest,
      plan: "leave" as const,
    }))
    const players = comes.players.map(({ talk: _, ...ann }) => {
      void _
      return ann
    })
    const next = tick(world, { ...comes, guests: leaving, players }, {})
    expect(reservationIn(next)).toBeUndefined()
  })
})

describe("a reservation that nobody sees to", () => {
  it.each([
    ["with nobody at the desk", reservedDay()],
    [
      "sold, with the key never handed over",
      answered(reservedDay(), "sellRoom"),
    ],
  ])("is over by itself, and nobody is left waiting: %s", (_, start) => {
    const { entrance } = world.rooms["manager-room"].markers
    const players = start.players.map((ann) => ({ ...ann, place: entrance }))
    const over = when(
      { ...start, players },
      (now) => !reservationIn(now) && now.guests.length === 0,
      () => ({}),
      14 * 60,
    )
    expect(stateOf(over, world)).toBe(over)
  })
})

describe("others at the desk while a room is reserved", () => {
  it.each([
    [ROOM_5, "offerRoom5"],
    [MASTER_BEDROOM, "offerMaster"],
  ] as const)("are not offered it: %s", (room, offer) => {
    const start = reservedDay()
    const at = asked({
      ...start,
      troubles: { ...start.troubles, reservation: { room: RESERVED } },
    })
    /** As anybody else who has come in */
    const guests = at.guests.map(({ bids: _, ...guest }) => {
      void _
      return guest
    })
    const [ann] = at.players
    const talk = { ...ann.talk!, line: "needsRoomAgain" } as const
    const asking = { ...at, guests, players: [{ ...ann, talk }] }
    const { troubles } = asking
    const without = { ...troubles, reservation: { room } }
    const settled = { ...asking, step: asking.step + 200 }
    expect(choicesIn(settled)).toContain(offer)
    expect(choicesIn({ ...settled, troubles: without })).not.toContain(offer)
  })
})
