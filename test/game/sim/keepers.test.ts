import { describe, expect, it } from "vitest"
import { KINDS } from "@/scripts/count/fourDays"
import { Keeper } from "@/scripts/count/keeper"
import { Team } from "@/scripts/count/team"
import { roomOf } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { dayOf, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { lobbySeats } from "@/src/game/sim/places"
import { atTime, begun, emptied, livingHere } from "./days"

/* The bots of the count at the inn, with what only an inn with a town has. */

/** By far enough to fetch a key and bring it. */
const A_WHILE = 1500

/** So late that they stay in, with nobody at the desk, a room to give, and the baker without one in a seat of the lobby. */
const evening = (id: string): WholeState => {
  const { down: place } = lobbySeats(innWorld).find((each) => each.id === id)!
  const baker = { thanked: ["ann"], seat: id, place }
  const inn = livingHere(emptied(begun(), "room-1"), { baker }, false)
  const late = atTime(inn, 21 * 60)
  const guests = late.guests.filter(({ room }) => room !== null)
  const arrivals = { ...late.arrivals, day: today(late), due: [] }
  return { ...late, guests, arrivals }
}
const today = (state: WholeState) => dayOf(timeOf(state, CONFIG), CONFIG)
const roomOnceKept = (evening: WholeState) => {
  const ann = new Keeper("ann", true, KINDS.careful, 5, new Team())
  let state = evening
  for (let i = 0; i < A_WHILE; i += 1) {
    if (roomOf(state, "baker") !== undefined) break
    state = tick(innWorld, state, { ann: ann.play(state) })
  }
  return roomOf(state, "baker")
}

describe("a bot that keeps the inn", () => {
  const seats = lobbySeats(innWorld).map(({ id }) => id)

  it.each(seats)("gives a room to somebody who sits in %s", (id) => {
    expect(roomOnceKept(evening(id))).toBeDefined()
  })

  it("does so too once it has put away the linen in its arms", () => {
    const state = evening(seats[0])
    const linen = {
      "linen-9": { kind: "carried", by: "ann", is: "used" },
    } as const
    expect(roomOnceKept({ ...state, linen })).toBeDefined()
  })
})
