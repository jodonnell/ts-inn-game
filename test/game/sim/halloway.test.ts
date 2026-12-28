import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { HALLOWAY } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { heldIn } from "@/src/game/sim/held"
import { portionsOf } from "@/src/game/sim/portions"
import { freeSeat } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import { frontDoorOf, insideFrontDoor } from "@/src/sim/ways"
import { findRoom } from "@/src/sim/world"
import { after, atTime, hearingOut, until, withAt, withTown } from "./days"

/* A guest has a friend with them whom nobody else can see. */

const himOf = (state: WholeState) => state.town?.events?.halloway
const friendOf = (state: WholeState, id: string) =>
  state.guests.find((each) => each.id === id)!
const door = frontDoorOf(innWorld)!.id

const came = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "mr-halloway" }),
  (state) => himOf(state)?.does === "asks",
)
const { friend, seat } = himOf(came)!
const { place } = friendOf(came, friend)
const stocked = withTown(withAt(came, place), {
  stock: { ...came.town!.stock, water: 2 },
})
const served = hearingOut(stocked)

describe("Mr Halloway", () => {
  it("has a friend stand beside the seat that he is said to have", () => {
    expect(place).toEqual(seatWith(innWorld, seat)!.beside)
    expect(heldIn(came.town!)).toContain(friend)
    expect(stateOf(came, innWorld)).not.toBeNull()
  })

  it("has a portion of water once his friend is heard out", () => {
    expect(himOf(served)?.does).toBe("sits")
    expect(portionsOf(served.town!, "water")).toBe(
      portionsOf(stocked.town!, "water") - 1,
    )
    expect(stateOf(served, innWorld)).not.toBeNull()
  })

  it("keeps his seat, so that nobody else is sent to it", () => {
    const seats = Array.from({ length: 40 }, (_, i) =>
      freeSeat(innWorld, served, `anybody ${i}`),
    )
    expect(seats.map((each) => each?.id)).not.toContain(seat)
  })

  it("lets his friend go back to their room, as before", () => {
    const { room } = friendOf(served, friend)
    const back = until(served, ({ town }) => !heldIn(town!).includes(friend))
    expect(findRoom(innWorld, friendOf(back, friend).place)).toBe(room)
  })

  it("leaves money in the evening, and the front door opens and shuts by itself", () => {
    const evening = atTime(served, HALLOWAY.leaves - 1)
    const goes = until(evening, (state) => himOf(state)?.does === "goes")
    expect(moneyOf(goes) - moneyOf(evening)).toBe(HALLOWAY.pays)
    expect(goes.doors[door]).toBe(true)
    const gone = until(goes, (state) => himOf(state) === undefined)
    expect(gone.doors[door]).toBe(false)
  })

  it("is out of the door at once if one walks off, and those who saw it mind", () => {
    const talks = hearingOut(stocked, 1)
    const off = after(withAt(talks, insideFrontDoor(innWorld)!), 2)
    expect(himOf(off)?.does).toBe("goes")
    expect(friendOf(off, friend).unsettled).toBe(true)
    expect(portionsOf(off.town!, "water")).toBe(
      portionsOf(stocked.town!, "water"),
    )
    expect(moneyOf(off)).toBe(moneyOf(stocked))
    const gone = until(off, (state) => himOf(state) === undefined)
    expect(gone.doors[door]).toBe(false)
  })

  it("goes by himself if nobody asks, and only his friend minds", () => {
    const steps = (HALLOWAY.waits * CONFIG.stepsPerDay) / (24 * 60)
    const left = after({ ...came, step: came.step + steps }, 2)
    expect(himOf(left)?.does).toBe("goes")
    const cross = left.guests.filter(({ unsettled }) => unsettled)
    expect(cross.map(({ id }) => id)).toEqual([friend])
  })

  it("waits for water where there is none", () => {
    const { opened: _, openedWater: __, ...town } = stocked.town!
    void [_, __]
    const dry = {
      ...stocked,
      town: { ...town, stock: { ...town.stock, water: 0 } },
    }
    const heard = hearingOut(dry)
    expect(himOf(heard)?.does).toBe("asks")
  })
  it("isn't sent away by the last water going while his friend is heard", () => {
    const talks = hearingOut(stocked, 1)
    const { opened: _, openedWater: __, ...town } = talks.town!
    void [_, __]
    const stock = { ...town.stock, water: 0 }
    const dry = after({ ...talks, town: { ...town, stock } }, 2)
    expect(himOf(dry)?.does).toBe("asks")
    expect(friendOf(dry, friend).unsettled).toBeUndefined()
  })
})
